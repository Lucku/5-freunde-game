// lighting.js — turns the drawn world into a lit picture:
//
//   drawing + blocks + forms ─→ relief (slope, height, kind), material (gloss, glow)
//   blocks + forms ──→ shade (shadow of the key light, contact)
//   blocks + bodies + lights ─→ reach (shadow maps) ─→ light (up to 128 point lights)
//   drawing × (ambient + key + light) + fog + shafts ─→ HDR
//   HDR + effects, particles ─→ HDR ─→ bloom
//   HDR + bloom, bent by warps ─→ tonemap, colour mood ─→ + HUD ─→ picture

import { createScene } from './scene.js';
import { createForms } from './forms.js';
import { FORMS } from './art.js';
import { currentLook, lookOf } from './looks.js';
import { createNoise, NOISE_SIZE } from './noise.js';
import { FIELDS } from './list.js';
import { createQuads } from './quads.js';
import { addGroundPrograms } from './ground.js';
import { addForgePrograms } from './forge.js';
import { view } from '../core/view.js';
import { viewNow } from '../core/viewClock.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import shapeVert from './shaders/shape.vert.glsl?raw';
import lightVert from './shaders/light.vert.glsl?raw';
import groundFrag from './shaders/ground.frag.glsl?raw';
import reliefFrag from './shaders/relief.frag.glsl?raw';
import shadeFrag from './shaders/shade.frag.glsl?raw';
import formVert from './shaders/form.vert.glsl?raw';
import embossFrag from './shaders/emboss.frag.glsl?raw';
import formShadeFrag from './shaders/formshade.frag.glsl?raw';
import grooves from './shaders/grooves.glsl?raw';
import cell from './shaders/cell.glsl?raw';
import rock from './shaders/rock.glsl?raw';
import lava from './shaders/lava.glsl?raw';
import weathered from './shaders/weathered.glsl?raw';
import particleVert from './shaders/particle.vert.glsl?raw';
import particleFrag from './shaders/particle.frag.glsl?raw';
import effectVert from './shaders/effect.vert.glsl?raw';
import effectFrag from './shaders/effect.frag.glsl?raw';
import polarFrag from './shaders/polar.frag.glsl?raw';
import lightFrag from './shaders/light.frag.glsl?raw';
import litFrag from './shaders/lit.frag.glsl?raw';
import warpFrag from './shaders/warp.frag.glsl?raw';
import bloomDownFrag from './shaders/bloomdown.frag.glsl?raw';
import bloomUpFrag from './shaders/bloomup.frag.glsl?raw';
import gradeFrag from './shaders/grade.frag.glsl?raw';

/**
 * `detail`: pixels of the light buffers per view unit, so that their cost does
 * not grow with the display; `casters`: lights with shadows; `warps`: distortion.
 */
export const LEVELS = {
    low:    { detail: 0.5,  casters: 0,  warps: false },
    medium: { detail: 0.5,  casters: 4,  warps: true },
    high:   { detail: 0.75, casters: 8,  warps: true },
    ultra:  { detail: 1.5,  casters: 16, warps: true },
};

const BLOOM_LEVELS = 6;
const COLUMNS = 1024, ROWS = 16, SHAPES = 64; // polar.frag

const PARTS = { grooves, cell, rock, lava, weathered }; // shader code used in several places
const whole = shader => shader.replace(/^\/\/#include (\w+)$/gm, (_, name) => PARTS[name]);

/** Before `device.programsReady()`. */
export function addLightingPrograms(device) {
    device.addProgram('ground', screenVert, whole(groundFrag));
    device.addProgram('relief', shapeVert, whole(reliefFrag));
    device.addProgram('shade', shapeVert, shadeFrag);
    device.addProgram('emboss', formVert, whole(embossFrag));
    device.addProgram('formShade', formVert, whole(formShadeFrag));
    device.addProgram('polar', screenVert, polarFrag);
    device.addProgram('light', lightVert, lightFrag);
    device.addProgram('lit', screenVert, litFrag);
    device.addProgram('warp', shapeVert, warpFrag);
    device.addProgram('bloomDown', screenVert, bloomDownFrag);
    device.addProgram('bloomUp', screenVert, bloomUpFrag);
    device.addProgram('grade', screenVert, gradeFrag);
    device.addProgram('particle', particleVert, particleFrag);
    device.addProgram('effect', effectVert, effectFrag);
    addForgePrograms(device, whole);
    addGroundPrograms(device, whole);
}

/** World corners of the picture, and the way back from picture to world. */
export function viewOf(m, width, height) {
    const det = m.a * m.d - m.b * m.c;
    const inverse = [m.d / det, -m.b / det, -m.c / det, m.a / det];
    const offset = [(m.c * m.f - m.d * m.e) / det, (m.b * m.e - m.a * m.f) / det];
    const x = [], y = [];
    for (const [px, py] of [[0, 0], [width, 0], [0, height], [width, height]]) {
        x.push(inverse[0] * px + inverse[2] * py + offset[0]);
        y.push(inverse[1] * px + inverse[3] * py + offset[1]);
    }
    return { inverse, offset, visible: { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) } };
}

/**
 * After the programs are ready; again after a lost context.
 * `art`: { forge, ground, rigs, effects }, what has shapes of its own.
 */
export function createLighting(device, art, scene = createScene()) {
    const { gl } = device;
    const noise = device.createTexture(NOISE_SIZE, NOISE_SIZE, { wrapS: gl.REPEAT, bytes: createNoise() });
    const reach = device.createTarget(COLUMNS, ROWS, { format: 'rg16f', wrapS: gl.REPEAT, wrapT: gl.CLAMP_TO_EDGE });
    const forms = createForms(device);
    const quads = { blocks: createQuads(device), forms: createQuads(device, scene.forms.fields), lights: createQuads(device), warps: createQuads(device), parts: createQuads(device, scene.parts.fields), effects: createQuads(device, art.effects.list.fields) };
    const boxes = new Float32Array(SHAPES * 4), circles = new Float32Array(SHAPES * 4), casters = new Float32Array(ROWS * 4);
    let size = '', buffers = null, frame = null;

    function free() {
        if (!buffers) return;
        for (const b of Object.values(buffers).flat()) device.free(b);
        buffers = null; size = '';
    }

    function fit(w, h, level) {
        const scale = Math.min(1, level.detail / view.unit), wanted = `${w}x${h}x${scale}`;
        if (size === wanted) return;
        free();
        const lw = Math.max(1, Math.round(w * scale)), lh = Math.max(1, Math.round(h * scale));
        buffers = {
            albedo: device.createTexture(w, h),
            relief: device.createTarget(lw, lh, { second: 'rg8' }),
            shade: device.createTarget(lw, lh),
            light: device.createTarget(lw, lh, { format: 'rgba16f' }),
            warp: device.createTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), { format: 'rg16f' }),
            hdr: device.createTarget(w, h, { format: 'rgb11f' }),
            bloom: Array.from({ length: BLOOM_LEVELS }, (_, i) =>
                device.createTarget(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), { format: 'rgb11f' })),
        };
        size = wanted;
    }

    const clear = target => { device.bindTarget(target); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };

    // The shadow casters nearest to the middle of the picture.
    function loadCasters({ left, right, top, bottom }, rows) {
        const x = (left + right) / 2, y = (top + bottom) / 2;
        const nearest = ({ data, count }) => {
            const distance = i => Math.hypot(data[i * FIELDS] - x, data[i * FIELDS + 1] - y);
            const all = Array.from({ length: count }, (_, i) => i);
            if (count > SHAPES) all.sort((a, b) => distance(a) - distance(b)).length = SHAPES;
            return all;
        };
        const load = (into, list) => {
            const picked = nearest(list);
            picked.forEach((from, i) => into.set(list.data.subarray(from * FIELDS, from * FIELDS + 4), i * 4));
            return picked.length;
        };
        const counts = { boxes: load(boxes, scene.blocks), circles: load(circles, scene.bodies) };
        const lights = scene.lights.chosen;
        for (let i = 0; i < lights.count; i++) {
            const at = i * FIELDS, row = lights.data[at + 7];
            if (row >= 0 && row < rows) { casters[row * 4] = lights.data[at]; casters[row * 4 + 1] = lights.data[at + 1]; casters[row * 4 + 2] = lights.data[at + 3]; }
        }
        return counts;
    }

    return {
        scene, forms, free, noise,
        inspect: 0, // the forge viewer shows one of the buffers instead: see inspect.frag

        /** Run every pass once with something of everything. */
        warmUp(canvas, w, h, target, overlay, post) {
            fit(w, h, LEVELS.high);
            device.upload(buffers.albedo, canvas);
            scene.blocks.count = scene.forms.count = scene.parts.count = scene.bodies.count = scene.warps.count = scene.lights.chosen.count = 0;
            scene.blocks.add(10, 10, 5, 5, 0, 40, 0, 0);
            const disc = forms.fixed(FORMS.disc);
            scene.forms.add(10, 10, 20, 0, disc.x, disc.y, 2, 1, 30, 1, 0, disc.radius);
            forms.finish();
            art.forge.finish();
            art.effects.list.count = 0;
            for (let kind = 0; kind < 10; kind++) art.effects.list.add(10, 10, 5, 5, 0, kind, 0.5, 0, 1, 1, 1, 5);
            art.effects.particles.add(0, 10, 10, 0, 0, 5, 2, [1, 1, 1]);
            scene.warps.add(10, 10, 5, 5, 0, 1, 0.5, 0);
            scene.lights.chosen.add(10, 10, 40, 50, 1, 1, 1, 0);
            const { sun, ...look } = lookOf('smoke');
            const visible = { left: 0, top: 0, right: w, bottom: h };
            frame = {
                level: LEVELS.high, look, sun, rows: 1, visible, time: 0, floor: null,
                place: { uMatrix: [1, 0, 0, 1], uOffset: [0, 0], uSize: [w, h] },
                back: { uInverse: [1, 0, 0, 1], uInverseOffset: [0, 0], uSize: [w, h] },
            };
            this.render(target, overlay, post);
        },

        /**
         * Take over the drawn world. `matrix`: world → pixels while it was drawn.
         * `only`: see scene.collect. `floor`: the arena has a material (ground.js).
         */
        world(canvas, matrix, w, h, level, rs, tables, { only, calm, floor }) {
            fit(w, h, level);
            device.upload(buffers.albedo, canvas);
            const { inverse, offset, visible } = viewOf(matrix, w, h);
            scene.collect(rs, tables, visible, forms, art.rigs, { only, calm });
            art.forge.finish();
            const rows = scene.lights.choose(visible, level.casters, calm);
            const { sun, ...look } = currentLook(rs, art.weather.power);
            frame = {
                level, look, sun, rows, visible, floor: floor ? tables.arena : null,
                place: { uMatrix: [matrix.a, matrix.b, matrix.c, matrix.d], uOffset: [matrix.e, matrix.f], uSize: [w, h] },
                back: { uInverse: inverse, uInverseOffset: offset, uSize: [w, h] },
                time: calm ? 0 : viewNow() / 1000 % 3600,
            };
        },

        /** Light it and draw it into `target`, the `overlay` on top. `post`: as in core/postProcess.js, or null. */
        render(target, overlay, post) {
            const { level, look, sun, rows, visible, place, back, time, floor } = frame, b = buffers;
            const sweep = [-sun[0] / sun[2] * 1.1, -sun[1] / sun[2] * 1.1];

            device.blend('none');
            const carve = { uAlbedo: b.albedo, uTexel: [1 / b.relief.width, 1 / b.relief.height], uGlow: look.glow };
            if (floor) art.ground.relief(b.relief, noise, floor, { visible, back, place, time, carve });
            else device.pass('ground', b.relief, { uNoise: noise, ...back, uRough: look.rough, uGloss: look.gloss, ...carve });
            quads.blocks.load(scene.blocks);
            quads.forms.load(scene.forms);
            quads.parts.load(scene.parts);
            if (!floor) {
                device.use('relief', { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 0, ...carve });
                quads.blocks.draw();
            }
            const pixel = Math.hypot(back.uInverse[0], back.uInverse[1]) * b.albedo.width / b.relief.width;
            device.use('emboss', { ...place, uSweep: [0, 0], uPixel: pixel, uSheet: forms.texture });
            quads.forms.draw();
            device.use('emboss', { uSheet: art.forge.shapes });
            quads.parts.draw();

            clear(b.shade);
            device.blend('max');
            device.use('shade', { ...place, uSweep: sweep, uMargin: 24 });
            quads.blocks.draw();
            device.use('formShade', { ...place, uSweep: sweep, uSheet: forms.texture });
            quads.forms.draw();
            device.use('formShade', { uSheet: art.forge.shapes });
            quads.parts.draw();

            if (rows) {
                const n = loadCasters(visible, rows);
                device.blend('none');
                device.pass('polar', reach, { uLights: casters, uBoxes: boxes, uCircles: circles, uBoxCount: n.boxes, uCircleCount: n.circles, uColumns: COLUMNS });
            }
            clear(b.light);
            device.blend('add');
            quads.lights.load(scene.lights.chosen);
            device.use('light', { ...place, uRelief: b.relief, uMaterial: b.relief.second, uReach: reach, uRows: ROWS, uColumns: COLUMNS });
            quads.lights.draw();

            device.blend('none');
            device.pass('lit', b.hdr, {
                uAlbedo: b.albedo, uRelief: b.relief, uMaterial: b.relief.second, uShade: b.shade, uLight: b.light, uNoise: noise, ...back,
                uAmbient: look.ambient, uKey: look.key, uSun: sun, uGlow: look.glow, uTime: time,
                uFog: look.fog, uShafts: look.shafts,
            });

            // What shines by itself is light on top of the lit picture.
            device.blend('over');
            quads.effects.load(art.effects.list);
            device.use('effect', { ...place, uNoise: noise, uRelief: b.relief, uTime: time });
            quads.effects.draw();
            art.effects.particles.draw({ ...place, uNoise: noise, uLight: b.light, uAmbient: look.ambient, uMiddle: [(visible.left + visible.right) / 2, (visible.top + visible.bottom) / 2] });
            device.blend('none');

            if (this.inspect) device.pass('inspect', b.hdr, { uRelief: b.relief, uMaterial: b.relief.second, uShade: b.shade, uLight: b.light, uSun: sun, uView: this.inspect });

            const warps = level.warps ? scene.warps.count : 0;
            if (warps) {
                clear(b.warp);
                device.blend('add');
                quads.warps.load(scene.warps);
                device.use('warp', { ...place, uNoise: noise, uTime: time, uSweep: [0, 0], uMargin: 0 });
                quads.warps.draw();
                device.blend('none');
            }

            if (post) {
                let from = b.hdr;
                for (const level of b.bloom) {
                    device.pass('bloomDown', level, { uImage: from, uTexel: [1 / from.width, 1 / from.height], uThreshold: from === b.hdr ? 0.75 : 0 });
                    from = level;
                }
                device.blend('add');
                for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
                    const small = b.bloom[i];
                    device.pass('bloomUp', b.bloom[i - 1], { uImage: small, uTexel: [1 / small.width, 1 / small.height], uGain: 0.8 });
                }
                device.blend('none');
            }

            device.pass('grade', target, {
                uImage: b.hdr, uBloom: b.bloom[0], uWarp: b.warp, uOverlay: overlay, uWarps: warps,
                uMatrix: place.uMatrix, uSize: place.uSize,
                uBloomTint: post ? look.bloom : [0, 0, 0],
                uExposure: look.exposure, uContrast: post ? look.contrast : 1, uSaturation: post ? look.saturation : 1,
                uShadows: look.shadows, uLights: look.lights,
                uChromatic: post ? post.uChromatic : 0, uVignette: post ? post.uVignette : 0, uTime: time,
            });
        },
    };
}
