// interpolation.js — draw between two simulation steps.
//
// The simulation moves things 60 times per second; a 144 Hz display draws more
// often than that. captureStep() remembers where everything was before a step,
// withInterpolation() moves everything to the point between "before" and "now"
// for the length of one draw, then puts the exact values back.
//
// Draw code needs no change: it reads the same positions as always.
//
// Entity tables keep the previous position in their own columns (enemyPrevX …),
// so it travels with the entity when a kill moves another one into its slot.
// A fresh slot holds NaN = "no previous position" and is drawn where it is.

const TABLES = ['enemy', 'projectile', 'particle', 'floatingText', 'companion'].map(name => ({
    x: name + 'X', y: name + 'Y', prevX: name + 'PrevX', prevY: name + 'PrevY', count: name + 'Count',
    keepX: null, keepY: null, n: 0,
}));

// Farther than this in one step is a teleport, not a movement: no blending.
const MAX_STEP_DISTANCE = 160;

let _objects = []; // { o, x, y, aim, nowX, nowY, nowAim }

function blendTable(cur, prev, n, back) {
    for (let i = 0; i < n; i++) {
        const d = prev[i] - cur[i]; // NaN for a fresh slot: fails the test below
        if (d < MAX_STEP_DISTANCE && d > -MAX_STEP_DISTANCE) cur[i] += d * back;
    }
}

/** Shortest way from angle `to` back towards `from`. */
function angleDelta(from, to) {
    return Math.atan2(Math.sin(from - to), Math.cos(from - to));
}

/** Remember all positions. Call before each step, with every moving `{x, y}` object. */
export function captureStep(rs, objects) {
    for (const t of TABLES) {
        const n = rs[t.count];
        if (!n) continue;
        rs[t.prevX].set(rs[t.x].subarray(0, n));
        rs[t.prevY].set(rs[t.y].subarray(0, n));
    }
    _objects = [];
    for (const o of objects) if (o) _objects.push({ o, x: o.x, y: o.y, aim: o.aimAngle, nowX: 0, nowY: 0, nowAim: 0 });
}

/** Run `draw` with everything placed at `alpha` (0 = before the step, 1 = now). */
export function withInterpolation(rs, alpha, draw) {
    if (alpha >= 1) { draw(); return; }
    const back = 1 - alpha;

    for (const t of TABLES) {
        const n = t.n = rs[t.count];
        if (!n) continue;
        const X = rs[t.x], Y = rs[t.y];
        if (!t.keepX || t.keepX.length < X.length) {
            t.keepX = new Float32Array(X.length);
            t.keepY = new Float32Array(Y.length);
        }
        t.keepX.set(X.subarray(0, n));
        t.keepY.set(Y.subarray(0, n));
        blendTable(X, rs[t.prevX], n, back);
        blendTable(Y, rs[t.prevY], n, back);
    }
    for (const s of _objects) {
        const { o } = s;
        s.nowX = o.x; s.nowY = o.y; s.nowAim = o.aimAngle;
        const dx = s.x - o.x, dy = s.y - o.y;
        if (Math.abs(dx) < MAX_STEP_DISTANCE && Math.abs(dy) < MAX_STEP_DISTANCE) {
            o.x += dx * back;
            o.y += dy * back;
        }
        if (Number.isFinite(s.aim) && Number.isFinite(o.aimAngle)) o.aimAngle += angleDelta(s.aim, o.aimAngle) * back;
    }

    try {
        draw();
    } finally {
        for (const t of TABLES) {
            if (!t.n) continue;
            rs[t.x].set(t.keepX.subarray(0, t.n));
            rs[t.y].set(t.keepY.subarray(0, t.n));
        }
        for (const s of _objects) {
            s.o.x = s.nowX; s.o.y = s.nowY;
            if (s.nowAim !== undefined) s.o.aimAngle = s.nowAim;
        }
    }
}
