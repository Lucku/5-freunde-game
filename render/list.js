// list.js — a fixed number of records of eight floats: the shapes, lights and
// distortions of one frame, in the layout the instanced shaders read.

export const FIELDS = 8;

export function createList(capacity) {
    const data = new Float32Array(capacity * FIELDS);
    return {
        data, capacity, count: 0,
        /** False when the list is full. */
        add(a, b, c, d, e, f, g, h) {
            if (this.count === capacity) return false;
            const i = this.count++ * FIELDS;
            data[i] = a; data[i + 1] = b; data[i + 2] = c; data[i + 3] = d;
            data[i + 4] = e; data[i + 5] = f; data[i + 6] = g; data[i + 7] = h;
            return true;
        },
    };
}
