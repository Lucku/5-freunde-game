// particles.js — up to 20,000 particles on the GPU. A new one is a single record
// in a ring; the vertex shader moves it (particle.vert). The clock is the view
// clock, so they stand still with the world.

import { viewNow } from '../core/viewClock.js';

export const MAX_PARTICLES = 20000;
export const KIND = { spark: 0, ember: 1, smoke: 2, chip: 3, fire: 4, flake: 5, bubble: 6, mote: 7, rain: 8, sand: 9 };

const FIELDS = 12, STEP = 1000 / 60;
const LONGEST = 240;      // steps a particle may live
const REBASE = 200000;    // steps after which the clock starts at 0 again: floats stay exact

export function createParticles(device) {
    const { gl } = device, data = new Float32Array(MAX_PARTICLES * FIELDS);
    const buffer = gl.createBuffer(), vao = gl.createVertexArray();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    let head = 0, sent = 0, oldest = 0; // running numbers; the place in the ring is the rest by MAX_PARTICLES
    let base = viewNow(), before = 0;

    const now = () => (viewNow() - base) / STEP;
    function clear() { head = sent = oldest = 0; base = viewNow(); before = 0; }

    function send(from, to) {
        if (to > from) gl.bufferSubData(gl.ARRAY_BUFFER, from * FIELDS * 4, data, from * FIELDS, (to - from) * FIELDS);
    }
    function draw(from, to) {
        if (to <= from) return;
        for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FIELDS * 4, from * FIELDS * 4 + i * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
    }
    gl.bindVertexArray(vao);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);

    return {
        get count() { return head - oldest; },
        clear,

        /** `vx`, `vy` in units and `life` in simulation steps; `color` linear, above 1 for more light. */
        add(kind, x, y, vx, vy, life, size, color, strength = 1) {
            const at = (head % MAX_PARTICLES) * FIELDS;
            data[at] = x; data[at + 1] = y; data[at + 2] = vx; data[at + 3] = vy;
            data[at + 4] = now(); data[at + 5] = Math.min(life, LONGEST); data[at + 6] = size; data[at + 7] = kind;
            data[at + 8] = color[0] * strength; data[at + 9] = color[1] * strength; data[at + 10] = color[2] * strength; data[at + 11] = Math.random();
            head++;
            if (head - oldest > MAX_PARTICLES) oldest = head - MAX_PARTICLES;
        },

        /** Draw all that live. `values`: uniforms of the picture they go into. */
        draw(values) {
            const t = now();
            if (t < before || t > REBASE) { clear(); return; }  // the clock was set back
            before = t;
            while (oldest < head && data[(oldest % MAX_PARTICLES) * FIELDS + 4] + LONGEST < t) oldest++;
            if (oldest === head) return;
            gl.bindVertexArray(vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            const ring = (from, to, act) => { // the ring as one or two stretches
                const a = from % MAX_PARTICLES, n = to - from;
                act(a, Math.min(MAX_PARTICLES, a + n));
                act(0, a + n - MAX_PARTICLES);
            };
            if (sent < oldest) sent = oldest;
            ring(sent, head, send);
            sent = head;
            device.use('particle', { ...values, uNow: t });
            ring(oldest, head, draw);
            gl.bindVertexArray(null);
        },
    };
}
