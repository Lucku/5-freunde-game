// list.js — a fixed number of records of 8 or 12 floats: the shapes, lights and
// distortions of one frame, in the layout the instanced shaders read.

export const FIELDS = 8;

export function createList(capacity, fields = FIELDS) {
    const data = new Float32Array(capacity * fields);
    return {
        data, capacity, fields, count: 0,
        /** False when the list is full. */
        add(a, b, c, d, e, f, g, h, i, j, k, l) {
            if (this.count === capacity) return false;
            const at = this.count++ * fields;
            data[at] = a; data[at + 1] = b; data[at + 2] = c; data[at + 3] = d;
            data[at + 4] = e; data[at + 5] = f; data[at + 6] = g; data[at + 7] = h;
            if (fields === 12) { data[at + 8] = i; data[at + 9] = j; data[at + 10] = k; data[at + 11] = l; }
            return true;
        },
    };
}
