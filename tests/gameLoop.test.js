import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createGameLoop } from '../GameLoop.js';

// The simulation must run at the same speed on every display. The old loop
// ran one step per refresh with a cap, so 62-119 Hz displays played too fast
// or too slow.

let queue, savedRaf, savedCaf;
beforeEach(() => {
    queue = null;
    savedRaf = globalThis.requestAnimationFrame;
    savedCaf = globalThis.cancelAnimationFrame;
    globalThis.requestAnimationFrame = cb => { queue = cb; return 1; };
    globalThis.cancelAnimationFrame = () => { queue = null; };
});
afterEach(() => {
    globalThis.requestAnimationFrame = savedRaf;
    globalThis.cancelAnimationFrame = savedCaf;
});

function refresh(t) { const cb = queue; queue = null; cb(t); }

/** Run `seconds` on a display with this refresh rate; `jitter` in ms. */
function play(hz, seconds, jitter = 0) {
    const log = { steps: 0, alphas: [], perDraw: [], lags: [] };
    const loop = createGameLoop({
        onStep: (_ms, lag) => { log.steps++; log.lags.push(lag); },
        onRender: alpha => {
            log.alphas.push(alpha);
            log.perDraw.push(log.steps);
        },
    });
    loop.start();
    const n = Math.round(hz * seconds);
    for (let i = 0; i <= n; i++) refresh(1000 + i * 1000 / hz + (i % 2 ? jitter : 0));
    loop.stop();
    log.draws = log.alphas.length;
    return log;
}

describe('fixed simulation step', () => {
    for (const hz of [30, 50, 59.94, 60, 62, 75, 90, 120, 144, 165, 240]) {
        it(`runs 60 steps per second at ${hz} Hz and draws once per refresh`, () => {
            const log = play(hz, 20);
            expect(log.steps / 20).toBeGreaterThan(59.9);
            expect(log.steps / 20).toBeLessThan(60.1);
            expect(log.draws).toBe(Math.round(hz * 20));
        });
    }

    it('draws the latest step, without blending, when display and steps agree', () => {
        for (const hz of [60, 59.94, 30]) expect(new Set(play(hz, 3).alphas), `${hz} Hz`).toEqual(new Set([1]));
    });

    it('runs exactly one step per refresh at 60 Hz even when the timer jitters', () => {
        const { perDraw } = play(60, 5, 1);
        const settled = perDraw.slice(20);
        for (let i = 1; i < settled.length; i++) expect(settled[i] - settled[i - 1]).toBe(1);
    });

    it('stays in step with a 60 Hz display that drops a frame now and then', () => {
        const alphas = [];
        const loop = createGameLoop({ onRender: a => alphas.push(a) });
        loop.start();
        for (let i = 0; i < 300; i++) if (i % 10 !== 9) refresh(1000 + i * 1000 / 60);
        expect(new Set(alphas)).toEqual(new Set([1]));
    });

    it('moves the drawn moment evenly at 144 Hz', () => {
        const { alphas, perDraw } = play(144, 5);
        const at = alphas.map((a, i) => perDraw[i] - 1 + a); // drawn moment, in steps
        for (let i = 20; i < at.length; i++) expect(at[i] - at[i - 1]).toBeCloseTo(60 / 144, 3);
    });

    it('catches up at most 5 steps after a stall and drops the rest', () => {
        let steps = 0;
        const loop = createGameLoop({ onStep: () => steps++ });
        loop.start();
        for (let i = 0; i < 30; i++) refresh(1000 + i * 1000 / 60);
        const before = steps;
        refresh(1000 + 29 * 1000 / 60 + 4000);
        expect(steps - before).toBe(5);
        refresh(1000 + 30 * 1000 / 60 + 4000);
        expect(steps - before).toBe(6);
    });

    it('keeps running when a callback throws', () => {
        const err = console.error;
        console.error = () => {};
        try {
            let draws = 0;
            const loop = createGameLoop({ onStep: () => { throw new Error('boom'); }, onRender: () => draws++ });
            loop.start();
            for (let i = 0; i < 5; i++) refresh(1000 + i * 1000 / 60);
            expect(draws).toBe(4);
        } finally { console.error = err; }
    });
});
