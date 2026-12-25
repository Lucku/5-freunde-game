// forge.js — sculpts the parts of characters and props. A part is a list of
// rounded shapes with a height and a material (render/parts/*.js). The GPU turns
// it once into a picture and its shape (sculpt.frag, finish.frag), kept on two
// sheets: colour for the sprites, height, gloss and glow for the light. They hold
// what is in play, not everything there is.
//
// In a part, the body's radius is 1, x points where the character looks, and
// heights run from 0 (ground) to 1.

import { createPacker } from './atlas.js';
import { srgb } from './color.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import sculptFrag from './shaders/sculpt.frag.glsl?raw';
import finishFrag from './shaders/finish.frag.glsl?raw';

const SIZE = 2048, GAP = 4;    // the sheets; room between cells, for their smaller copies
const LOOSE = 384;             // height of the strip below, for what lies around in the present arena
const LARGEST = 512;           // cell, in texels
const ROOMY = 0.4;             // share of the sheet that may be taken when a new arena begins
export const MAX_SHAPES = 48, MAX_MATERIALS = 8;

/**
 * What things are made of.
 *   low, high   colours: in the corners, on worn edges
 *   gloss       0 = chalk, 1 = polished metal
 *   glow        0 = no, 1 = shines by itself
 *   grain       [size, height] of its unevenness
 *   cracks      [size, depth, colour, glow]
 */
const PLAIN = { gloss: 0.3, glow: 0, grain: [3, 0.03], cracks: [0, 0, '#000000', 0] };

const KIND = { disc: 0, box: 1, limb: 2, poly: 3, bow: 4 }, FORM = { round: 0, flat: 1, hollow: 2 };

/** The shapes and materials of a part as shader values. */
export function describe(part, materials) {
    const shapes = new Float32Array(MAX_SHAPES * 16), used = [];
    let count = 0;
    function add(kind, a, b, c, { x = 0, y = 0, turn = 0, z = 0, rise = 0.3, edge = 0.2, form = 'round', of, on = false, melt = 0, both = false, around = 0 }) {
        if (count === MAX_SHAPES) throw new Error(`forge: more than ${MAX_SHAPES} shapes in "${part.name}"`);
        let material = -1;
        if (of) {
            if (!materials[of]) throw new Error(`forge: no material "${of}" (${part.name})`);
            material = used.indexOf(of);
            if (material < 0) material = used.push(of) - 1;
            if (used.length > MAX_MATERIALS) throw new Error(`forge: more than ${MAX_MATERIALS} materials in "${part.name}"`);
        }
        shapes.set([x, y, Math.cos(turn), Math.sin(turn), a, b, c, KIND[kind], z, rise, edge, FORM[form], material, on ? 1 : 0, melt, both ? -1 : around], count++ * 16);
    }
    part.build({
        /** Half sizes. All shapes: `on` = raised (or carved, with a negative rise) on what is there already. */
        disc: (a, b, o) => add('disc', a, b, 0, o),
        box: (a, b, corner, o) => add('box', a, b, corner, o),
        /** From (x, y) in the direction `turn`, thickness at both ends. */
        limb: (length, from, to, o) => add('limb', length, from, to, o),
        poly: (radius, corners, o) => add('poly', radius, o.stretch || 1, corners, o),
        /** Part of a ring, pointed at both ends. */
        bow: (radius, angle, thick, o) => add('bow', radius, angle, thick, o),
    });
    const low = new Float32Array(MAX_MATERIALS * 4), high = low.slice(), crack = low.slice(), grain = low.slice();
    used.forEach((name, i) => {
        const m = { ...PLAIN, ...materials[name] };
        low.set([...srgb(m.low), m.gloss], i * 4);
        high.set([...srgb(m.high), m.glow], i * 4);
        crack.set([...srgb(m.cracks[2] || '#000000'), m.cracks[3] || 0], i * 4);
        grain.set([m.grain[0], m.grain[1], m.cracks[0], m.cracks[1]], i * 4);
    });
    return { shapes, count, low, high, crack, grain };
}

/** Before `device.programsReady()`. `whole` puts shared shader code in place. */
export function addForgePrograms(device, whole) {
    device.addProgram('sculpt', screenVert, whole(sculptFrag));
    device.addProgram('finish', screenVert, whole(finishFrag));
}

export function createForge(device, materials) {
    const { gl } = device;
    const sheet = device.createTarget(SIZE, SIZE + LOOSE, { mips: true, second: 'rgba8' });
    const draft = device.createTarget(LARGEST * 2, LARGEST * 2, { format: 'rgba16f' });
    const cells = new Map();
    let pack = createPacker(SIZE), used = 0, full = false, detail = 1, cleared = -Infinity;
    let stale = false, loose = null, packLoose = null;

    /** Empty the rows of the sheet from `y` on. */
    function wipe(y, height) {
        device.bindTarget(sheet);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, y, SIZE, height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
    }
    wipe(0, SIZE + LOOSE);

    function sculpt(part) {
        const { shapes, count, low, high, crack, grain } = describe(part, materials), stays = !loose?.includes(part), reach = part.half * part.radius;
        const size = Math.min(LARGEST, Math.ceil(reach * 2 * part.detail * (stays ? detail : 1))), at = (stays ? pack : packLoose)(size + 2 * GAP, size + 2 * GAP);
        if (!at) { // draws nothing in this frame; tidy() makes room before the next
            full = true;
            return { half: reach, wide: reach, unit: part.radius, x: 0, y: 0, scale: 0, u0: 0, v0: 0, u1: 0, v1: 0 };
        }
        if (stays) used += (size + 2 * GAP) ** 2;
        const x = at.x + GAP, y = at.y + GAP + (stays ? 0 : SIZE), seed = part.seed || 0;
        device.blend('none');
        device.bindTarget(draft);
        gl.viewport(0, 0, size * 2, size * 2);
        device.use('sculpt', { uFlip: 0, uShapes: shapes, uCount: count, uGrain: grain, uHalf: part.half, uSeed: seed });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        device.bindTarget(sheet);
        gl.viewport(x, y, size, size);
        device.use('finish', { uFlip: 0, uSolid: draft, uPart: size / LARGEST, uAt: [x, y], uLow: low, uHigh: high, uCrack: crack, uGrain: grain, uHalf: part.half, uSeed: seed });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        stale = true;
        const uv = (texel, all = SIZE) => Math.round(texel * 65535 / all);
        return {
            half: reach, wide: reach, unit: part.radius,     // in world units: half its height and width, height 1
            x: x + size / 2, y: y + size / 2, scale: size / 2 / reach, // for emboss.frag: middle, texels per unit
            u0: uv(x), v0: uv(y, SIZE + LOOSE), u1: uv(x + size), v1: uv(y + size, SIZE + LOOSE),  // for the sprites
        };
    }

    return {
        colors: sheet, shapes: sheet.second, cells,
        /** The cell of a part, sculpted at its first use. */
        cell(part) {
            let cell = cells.get(part);
            if (!cell) cells.set(part, cell = sculpt(part));
            return cell;
        },
        /** Make room for the small things of another arena, and sculpt them. */
        lay(parts) {
            if (loose === parts) return;
            for (const p of loose || []) cells.delete(p);
            loose = parts; packLoose = createPacker(SIZE, LOOSE);
            wipe(SIZE, LOOSE);
            for (const p of parts) this.cell(p);
        },
        /**
         * Between frames: forget the characters when the sheet is full, or at a new
         * arena when it soon will be. Whoever is still there is sculpted again.
         * True: cells from before are no longer valid.
         */
        tidy(newArena) {
            if (newArena) detail = 1;
            if (!full && !(newArena && used > SIZE * SIZE * ROOMY)) return false;
            // Full again soon after: too much for one sheet, so everything gets smaller.
            const now = performance.now();
            if (full && now - cleared < 20000) detail *= 0.8;
            cleared = now;
            for (const key of [...cells.keys()]) if (!loose?.includes(key)) cells.delete(key);
            pack = createPacker(SIZE); used = 0; full = false;
            wipe(0, SIZE);
            return true;
        },
        /** A long part cut across into `n` cells, front first, to be bent like a ribbon. */
        slices(part, n) {
            let list = cells.get(`${part.name}/${n}`);
            if (list) return list;
            const whole = this.cell(part), wide = whole.half / n;
            list = Array.from({ length: n }, (_, i) => {
                const at = (n - 1 - i + 0.5) / n; // 0 = the left end of the picture, which is the back
                const u = k => Math.round(whole.u0 + (whole.u1 - whole.u0) * k);
                return { ...whole, wide, x: whole.x + (at - 0.5) * 2 * whole.half * whole.scale, u0: u(at - 0.5 / n), u1: u(at + 0.5 / n) };
            });
            cells.set(`${part.name}/${n}`, list);
            return list;
        },
        /** After sculpting, before drawing. */
        finish() {
            if (!stale) return;
            device.shrink(sheet); device.shrink(sheet.second);
            stale = false;
        },
    };
}
