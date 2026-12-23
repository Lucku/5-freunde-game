// atlas.js — one texture full of small pictures, each drawn once with Canvas 2D
// and then reused as often as wanted.

const GAP = 1; // transparent pixels around each picture: filtering reads the neighbours

/** Rows of similar height. Returns a function (w, h) → { x, y } or null when full. */
export function createPacker(size, height = size) {
    const rows = []; // { y, height, x }
    let bottom = 0;
    return (w, h) => {
        let best = null;
        for (const r of rows) {
            if (r.height >= h && r.height <= h * 1.5 && r.x + w <= size && (!best || r.height < best.height)) best = r;
        }
        if (!best) {
            if (bottom + h > height || w > size) return null;
            best = { y: bottom, height: h, x: 0 };
            rows.push(best);
            bottom += h;
        }
        const at = { x: best.x, y: best.y };
        best.x += w;
        return at;
    };
}

export function createAtlas(device, size = 2048) {
    const texture = device.createTexture(size, size);
    const scratch = document.createElement('canvas');
    const ctx = scratch.getContext('2d');
    let pictures = new Map(), pack = createPacker(size), used = 0, unit = 1, full = false;

    return {
        texture,
        ctx, // for measuring text
        get count() { return pictures.size; },

        /** Between frames: start over when space runs out or the resolution changed. */
        maintain(newUnit) {
            if (newUnit === unit && !full && used < size * size * 0.7) return;
            unit = newUnit;
            pictures = new Map(); pack = createPacker(size); used = 0; full = false;
        },

        get: key => pictures.get(key),

        /**
         * Add the picture `key`, `w` × `h` view units, painted by `draw(ctx)`.
         * Null when the atlas is full (it is cleared before the next frame).
         */
        add(key, w, h, draw) {
            const pw = Math.ceil(w * unit) + 2 * GAP, ph = Math.ceil(h * unit) + 2 * GAP;
            const at = pack(pw, ph);
            if (!at) { full = true; return null; }
            used += pw * ph;
            if (scratch.width < pw || scratch.height < ph) {
                scratch.width = Math.max(scratch.width, pw);
                scratch.height = Math.max(scratch.height, ph);
            }
            ctx.reset();
            ctx.setTransform(unit, 0, 0, unit, GAP, GAP);
            draw(ctx);
            device.upload(texture, scratch, at.x, at.y, pw, ph);
            const uv = pixel => Math.round(pixel * 65535 / size);
            const pic = {
                // Texture coordinates and rectangle, up to the middle of the gap.
                // Farther out, filtering would mix in whatever lies next to it.
                u0: uv(at.x + GAP / 2), v0: uv(at.y + GAP / 2), u1: uv(at.x + pw - GAP / 2), v1: uv(at.y + ph - GAP / 2),
                x: -GAP / 2 / unit, y: -GAP / 2 / unit, w: (pw - GAP) / unit, h: (ph - GAP) / unit,
            };
            pictures.set(key, pic);
            return pic;
        },
    };
}
