// render/index.js — the GPU renderer: puts a frame together and shows it.
//
// While parts of the game are still drawn with Canvas 2D, the page's canvas is
// where the frame comes together. Ported entities are drawn by the GPU as one
// batch and blended into that canvas at their place in the drawing order, so
// everything around them (additive glows, clipping, `source-atop`) behaves as
// if they had been drawn there.
//
// With lighting, the drawing code calls `light()` when the world is complete:
// the canvas is emptied, and what is drawn from then on is the HUD.
//
//     world → lighting.js ─┐
//     HUD ─────────────────┴→ upscale → window
//
// Without lighting: canvas → post pass (bloom, grade, vignette) → upscale → window
//
// Without WebGL 2, with the option off, or while the GPU context is lost,
// `active` is false: everything is drawn with Canvas 2D and shown by
// core/postProcess.js (the renderer before this one).

import { view } from '../core/view.js';
import { viewNow } from '../core/viewClock.js';
import { createDevice } from './gl.js';
import { createAtlas } from './atlas.js';
import { createSprites } from './sprites.js';
import { createScaler } from './scaler.js';
import { addLightingPrograms, createLighting, LEVELS, viewOf } from './lighting.js';
import { createForge } from './forge.js';
import { MATERIALS } from './parts/materials.js';
import { createGround, layoutOf, MARGIN } from './ground.js';
import { createRigs } from './rigs.js';
import { createEffects } from './effects.js';
import { createParticles } from './particles.js';
import { createWeather } from './weather.js';
import { createScene } from './scene.js';
import { createLevelPicker } from './level.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import spriteVert from './shaders/sprite.vert.glsl?raw';
import spriteFrag from './shaders/sprite.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';
import postFrag from './shaders/post.frag.glsl?raw';
import upscaleFrag from './shaders/upscale.frag.glsl?raw';
import frontFrag from './shaders/front.frag.glsl?raw';

const FRONT_TIME = 1250; // ms until a new world has replaced the old one
const SHARPEN = 0.5;
const AUTO_MAX = 1.5; // pixels per CSS pixel; higher only when chosen by hand

// What red, green and blue are mixed from: the matrices of game.html.
const COLOR_BLIND = {
    deuteranopia: { uSeeR: [0.8, 0.2, 0], uSeeG: [0.26, 0.74, 0], uSeeB: [0, 0.14, 0.86] },
    protanopia:   { uSeeR: [0.567, 0.433, 0], uSeeG: [0.558, 0.442, 0], uSeeB: [0, 0.242, 0.758] },
    tritanopia:   { uSeeR: [0.95, 0.05, 0], uSeeG: [0, 0.433, 0.567], uSeeB: [0, 0.475, 0.525] },
};
const SEE_ALL = { uSeeR: [1, 0, 0], uSeeG: [0, 1, 0], uSeeB: [0, 0, 1] };

/**
 * @param base      the page's canvas (render/layers.js)
 * @param onChange  the renderer came or went: show the current picture again
 */
export function createRenderer({ base, onChange }) {
    let canvas = null, device = null, atlas = null, sprites = null, lighting = null;
    let art = null; // { forge, ground, rigs, effects }: what is drawn from materials and parts. Needs lighting
    let picture = null, posted = null; // the page's canvas; the finished picture
    let front = null, spare = null;    // { old, born, … } while a new world comes in; a second target for that
    let world = {};                    // whose arena was drawn last: { layout, wave, player }
    let ready = false, shown = false;
    let lit = false;   // the canvas holds only the HUD: light() took the world
    let complete = false; // `posted` holds a picture
    let scene = null;  // what is lit; outlives a lost context
    let scaler = null, scalerMax = 0, measured = 0, startMs = 0;
    const picker = createLevelPicker();

    const enabled = () => ready && globalThis.gameConfig?.gpuRenderer !== false;

    /** Name of the lighting level, or null for none. */
    function level() {
        const chosen = globalThis.gameConfig?.lighting ?? 'auto';
        if (!lighting || chosen === 'off') return null;
        return LEVELS[chosen] ? chosen : picker.level;
    }

    // Buffers follow the view. The window canvas also holds sprite batches on
    // their way to the page's canvas, so it is never smaller than that.
    function fitBuffers() {
        const { pixelWidth: w, pixelHeight: h } = view;
        const ratio = window.devicePixelRatio || 1;
        const cw = Math.max(w, Math.round(view.cssWidth * ratio)), ch = Math.max(h, Math.round(view.cssHeight * ratio));
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        if (picture && (picture.width !== w || picture.height !== h)) {
            device.free(picture); device.free(posted);
            if (spare) device.free(spare);
            endFront();
            picture = posted = spare = null;
            lit = complete = false;
        }
        picture ||= device.createTexture(w, h);
        posted ||= device.createTarget(w, h);
    }

    function endFront() {
        if (front) device.free(front.old);
        front = null;
    }
    // A new wave has brought a new arena: keep the last picture of the old one.
    function startFront(arena, seen) {
        const { player } = globalThis.runState, { uMatrix: m, uOffset: o, uSize } = seen.place;
        endFront();
        const old = device.createTarget(posted.width, posted.height);
        device.blend('none');
        device.pass('copy', old, { uImage: posted });
        front = {
            old, born: viewNow(), color: art.ground.edge,
            x: (m[0] * player.x + m[2] * player.y + o[0]) / uSize[0], y: (m[1] * player.x + m[3] * player.y + o[1]) / uSize[1],
        };
    }
    function drawFront() {
        const t = (viewNow() - front.born) / FRONT_TIME;
        if (!(t >= 0 && t < 1)) { endFront(); return; }
        spare ||= device.createTarget(posted.width, posted.height);
        device.pass('front', spare, { uNew: posted, uOld: front.old, uNoise: lighting.noise, uFront: [front.x, front.y, t * (0.55 + 0.45 * t), posted.width / posted.height], uGlow: front.color });
        [posted, spare] = [spare, posted];
    }

    // Draw something with the GPU and blend it into the page's canvas.
    function paint(draw) {
        const { gl } = device, { ctx } = base, { pixelWidth: w, pixelHeight: h } = view;
        device.bindTarget(null, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        draw(base.matrix(), w, h);
        device.blend('none');
        ctx.save();
        base.setMatrix(new DOMMatrix());
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
        ctx.restore();
    }
    function drawSprites(from, matrix, w, h) { device.blend('over'); sprites.draw(from, matrix, w, h); }
    // … the sprites that `fill` adds.
    function batch(fill) {
        const from = sprites.count;
        fill();
        art?.forge.finish();
        if (sprites.count > from) paint((matrix, w, h) => drawSprites(from, matrix, w, h));
    }

    /** Is the world drawn with materials and parts? Otherwise with the art before them. */
    const modern = () => !!art && !!level();
    const clock = () => (calm() ? 0 : viewNow() / 1000 % 3600);
    function lookingAt(m, w, h) {
        const { inverse, offset, visible } = viewOf(m, w, h), uSize = [w, h];
        return {
            visible, back: { uInverse: inverse, uInverseOffset: offset, uSize },
            place: { uMatrix: [m.a, m.b, m.c, m.d], uOffset: [m.e, m.f], uSize },
        };
    }

    const calm = () => !!globalThis.isReducedMotion?.();

    // For drawing a world: `gpu` below, with nothing in its batches yet.
    function drawer() {
        if (!enabled()) return null;
        fitBuffers();
        sprites.begin();
        return gpu;
    }

    // The canvas holds the finished world, still under the camera's transform.
    function light(rs, only) {
        const name = enabled() && level();
        if (!name) return;
        fitBuffers();
        const { ctx } = base, { pixelWidth: w, pixelHeight: h } = view;
        const tables = { arena: globalThis.arena, enemies: globalThis.enemies, projectiles: globalThis.projectiles };
        if (modern() && only === undefined) {
            art.ground.dangers(tables.arena, art.effects);
            art.effects.collect(rs, tables.arena);
        }
        lighting.world(base.canvas, base.matrix(), w, h, LEVELS[name], rs, tables, { only, calm: calm(), floor: modern() && art.ground.active });
        ctx.save();
        base.setMatrix(new DOMMatrix());
        ctx.clearRect(0, 0, w, h);
        ctx.restore();
        base.allowBlur(true);
        lit = true;
    }

    /** What the drawing code calls for ported entities. */
    const gpu = {
        gold: rs => batch(() => sprites.gold(rs)),
        enemies: rs => {
            const rigs = modern() ? art.rigs : null;
            gpu.remains(rs);
            batch(() => {
                if (rigs) for (const b of rs.bossInstances) if (!b._netHidden && rigs.has(b)) sprites.parts(rigs.body(rs, b), rigs);
                sprites.enemies(rs, !!level(), rigs);
            });
        },
        /** A boss made of parts. False: it paints itself. */
        boss(rs, b) {
            if (!modern() || !art.rigs.has(b)) return false;
            batch(() => sprites.parts(art.rigs.body(rs, b), art.rigs));
            return true;
        },
        /** Pieces of those who fell a moment ago. */
        remains(rs) { if (modern()) batch(() => sprites.parts(art.rigs.remains(rs), art.rigs)); },
        /** Something heavy comes down on the ground. */
        land(thing) { if (modern()) art.effects.slam(thing); },
        effects: rs => batch(() => { if (!modern()) sprites.particles(rs); sprites.texts(rs); }),

        /** The floor of the arena. False when the biome has none: draw it on the canvas. */
        ground(arena) {
            if (!modern()) return false;
            const seen = lookingAt(base.matrix(), view.pixelWidth, view.pixelHeight);
            art.effects.begin(seen.visible);
            art.weather.step(calm() ? null : globalThis.runState, seen.visible, layoutOf(arena));
            art.rigs.begin(arena);
            const floor = art.ground.use(arena), { wave, player } = globalThis.runState ?? {}, layout = layoutOf(arena);
            if (layout !== world.layout) {
                if (complete && player && world.player === player && world.wave !== wave && !calm()) startFront(arena, seen);
                world = { layout, wave, player };
            }
            if (!floor) return false;
            art.effects.air(art.ground.air, art.ground.mood, calm());
            art.forge.finish();
            paint(() => art.ground.color(lighting.noise, arena, seen, seen.place, clock()));
            return true;
        },
        /** Is the whole world of this biome drawn here? */
        dresses: biome => modern() && art.ground.dresses(biome),
        /** Is this zone or trap part of the floor? */
        paints: thing => modern() && art.ground.paints(thing),
        /** The obstacles, and what lies around. Returns which ones it has drawn; null: none, the canvas draws them all. */
        blocks(arena) {
            if (!modern() || !art.ground.active) return null;
            const from = sprites.count;
            art.rigs.things(art.ground.things).forEach(p => sprites.part(p));
            art.forge.finish();
            paint((matrix, w, h) => {
                if (sprites.count > from) drawSprites(from, matrix, w, h);
                const { visible, place } = lookingAt(matrix, w, h);
                device.blend('none');
                art.ground.blockColor(arena, visible, place, clock());
            });
            return art.ground.ownsBlock;
        },

        /** Is this enemy put together from parts? Then `enemies` draws it. */
        hasBody: e => modern() && art.rigs.has(e),
        /** Is this hero made of parts? */
        hasHero: p => modern() && art.rigs.hasHero(p),
        /** The hero, at the place in the drawing order where this is called. False: no parts for this one. */
        hero(rs, p) {
            if (!modern() || !art.rigs.hasHero(p)) return false;
            batch(() => sprites.parts(art.rigs.hero(rs, p), art.rigs));
            return true;
        },
        /** Drawn as light, after the world. */
        showsShot: (rs, i) => modern() && art.effects.shows(rs, i),
        get showsBlades() { return modern(); },
        light,
    };

    // `posted` → window, enlarged and sharpened when the window has more pixels.
    function finish() {
        const same = posted.width === canvas.width && posted.height === canvas.height;
        const see = COLOR_BLIND[globalThis.gameConfig?.colorblindMode];
        if (same && !see) device.pass('copy', null, { uImage: posted });
        else device.pass('upscale', null, { uImage: posted, uTexel: [1 / posted.width, 1 / posted.height], uSharpen: same ? 0 : SHARPEN, ...(see || SEE_ALL), uSee: see ? 1 : 0 });
    }

    // Put the picture together in `posted`. `look`: post pass uniforms, or null.
    function compose(look, withLight) {
        if (withLight) lighting.render(posted, picture, look);
        else if (look) device.pass('post', posted, { uImage: picture, uTexel: [1 / view.width, 1 / view.height], ...look });
        else device.pass('copy', posted, { uImage: picture });
        if (front) drawFront();
        complete = true;
    }

    async function start() {
        await device.programsReady();
        atlas = createAtlas(device);
        lighting?.free();
        art = lighting = null;
        if (device.hdr) {
            scene ||= createScene();
            const forge = createForge(device, MATERIALS), particles = createParticles(device), weather = createWeather(particles), ground = createGround(device, forge, weather.lies);
            const effects = createEffects({ particles, lights: scene.lights, wave: scene.wave, decal: ground.mark, flare: ground.flare });
            art = { forge, ground, effects, weather, rigs: createRigs(forge, effects) };
            art.rigs.warmUp(); ground.warmUp();
            lighting = createLighting(device, art, scene);
        }
        sprites = createSprites(device, atlas, art?.forge);
        // Draw once with everything while the loading screen is up: drivers
        // finish compiling a shader at its first use.
        fitBuffers();
        atlas.maintain(view.unit);
        sprites.begin();
        sprites.warmUp();
        sprites.draw(0, new DOMMatrix(), 4, 4);
        const look = { uChromatic: 0, uVignette: 0, uBloomThreshold: 1, uBloomStrength: 0, uColorGrade: [1, 1, 1], uTime: 0 };
        compose(null, false);
        compose(look, false);
        if (lighting) {
            lighting.warmUp(base.canvas, view.pixelWidth, view.pixelHeight, posted, picture, look);
            globalThis.gameLights = { add: scene.lights.add, wave: scene.wave };
            // The simulation's particles and blasts, while they are drawn as light.
            globalThis.gameEffects = { get on() { return enabled() && modern(); }, blast: art.effects.blast, take: art.effects.take };
            globalThis.arenaMargin = arena => (enabled() && modern() && art.ground.has(arena) ? MARGIN : 0);
        }
        device.pass('upscale', null, { uImage: posted, uTexel: [1, 1], uSharpen: 0, ...SEE_ALL, uSee: 0 });
        finish();
        complete = false;
        device.gl.finish();
        ready = true;
        setTimeout(compileRest, 500);
    }
    // One shader at a time, or the menu would stand still.
    function compileRest() { if (ready && device.compileNext()) setTimeout(compileRest, 60); }

    function hide() {
        if (shown) canvas.style.display = 'none';
        shown = false;
    }

    return {
        /** Set the GPU up. Never throws: without it the game uses the old renderer. */
        async init() {
            const t0 = performance.now();
            try {
                canvas = document.createElement('canvas');
                canvas.id = 'glCanvas';
                canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2;display:none;';
                device = createDevice(canvas, {
                    onLost() {
                        ready = false;
                        lit = complete = false;
                        picture = posted = spare = front = null; // gone with the context
                        hide();
                        onChange();
                    },
                    onRestored() { start().then(onChange, e => console.warn('[render] no restart:', e.message)); },
                });
                if (!device) throw new Error('WebGL 2 is not available');
                document.body.appendChild(canvas);
                device.addProgram('sprite', spriteVert, spriteFrag);
                device.addProgram('copy', screenVert, copyFrag);
                device.addProgram('post', screenVert, postFrag);
                device.addProgram('upscale', screenVert, upscaleFrag);
                device.addProgram('front', screenVert, frontFrag);
                if (device.hdr) addLightingPrograms(device);
                await start();
                startMs = performance.now() - t0;
                onChange();
            } catch (e) {
                console.warn('[render] GPU renderer off:', e.message);
            }
        },

        get active() { return enabled(); },
        get device() { return device; },
        get lighting() { return lighting; }, // for the forge viewer
        get stats() {
            return enabled() ? { startMs, gpuMs: device.timer.ms, gpuSamples: device.timer.samples, sprites: sprites.count, pictures: atlas.count, lighting: level(), lights: lighting?.scene.lights.chosen.count ?? 0, particles: art?.effects.particles.count ?? 0 } : null;
        },

        /**
         * The render scale to use for the next frame. `frameMs` is the time since
         * the last refresh, `playing` whether the game itself is being drawn.
         */
        scale(frameMs, playing) {
            if (!enabled()) return 1;
            const chosen = Number(globalThis.gameConfig?.renderScale);
            if (chosen > 0) return chosen;
            const max = Math.min(AUTO_MAX, Math.max(1, window.devicePixelRatio || 1));
            if (max !== scalerMax) { scaler = createScaler(max); scalerMax = max; }
            scaler.frame(frameMs, playing);
            return scaler.scale;
        },

        /** Start a frame. Returns the drawer for the world, or null for the old renderer. */
        begin() {
            if (!enabled()) return null;
            if (!level()) lighting?.free();
            atlas.maintain(view.unit);
            base.allowBlur(!level());
            device.timer.begin();
            return drawer();
        },

        /** The same for cinematics, which paint themselves before the frame starts. */
        get drawer() { return drawer(); },

        /**
         * The world is complete: light it, and treat what follows as HUD. Call
         * it under the transform the world was drawn with. `only`: a cinematic
         * shows the arena and this character, or null for the arena alone.
         */
        light,

        /** Show the page's canvas. `look` = post pass uniforms, null = without effects. */
        present(look) {
            base.allowBlur(true);
            fitBuffers();
            device.upload(picture, base.canvas);
            compose(look, lit);
            finish();
            lit = false;
            device.timer.end();
            if (device.timer.samples !== measured) { measured = device.timer.samples; picker.measure(device.timer.ms); }
            if (!shown) canvas.style.display = 'block';
            shown = true;
        },

        /** The latest picture, finished, as a canvas of its own. Null when there is none. */
        snapshot() {
            if (!enabled() || !complete) return null;
            const { width, height } = posted;
            device.pass('copy', null, { uImage: posted }, width, height);
            const copy = document.createElement('canvas');
            copy.width = width; copy.height = height;
            copy.getContext('2d').drawImage(canvas, 0, 0, width, height, 0, 0, width, height);
            return copy;
        },

        hide,
    };
}
