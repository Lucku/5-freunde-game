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
import { createDevice } from './gl.js';
import { createAtlas } from './atlas.js';
import { createSprites } from './sprites.js';
import { createScaler } from './scaler.js';
import { addLightingPrograms, createLighting, LEVELS } from './lighting.js';
import { createLevelPicker } from './level.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import spriteVert from './shaders/sprite.vert.glsl?raw';
import spriteFrag from './shaders/sprite.frag.glsl?raw';
import copyFrag from './shaders/copy.frag.glsl?raw';
import postFrag from './shaders/post.frag.glsl?raw';
import upscaleFrag from './shaders/upscale.frag.glsl?raw';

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
    let picture = null, posted = null; // the page's canvas; the finished picture
    let ready = false, shown = false;
    let lit = false;   // the canvas holds only the HUD: light() took the world
    let complete = false; // `posted` holds a picture
    let scaler = null, scalerMax = 0, measured = 0;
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
            picture = posted = null;
            lit = complete = false;
        }
        picture ||= device.createTexture(w, h);
        posted ||= device.createTarget(w, h);
    }

    // Draw what `fill` adds and blend it into the page's canvas.
    function batch(fill) {
        const from = sprites.count;
        fill();
        if (sprites.count === from) return;
        const { gl } = device, { ctx } = base, { pixelWidth: w, pixelHeight: h } = view;
        device.bindTarget(null, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        device.blend('over');
        sprites.draw(from, base.matrix(), w, h);
        device.blend('none');
        ctx.save();
        base.setMatrix(new DOMMatrix());
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
        ctx.restore();
    }

    const calm = () => !!globalThis.isReducedMotion?.();

    // The canvas holds the finished world, still under the camera's transform.
    function light(rs, only) {
        const name = enabled() && level();
        if (!name) return;
        fitBuffers();
        const { ctx } = base, { pixelWidth: w, pixelHeight: h } = view;
        const tables = { arena: globalThis.arena, enemies: globalThis.enemies, projectiles: globalThis.projectiles };
        lighting.world(base.canvas, base.matrix(), w, h, LEVELS[name], rs, tables, { only, calm: calm() });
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
        enemies: rs => batch(() => sprites.enemies(rs, !!level())),
        effects: rs => batch(() => { sprites.particles(rs); sprites.texts(rs); }),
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
        complete = true;
    }

    async function start() {
        await device.programsReady();
        atlas = createAtlas(device);
        sprites = createSprites(device, atlas);
        lighting?.free();
        lighting = device.hdr ? createLighting(device, lighting?.scene) : null;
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
            globalThis.gameLights = { add: lighting.scene.lights.add, wave: lighting.scene.wave };
        }
        device.pass('upscale', null, { uImage: posted, uTexel: [1, 1], uSharpen: 0, ...SEE_ALL, uSee: 0 });
        finish();
        complete = false;
        device.gl.finish();
        ready = true;
    }

    function hide() {
        if (shown) canvas.style.display = 'none';
        shown = false;
    }

    return {
        /** Set the GPU up. Never throws: without it the game uses the old renderer. */
        async init() {
            try {
                canvas = document.createElement('canvas');
                canvas.id = 'glCanvas';
                canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2;display:none;';
                device = createDevice(canvas, {
                    onLost() {
                        ready = false;
                        lit = complete = false;
                        picture = posted = null; // gone with the context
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
                if (device.hdr) addLightingPrograms(device);
                await start();
                onChange();
            } catch (e) {
                console.warn('[render] GPU renderer off:', e.message);
            }
        },

        get active() { return enabled(); },
        get device() { return device; },
        get lighting() { return lighting; }, // for the forge viewer
        get stats() {
            return enabled() ? { gpuMs: device.timer.ms, gpuSamples: device.timer.samples, sprites: sprites.count, pictures: atlas.count, lighting: level(), lights: lighting?.scene.lights.chosen.count ?? 0 } : null;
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

        /** Start a frame. Returns the sprite drawer, or null for the old renderer. */
        begin() {
            if (!enabled()) return null;
            fitBuffers();
            if (!level()) lighting?.free();
            atlas.maintain(view.unit);
            sprites.begin();
            base.allowBlur(!level());
            device.timer.begin();
            return gpu;
        },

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
