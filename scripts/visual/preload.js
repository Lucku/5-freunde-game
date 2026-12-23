'use strict';
/* global window, document, requestAnimationFrame */ // renderer preload: Node + DOM

// Preload for the capture and benchmark windows (scripts/visual/electron-main.js).
//
// Adds `window.__vis`, which can take over the page's sources of
// nondeterminism so the same build draws the same pixels on every run:
//   freeze()  clock, timers and requestAnimationFrame stop following real time
//   step(n)   advance n frames of 1/60 s, running due timers and rAF callbacks
//   seed(n)   reseed Math.random and the running game's seeded generator
//
// Until freeze() everything passes through, so the game boots normally. The
// benchmark never freezes.
require('../online-test/preload.js'); // save dir + stale run-active flag

const FRAME_MS = 1000 / 60;
const EPOCH = Date.UTC(2026, 0, 15, 11, 0, 0); // fixed "today" for date labels

const native = {
    raf: requestAnimationFrame.bind(window),
    caf: window.cancelAnimationFrame.bind(window),
    setTimeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    setInterval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
    perfNow: performance.now.bind(performance),
    Date: window.Date,
};

let frozen = false;
let vNow = 0;                 // virtual performance.now()
let vFrame = 0;               // rAF timestamp; never rewinds, or the game loop would stall
let rafQueue = new Map();     // id → callback
let timers = new Map();       // id → { at, fn, args, every }
let nextId = 1e9;             // clear of native ids

const now = () => (frozen ? vNow : native.perfNow());

performance.now = now;
class VisDate extends native.Date {
    constructor(...args) { if (args.length) super(...args); else super(EPOCH + now()); }
    static now() { return Math.floor(EPOCH + now()); }
}
window.Date = VisDate;

window.requestAnimationFrame = cb => {
    if (frozen) { rafQueue.set(++nextId, cb); return nextId; }
    // A callback scheduled before freeze() that fires after it joins the queue.
    return native.raf(t => { if (frozen) rafQueue.set(++nextId, cb); else cb(t); });
};
window.cancelAnimationFrame = id => { if (!rafQueue.delete(id)) native.caf(id); };

function addTimer(fn, ms, args, repeat) {
    const wait = Math.max(0, Number(ms) || 0);
    timers.set(++nextId, { at: vNow + wait, fn, args, every: repeat ? Math.max(1, wait) : 0 });
    return nextId;
}
window.setTimeout = (fn, ms, ...a) => (frozen ? addTimer(fn, ms, a, false) : native.setTimeout(fn, ms, ...a));
const realIntervals = new Set();
window.setInterval = (fn, ms, ...a) => {
    if (frozen) return addTimer(fn, ms, a, true);
    const id = native.setInterval(fn, ms, ...a);
    realIntervals.add(id);
    return id;
};
window.clearTimeout = id => { if (!timers.delete(id)) native.clearTimeout(id); };
window.clearInterval = id => { if (!timers.delete(id)) native.clearInterval(id); };

function runDueTimers() {
    // Insertion order is good enough: ties are rare and stable between runs.
    for (const [id, t] of [...timers]) {
        if (!timers.has(id) || t.at > vNow) continue;
        if (t.every) t.at += t.every; else timers.delete(id);
        try { if (typeof t.fn === 'function') t.fn(...t.args); } catch (e) { console.error('timer threw:', e); }
    }
}

function mulberry32(a) {
    return () => {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

window.__vis = {
    frameMs: FRAME_MS,
    seed(n) {
        Math.random = mulberry32(n);
        if (window.runState) window.runState.rng = mulberry32(n ^ 0x5bd1e995);
    },
    freeze() {
        vNow = vFrame = Math.ceil(native.perfNow() / 1000) * 1000;
        frozen = true;
        realIntervals.forEach(native.clearInterval); // autosave etc. would keep firing on real time
    },
    // Restart virtual time so every shot begins at the same clock value.
    resetClock() { vNow = 1e6; timers = new Map(); window.setViewClock?.(VisDate.now()); },
    // A run that died, a dropped callback etc. would silently freeze the scene.
    pendingFrames: () => rafQueue.size,
    step(n = 1) {
        for (let i = 0; i < n; i++) {
            vNow += FRAME_MS;
            vFrame += FRAME_MS;
            runDueTimers();
            const due = rafQueue;
            rafQueue = new Map();
            for (const cb of due.values()) cb(vFrame);
        }
    },
    // CSS motion runs on the compositor clock, not on ours: jump finite
    // animations to their end and pin endless ones to one moment. Returns how
    // many were still moving.
    settleCss() {
        let moving = 0;
        for (const a of document.getAnimations()) {
            try {
                const end = a.effect && a.effect.getComputedTiming().endTime;
                if (a.playState === 'running') moving++;
                if (Number.isFinite(end)) a.finish(); else { a.pause(); a.currentTime = 1000; }
            } catch { /* detached or zero-rate animation */ }
        }
        return moving;
    },
    // Resolves once the compositor has presented the current DOM + canvases.
    painted: () => new Promise(res => native.raf(() => native.raf(() => native.setTimeout(res, 0)))),
};
