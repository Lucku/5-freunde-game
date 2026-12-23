// GameLoop.js — requestAnimationFrame harness with a fixed simulation step.
//
// The simulation always advances in steps of 1/60 s; drawing happens once per
// display refresh. Time that does not fill a whole step stays in an accumulator
// and is handed to the renderer as `alpha` (0..1), the position between the
// previous and the latest step, so motion is even at 75, 120 or 144 Hz and the
// game runs at the same speed on every display.
//
// Displays that refresh at the step rate or a whole fraction of it (60, 59.94,
// 30 Hz) are "in lockstep": each refresh runs the same number of steps and
// draws the latest one (alpha = 1). Interpolating there would only add a frame
// of delay, and timer jitter around the step boundary would show as judder.
//
// Usage:
//   const loop = createGameLoop({
//       stepsPerSecond: 60,
//       onRafTick: () => audioManager.update(),      // every refresh
//       onStep:    (stepMs, lagMs) => step(stepMs),  // 60 times per second; lag = age of the step
//       onRender:  (alpha, frameMs) => draw(alpha),
//   });
//   loop.start();

const MAX_STEPS = 5;           // catch-up limit after a stall; the rest is dropped
const LOCKSTEP_TOLERANCE = 0.005; // share of a step
const HISTORY = 30;            // refresh intervals the display rate is judged by

export function createGameLoop({ stepsPerSecond = 60, onRafTick, onStep, onRender } = {}) {
    const stepMs = 1000 / stepsPerSecond;
    const intervals = [];
    let lastTime = 0;
    let owed     = 0; // simulated time still to run, in ms
    let running  = false;
    let rafId    = 0;

    // Average, so timer jitter cancels out; dropped frames (far from the median)
    // are left out, or they would change what we think the display does.
    function refreshInterval(dt) {
        intervals.push(dt);
        if (intervals.length > HISTORY) intervals.shift();
        const median = [...intervals].sort((a, b) => a - b)[intervals.length >> 1];
        let sum = 0, n = 0;
        for (const t of intervals) if (Math.abs(t - median) < median / 4) { sum += t; n++; }
        return sum / n;
    }

    function inLockstep(dt) {
        const perRefresh = refreshInterval(dt) / stepMs;
        const whole = Math.round(perRefresh);
        return whole >= 1 && Math.abs(perRefresh - whole) < LOCKSTEP_TOLERANCE * whole;
    }

    function guarded(name, fn, ...args) {
        if (typeof fn !== 'function') return;
        try { fn(...args); }
        catch (e) { console.error(`GameLoop ${name} threw:`, e); }
    }

    function tick(timestamp) {
        if (!running) return;
        guarded('onRafTick', onRafTick, timestamp);
        rafId = requestAnimationFrame(tick);

        if (!timestamp) timestamp = performance.now();
        const first = !lastTime;
        const dt = first ? 0 : timestamp - lastTime;
        lastTime = timestamp;
        if (dt <= 0) return;

        let steps, alpha;
        if (inLockstep(dt)) {
            steps = Math.round(dt / stepMs);
            owed = 0;
            alpha = 1;
        } else {
            owed += dt;
            steps = Math.floor(owed / stepMs);
            owed -= steps * stepMs;
            alpha = owed / stepMs;
        }
        steps = Math.min(steps, MAX_STEPS);

        for (let i = steps - 1; i >= 0; i--) guarded('onStep', onStep, stepMs, owed + i * stepMs);
        guarded('onRender', onRender, alpha, dt);
    }

    return {
        start() {
            if (running) return;
            running = true;
            rafId = requestAnimationFrame(tick);
        },
        stop() {
            running = false;
            if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        },
        get stepMs() { return stepMs; },
    };
}
