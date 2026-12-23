// forms.js — the form sheet: one small texture with the shape of everything
// that stands on the ground. The emboss shader derives slope, height and shadow
// from it. Two kinds of cells:
//
//   fixed   painted once, for art that never changes: a drawing, or a painted
//           height map (red = height, green = gloss, blue = glow)
//   live    drawn anew every frame by the game's own drawing code, for art that
//           moves: heroes, bosses, DLC enemies
//
// A cell is { x, y, half, radius, painted }: its middle, half its size and the
// radius of the body in it, in texels.

import { createPacker } from './atlas.js';

const SIZE = 1024, FIXED = 384; // rows of fixed cells; the rest is live
const BODY = 32, CELL = 48;     // a fixed cell: radius of the body, half the size
const REACH = 1.5, ROOM = 14;   // a live cell: this much larger than the body, for weapons and capes

// A canvas that takes only solid shapes: glows would swell the silhouette.
function solidCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d'), proto = Object.getPrototypeOf(ctx);
    const setTransform = proto.setTransform, mode = Object.getOwnPropertyDescriptor(proto, 'globalCompositeOperation');
    const fixed = (name, value) => Object.defineProperty(ctx, name, { configurable: true, get: () => value, set() {} });
    fixed('shadowBlur', 0); fixed('shadowOffsetX', 0); fixed('shadowOffsetY', 0); fixed('filter', 'none');
    if (mode) Object.defineProperty(ctx, 'globalCompositeOperation', {
        configurable: true,
        get: () => mode.get.call(ctx),
        // Light added on top may colour the body, not extend it.
        set(v) { mode.set.call(ctx, v === 'lighter' || v === 'screen' ? 'source-atop' : v); },
    });
    // An absolute transform means the drawing goes to the screen, not into the world.
    ctx.setTransform = ctx.resetTransform = () => setTransform.call(ctx, 0, 0, 0, 0, -1, -1);
    return { canvas, ctx, place: (scale, x, y) => setTransform.call(ctx, scale, 0, 0, scale, x, y) };
}

export function createForms(device) {
    const texture = device.createTexture(SIZE, SIZE, { mips: true });
    const stamp = solidCanvas(CELL * 2, CELL * 2), stage = solidCanvas(SIZE, SIZE - FIXED);
    const cells = new Map(), packFixed = createPacker(SIZE, FIXED);
    let packLive = null, rows = 0, before = 0, changed = true;

    return {
        texture,
        cells, // art → its cell, fixed ones only

        /** The cell of `art` = { radius, paint(ctx), painted }, painted at its first use. */
        fixed(art) {
            let cell = cells.get(art);
            if (cell) return cell;
            const at = packFixed(CELL * 2, CELL * 2);
            if (!at) return cells.values().next().value; // never in practice: room for 40
            stamp.ctx.reset();
            stamp.place(BODY / art.radius, CELL, CELL);
            art.paint(stamp.ctx);
            device.upload(texture, stamp.canvas, at.x, at.y, CELL * 2, CELL * 2);
            changed = true;
            cell = { x: at.x + CELL, y: at.y + CELL, half: CELL - 1, radius: BODY, painted: !!art.painted };
            cells.set(art, cell);
            return cell;
        },

        /** Start a frame: forget the live cells. */
        begin() {
            packLive = createPacker(SIZE, SIZE - FIXED);
            before = rows; rows = 0;
            if (before) stage.ctx.reset();
        },

        /** What `draw` paints around (x, y), one texel per world unit. Null when the sheet is full. */
        live(x, y, radius, draw) {
            const half = Math.ceil(radius * REACH + ROOM), at = packLive(half * 2, half * 2);
            if (!at) return null;
            const { ctx } = stage;
            ctx.save();
            stage.place(1, 0, 0);
            ctx.beginPath(); ctx.rect(at.x + 1, at.y + 1, half * 2 - 2, half * 2 - 2); ctx.clip();
            stage.place(1, at.x + half - x, at.y + half - y);
            globalThis.gameContext.drawInto(ctx, draw);
            ctx.restore();
            rows = Math.max(rows, at.y + half * 2);
            return { x: at.x + half, y: FIXED + at.y + half, half: half - 1, radius, painted: false };
        },

        /** Bring the texture up to date. */
        finish() {
            const height = Math.max(rows, before);
            if (!height && !changed) return;
            if (height) device.upload(texture, stage.canvas, 0, FIXED, SIZE, height);
            device.shrink(texture);
            changed = false;
        },
    };
}
