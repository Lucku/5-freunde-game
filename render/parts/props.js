// props.js — small things that lie around and block nobody. Low and dark: a
// player must never take one for a wall, a pickup or an enemy.
//
// Each floor has some that are `common`, some `other`, one `special` and one
// `rare`; `smokes` names the one that smokes, `bloom` the flower that opens
// where a hero has walked. Used by scatter() in ground.js.

import { part } from './part.js';

const PROP = { radius: 14, detail: 3.5 };
const TAU = 6.28318;
/** The same numbers on every start. */
const dice = seed => i => { const v = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); };

/** Lumps lying together. */
const heap = (name, of, { count = 7, corners = 5, form = 'round', high = 1 } = {}) => seed => part(`${name} ${seed}`, { ...PROP, half: 1.7, seed }, s => {
    const at = dice(seed);
    for (let i = 0; i < count; i++) {
        const a = i * 2.4 + at(i), far = 0.25 + 0.95 * at(i + 9), r = 0.16 + 0.34 * at(i + 20) * (1.3 - far * 0.6);
        s.poly(r, corners + (i % 3), { x: Math.cos(a) * far, y: Math.sin(a) * far, turn: at(i + 5) * 3, stretch: 0.75 + 0.4 * at(i + 3), z: 0, rise: (0.35 + r) * high, edge: r * 0.7, form, of: Array.isArray(of) ? of[i % of.length] : of });
    }
});
/** Splinters around a middle piece. */
const splinters = (name, of) => seed => part(`${name} ${seed}`, { ...PROP, half: 1.5, seed }, s => {
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + seed; s.limb(0.55 + 0.35 * Math.sin(i * 3 + seed), 0.20, 0.02, { x: Math.cos(a) * 0.12, y: Math.sin(a) * 0.12, turn: a, z: 0.1, rise: 0.5, edge: 0.13, form: 'flat', of }); }
    s.poly(0.3, 5, { turn: seed, z: 0.2, rise: 0.7, edge: 0.26, form: 'flat', of });
});
const some = (make, ...seeds) => seeds.map(make);

const skull = part('skull', { ...PROP, half: 1.2 }, s => {
    s.disc(0.44, 0.40, { z: 0, rise: 0.6, edge: 0.38, of: 'bone' }); s.box(0.26, 0.21, 0.08, { x: 0.45, z: 0, rise: 0.4, edge: 0.15, of: 'bone', melt: 0.06 });
    s.disc(0.12, 0.10, { x: 0.28, y: 0.17, both: true, on: true, rise: -0.3, edge: 0.07, of: 'dark' });
    s.limb(0.42, 0.11, 0.02, { x: -0.05, y: 0.33, both: true, turn: 1.9, z: 0.1, rise: 0.3, edge: 0.09, of: 'horn' });
});
const vent = part('vent', { ...PROP, half: 1.6 }, s => {
    for (let i = 0; i < 9; i++) { const a = i * 0.698; s.poly(0.30 + 0.07 * Math.sin(i * 5), 5, { x: Math.cos(a) * 0.78, y: Math.sin(a) * 0.78, turn: i, z: 0, rise: 0.55, edge: 0.24, of: 'basalt', melt: 0.03 }); }
    s.disc(0.62, 0.62, { z: 0, rise: 0.10, edge: 0.4, of: 'dark' }); // no glow: it would look like something to pick up
});

const shell = part('shell', { ...PROP, half: 1.2 }, s => { // a scallop
    for (let i = -4; i <= 4; i++) s.limb(0.78 - 0.03 * i * i, 0.05, 0.15, { x: -0.38, turn: i * 0.19, z: 0, rise: 0.34, edge: 0.12, of: 'shell', melt: 0.03 });
    s.box(0.12, 0.24, 0.05, { x: -0.44, z: 0, rise: 0.26, edge: 0.08, of: 'shell' });
});
const starfish = part('starfish', { ...PROP, half: 1.3 }, s => {
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; s.limb(0.92, 0.24, 0.07, { turn: a, z: 0, rise: 0.30, edge: 0.16, of: 'starfish', melt: 0.08 }); for (let k = 1; k < 4; k++) s.disc(0.05, 0.05, { x: Math.cos(a) * k * 0.22, y: Math.sin(a) * k * 0.22, on: true, rise: 0.09, edge: 0.05, of: 'shell' }); }
});
const coral = seed => part(`coral ${seed}`, { ...PROP, half: 1.6, seed }, s => { // branches in every direction
    const at = dice(seed);
    for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + at(i) * 0.5, long = 0.5 + 0.35 * at(i + 9), x = Math.cos(a), y = Math.sin(a), of = seed % 2 ? 'coralPink' : 'coralPale';
        s.limb(long, 0.15, 0.09, { turn: a, z: 0, rise: 0.42, edge: 0.12, of, melt: 0.05 });
        for (const side of [-0.6, 0.55]) s.limb(0.32, 0.10, 0.08, { x: x * long * 0.7, y: y * long * 0.7, turn: a + side, z: 0.1, rise: 0.40, edge: 0.09, of, melt: 0.04 });
    }
});

const fern = seed => part(`fern ${seed}`, { ...PROP, half: 1.8, seed }, s => {
    const at = dice(seed);
    for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + at(i) * 0.5, long = 1.05 + 0.35 * at(i + 9);
        s.limb(long, 0.05, 0.02, { turn: a, z: 0.25, rise: 0.22, edge: 0.05, of: 'fern' });
        for (let k = 1; k < 4; k++) for (const side of [-1, 1]) s.limb(0.44 - k * 0.09, 0.075, 0.02, { x: Math.cos(a) * long * (0.12 + k * 0.23), y: Math.sin(a) * long * (0.12 + k * 0.23), turn: a + side * 0.95, z: 0.12, rise: 0.22, edge: 0.06, of: 'fern' });
    }
});
const mushrooms = part('mushrooms', { ...PROP, half: 1.4 }, s => {
    for (const [x, y, r] of [[0, 0, 0.46], [0.62, 0.30, 0.30], [-0.42, 0.62, 0.25], [0.30, -0.64, 0.22]]) {
        s.disc(r, r, { x, y, z: 0.2, rise: 0.5, edge: r * 0.95, of: 'cap' });
        for (let i = 0; i < 4; i++) s.disc(r * 0.13, r * 0.13, { x: x + Math.cos(i * 1.9 + x) * r * 0.5, y: y + Math.sin(i * 1.9 + x) * r * 0.5, on: true, rise: 0.05, edge: 0.04, of: 'bone' });
    }
});
const twigs = part('twigs', { ...PROP, half: 1.5 }, s => {
    for (const [x, y, turn, long] of [[-1.0, -0.2, 0.25, 2.0], [-0.7, 0.55, -0.55, 1.7], [-0.2, -0.75, 1.15, 1.4]]) { s.limb(long, 0.12, 0.07, { x, y, turn, z: 0, rise: 0.30, edge: 0.10, of: 'wood' }); s.limb(0.42, 0.07, 0.03, { x: x + Math.cos(turn) * long * 0.5, y: y + Math.sin(turn) * long * 0.5, turn: turn + 0.8, z: 0.1, rise: 0.22, edge: 0.06, of: 'wood' }); }
});
const bloom = part('bloom', { ...PROP, half: 1.2 }, s => {
    for (let i = 0; i < 6; i++) s.limb(0.62, 0.10, 0.26, { turn: i * TAU / 6, z: 0.2, rise: 0.30, edge: 0.16, of: 'petal' });
    for (let i = 0; i < 6; i++) s.limb(0.34, 0.07, 0.17, { turn: (i + 0.5) * TAU / 6, z: 0.35, rise: 0.32, edge: 0.12, of: 'petal' });
    s.disc(0.17, 0.17, { z: 0.5, rise: 0.4, edge: 0.14, of: 'pollen' });
});

const cog = part('cog', { ...PROP, half: 1.2 }, s => {
    for (let i = 0; i < 9; i++) s.box(0.17, 0.13, 0.03, { x: Math.cos(i * TAU / 9) * 0.82, y: Math.sin(i * TAU / 9) * 0.82, turn: i * TAU / 9, z: 0, rise: 0.26, edge: 0.05, form: 'flat', of: 'iron' });
    s.disc(0.78, 0.78, { z: 0, rise: 0.28, edge: 0.08, form: 'flat', of: 'iron' });
    s.disc(0.52, 0.52, { on: true, rise: -0.12, edge: 0.06, form: 'flat', of: 'iron' });
    s.disc(0.22, 0.22, { on: true, rise: -0.2, edge: 0.05, form: 'flat', of: 'dark' });
});
const bolts = seed => part(`bolts ${seed}`, { ...PROP, half: 1.6, seed }, s => {
    const at = dice(seed);
    for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + at(i), x = Math.cos(a) * (0.4 + 0.55 * at(i + 4)), y = Math.sin(a) * (0.4 + 0.55 * at(i + 4)), turn = at(i + 8) * 6;
        if (i % 2) { s.limb(0.62, 0.09, 0.09, { x, y, turn, z: 0, rise: 0.24, edge: 0.08, of: 'steel' }); s.poly(0.19, 6, { x, y, turn, z: 0, rise: 0.32, edge: 0.05, form: 'flat', of: 'iron' }); }
        else { s.poly(0.25, 6, { x, y, turn, z: 0, rise: 0.22, edge: 0.05, form: 'flat', of: 'iron' }); s.disc(0.11, 0.11, { x, y, on: true, rise: -0.2, edge: 0.04, of: 'dark' }); }
    }
});
const pipe = part('pipe', { ...PROP, half: 1.6 }, s => {
    s.limb(1.9, 0.27, 0.27, { x: -0.95, y: -0.2, turn: 0.2, z: 0, rise: 0.5, edge: 0.25, of: 'rust' });
    for (const k of [0.15, 1.7]) s.box(0.10, 0.35, 0.03, { x: -0.95 + Math.cos(0.2) * k, y: -0.2 + Math.sin(0.2) * k, turn: 0.2, z: 0, rise: 0.58, edge: 0.06, of: 'iron' });
});

const tablet = part('tablet', { ...PROP, half: 1.4 }, s => { // a piece of a broken inscription
    s.poly(1.0, 5, { turn: 0.4, stretch: 0.72, z: 0, rise: 0.36, edge: 0.10, form: 'flat', of: 'monolith' });
    for (const [x, y, turn, long] of [[-0.4, -0.25, 0, 0.75], [-0.1, -0.25, 1.2, 0.6], [0.25, 0.25, -0.5, 0.35]]) s.limb(long, 0.045, 0.045, { x, y, turn, on: true, rise: -0.08, edge: 0.03, of: 'runes' });
});
const urn = part('urn', { ...PROP, half: 1.3 }, s => {
    s.disc(0.62, 0.62, { z: 0, rise: 0.7, edge: 0.55, of: 'monolith' }); s.disc(0.36, 0.36, { on: true, rise: 0.12, edge: 0.08, of: 'monolith' }); s.disc(0.25, 0.25, { on: true, rise: -0.5, edge: 0.08, of: 'dark' });
});

// ── DLC ─────────────────────────────────────────────────────────────────────

/** Flat round things that lie about: coins, chips, stones for a game. */
const rounds = (name, of, { count = 6, r = 0.34, mark = null } = {}) => seed => part(`${name} ${seed}`, { ...PROP, half: 1.6, seed }, s => {
    const at = dice(seed);
    for (let i = 0; i < count; i++) {
        const a = i * 2.4 + at(i), far = 0.15 + 0.95 * at(i + 9), x = Math.cos(a) * far, y = Math.sin(a) * far, own = Array.isArray(of) ? of[i % of.length] : of;
        s.disc(r, r, { x, y, z: 0.04 * i, rise: 0.16, edge: 0.05, form: 'flat', of: own });
        if (mark) s.disc(r * 0.58, r * 0.58, { x, y, on: true, rise: -0.05, edge: 0.04, form: 'flat', of: mark });
    }
});
/** Sheets, cards, tiles: flat and square, one over the other. */
const sheets = (name, of, { count = 4, w = 0.50, h = 0.36, rise = 0.07, mark = null } = {}) => seed => part(`${name} ${seed}`, { ...PROP, half: 1.6, seed }, s => {
    const at = dice(seed);
    for (let i = 0; i < count; i++) {
        const a = i * 2.1 + at(i) * 2, far = 0.20 + 0.65 * at(i + 7), x = Math.cos(a) * far, y = Math.sin(a) * far, turn = at(i + 3) * 6;
        s.box(w, h, 0.04, { x, y, turn, z: 0.05 * i, rise, edge: 0.05, form: 'flat', of });
        if (mark) s.box(w * 0.42, h * 0.42, 0.04, { x, y, turn: turn + 0.785, on: true, rise: -0.02, edge: 0.03, form: 'flat', of: mark });
    }
});
/** A cable, a rope or a stem, in a loose curve. `end`: what is at its end. */
const strand = (name, of, end, wide = 0.08) => seed => part(`${name} ${seed}`, { ...PROP, half: 1.6, seed }, s => {
    let x = -1.1, y = 0.4 * Math.sin(seed), a = 0.3 * Math.cos(seed);
    for (let i = 0; i < 9; i++) { s.limb(0.36, wide, wide, { x, y, turn: a, z: 0, rise: 0.22, edge: wide, of, melt: 0.03 }); x += Math.cos(a) * 0.30; y += Math.sin(a) * 0.30; a += 0.75 * Math.sin(i * 1.3 + seed * 2.1); }
    s.box(0.20, 0.13, 0.04, { x, y, turn: a, z: 0, rise: 0.34, edge: 0.07, of: end });
});
/** Petals or leaves that have fallen. */
const petals = (name, of, count = 8) => seed => part(`${name} ${seed}`, { ...PROP, half: 1.7, seed }, s => {
    const at = dice(seed);
    for (let i = 0; i < count; i++) { const a = i * 2.4 + at(i), far = 0.2 + at(i + 9), turn = at(i + 4) * 6; s.limb(0.34, 0.06, 0.17, { x: Math.cos(a) * far, y: Math.sin(a) * far, turn, z: 0.02 * i, rise: 0.14, edge: 0.10, of: Array.isArray(of) ? of[i % of.length] : of }); }
});
const feather = seed => part(`feather ${seed}`, { ...PROP, half: 1.4, seed }, s => {
    s.limb(2.1, 0.05, 0.02, { x: -1.05, turn: 0.12 * seed, z: 0.1, rise: 0.20, edge: 0.04, of: 'ivory' });
    for (let i = 0; i < 9; i++) for (const side of [-1, 1]) s.limb(0.52 - 0.035 * Math.abs(i - 3), 0.09, 0.03, { x: -0.55 + i * 0.17, y: (-0.55 + i * 0.17 + 1.05) * Math.tan(0.12 * seed), turn: side * 0.62 + 0.12 * seed, z: 0, rise: 0.13, edge: 0.07, of: 'marble' });
});
const lying = (name, of, neck, cork) => part(name, { ...PROP, half: 1.4 }, s => { // a bottle on its side
    s.limb(1.0, 0.36, 0.36, { x: -0.75, turn: 0.3, z: 0, rise: 0.55, edge: 0.33, of }); s.limb(0.55, 0.15, 0.12, { x: 0.35, y: 0.33, turn: 0.3, z: 0, rise: 0.40, edge: 0.11, of: neck, melt: 0.06 }); s.box(0.10, 0.14, 0.03, { x: 0.90, y: 0.50, turn: 0.3, z: 0, rise: 0.44, edge: 0.06, of: cork });
});
const bowl = (name, of, inside) => part(name, { ...PROP, half: 1.2 }, s => {
    s.disc(0.80, 0.80, { z: 0, rise: 0.6, edge: 0.30, of }); s.disc(0.62, 0.62, { on: true, rise: -0.42, edge: 0.16, of: inside }); s.disc(0.22, 0.22, { on: true, rise: 0.12, edge: 0.18, of });
});
const flower = (name, of, middle) => part(name, { ...PROP, half: 1.3 }, s => { // many petals, wound into each other
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6 - k; i++) s.limb(0.92 - k * 0.26, 0.16, 0.34 - k * 0.07, { turn: i * TAU / (6 - k) + k * 0.5, z: 0.12 * k, rise: 0.34, edge: 0.18, of });
    s.disc(0.15, 0.15, { z: 0.42, rise: 0.30, edge: 0.12, of: middle });
});
const candles = part('candles', { ...PROP, half: 1.3 }, s => { // burnt out: no glow
    s.disc(0.95, 0.80, { z: 0, rise: 0.12, edge: 0.20, of: 'wax' });
    for (const [x, y, r] of [[-0.30, -0.18, 0.34], [0.38, 0.04, 0.27], [-0.06, 0.44, 0.22]]) { s.disc(r, r, { x, y, z: 0.1, rise: 0.5 + r, edge: 0.10, of: 'wax' }); s.disc(r * 0.55, r * 0.55, { x, y, on: true, rise: -0.14, edge: 0.08, of: 'wax' }); s.disc(0.05, 0.05, { x, y, on: true, rise: 0.14, edge: 0.04, of: 'dark' }); }
});
const key = part('key', { ...PROP, half: 1.3 }, s => {
    s.disc(0.42, 0.42, { x: -0.70, z: 0, rise: 0.26, edge: 0.14, of: 'gold' }); s.disc(0.21, 0.21, { x: -0.70, on: true, rise: -0.24, edge: 0.07, of: 'dark' });
    s.limb(1.30, 0.09, 0.09, { x: -0.34, z: 0, rise: 0.26, edge: 0.08, of: 'gold' }); for (const x of [0.62, 0.86]) s.box(0.07, 0.20, 0.02, { x, y: 0.22, z: 0, rise: 0.22, edge: 0.05, of: 'gold' });
});
const cup = part('cup', { ...PROP, half: 1.5 }, s => { // lies on its side
    s.limb(0.85, 0.20, 0.52, { x: 0.05, z: 0, rise: 0.7, edge: 0.34, of: 'gold' }); s.limb(0.55, 0.10, 0.10, { x: -0.55, z: 0, rise: 0.34, edge: 0.09, of: 'gold' }); s.box(0.10, 0.46, 0.06, { x: -0.66, z: 0, rise: 0.5, edge: 0.10, of: 'gold' }); s.disc(0.13, 0.40, { x: 0.93, on: true, rise: -0.3, edge: 0.10, of: 'dark' });
});
const pickaxe = part('pickaxe', { ...PROP, half: 1.6 }, s => {
    s.limb(2.2, 0.10, 0.12, { x: -1.2, y: 0.5, turn: -0.42, z: 0, rise: 0.28, edge: 0.10, of: 'wood' }); for (const side of [-1, 1]) s.limb(0.95, 0.17, 0.03, { x: 0.68, y: -0.34, turn: -0.42 + side * 1.42, z: 0.1, rise: 0.36, edge: 0.12, of: 'iron' });
});
const planks = part('planks', { ...PROP, half: 1.6 }, s => { for (const [y, turn, long, x] of [[-0.42, 0.10, 1.25, -0.05], [0.05, -0.06, 1.05, 0.15], [0.48, 0.16, 1.15, -0.15]]) { s.box(long, 0.17, 0.03, { x, y, turn, z: 0, rise: 0.24, edge: 0.06, form: 'flat', of: 'wood' }); s.disc(0.05, 0.05, { x: x + long * 0.7, y: y + turn * long * 0.7, on: true, rise: 0.05, edge: 0.03, of: 'rust' }); } });
const coil = part('coil', { ...PROP, half: 1.4 }, s => { // around a piece of slate
    s.limb(2.1, 0.20, 0.20, { x: -1.05, turn: 0.25, z: 0, rise: 0.32, edge: 0.16, of: 'slate' }); for (let i = 0; i < 8; i++) s.box(0.055, 0.36, 0.05, { x: -0.62 + i * 0.18, y: (-0.62 + i * 0.18 + 1.05) * 0.255, turn: 0.38, z: 0.1, rise: 0.46, edge: 0.05, of: 'copper' });
});
const circuit = part('circuit', { ...PROP, half: 1.4 }, s => {
    s.box(0.95, 0.72, 0.06, { turn: 0.3, z: 0, rise: 0.16, edge: 0.05, form: 'flat', of: 'casing' }); s.box(0.34, 0.34, 0.03, { x: -0.10, y: 0.05, turn: 0.3, on: true, rise: 0.16, edge: 0.05, form: 'flat', of: 'ink' });
    for (const [x, y] of [[0.52, -0.15], [0.40, 0.42], [-0.62, 0.20]]) s.box(0.15, 0.09, 0.02, { x, y, turn: 0.3, on: true, rise: 0.12, edge: 0.04, form: 'flat', of: 'steel' }); for (let i = 0; i < 5; i++) s.limb(0.20, 0.03, 0.03, { x: -0.40 + i * 0.16, y: -0.55 + i * 0.05, turn: 1.87, on: true, rise: 0.05, edge: 0.02, of: 'copper' });
});
const column = part('column', { ...PROP, half: 1.5 }, s => { // a piece of one, fallen over
    s.box(1.05, 0.55, 0.05, { turn: 0.2, z: 0, rise: 0.8, edge: 0.45, of: 'marble' }); for (const y of [-0.32, -0.11, 0.11, 0.32]) s.limb(1.9, 0.05, 0.05, { x: -0.95 - y * 0.2, y: y - 0.19, turn: 0.2, on: true, rise: -0.10, edge: 0.06, of: 'marble' }); s.box(0.12, 0.64, 0.05, { x: 1.02, y: 0.21, turn: 0.2, z: 0, rise: 0.95, edge: 0.10, of: 'gold' });
});
const cubes = part('dice', { ...PROP, half: 1.4 }, s => {
    for (const [x, y, turn, pips] of [[-0.45, -0.15, 0.4, [[0, 0], [-0.24, -0.24], [0.24, 0.24]]], [0.55, 0.35, 1.1, [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]]]) { s.box(0.44, 0.44, 0.09, { x, y, turn, z: 0, rise: 0.62, edge: 0.10, form: 'flat', of: 'ivory' }); for (const [u, v] of pips) s.disc(0.08, 0.08, { x: x + u * Math.cos(turn) - v * Math.sin(turn), y: y + u * Math.sin(turn) + v * Math.cos(turn), on: true, rise: -0.10, edge: 0.05, of: 'ink' }); }
});
const record = part('record', { ...PROP, half: 1.2 }, s => { s.disc(0.98, 0.98, { z: 0, rise: 0.12, edge: 0.05, form: 'flat', of: 'ink' }); for (const r of [0.84, 0.68, 0.52]) s.disc(r, r, { on: true, rise: -0.02, edge: 0.03, form: 'flat', of: 'ink' }); s.disc(0.34, 0.34, { on: true, rise: 0.02, edge: 0.03, form: 'flat', of: 'teal' }); s.disc(0.07, 0.07, { on: true, rise: -0.08, edge: 0.03, of: 'dark' }); });
const fork = part('tuning fork', { ...PROP, half: 1.5 }, s => { s.limb(0.85, 0.11, 0.09, { x: -1.15, z: 0, rise: 0.28, edge: 0.09, of: 'steel' }); s.box(0.10, 0.36, 0.08, { x: -0.28, z: 0, rise: 0.28, edge: 0.09, of: 'steel' }); s.limb(1.35, 0.09, 0.09, { x: -0.22, y: 0.28, both: true, z: 0, rise: 0.28, edge: 0.08, of: 'steel' }); });
const hourglass = part('hourglass', { ...PROP, half: 1.4 }, s => { // lies on its side
    for (const x of [-0.92, 0.92]) s.box(0.12, 0.60, 0.05, { x, z: 0, rise: 0.55, edge: 0.09, of: 'brass' }); s.limb(0.82, 0.48, 0.08, { x: -0.82, z: 0, rise: 0.55, edge: 0.34, of: 'mirror' }); s.limb(0.82, 0.08, 0.48, { z: 0, rise: 0.55, edge: 0.34, of: 'mirror' }); s.disc(0.34, 0.26, { x: 0.52, y: 0.12, on: true, rise: 0.05, edge: 0.14, of: 'sandstone' }); s.limb(1.8, 0.05, 0.05, { x: -0.9, y: 0.52, both: true, z: 0, rise: 0.4, edge: 0.05, of: 'brass' });
});
const watch = part('pocket watch', { ...PROP, half: 1.4 }, s => { s.disc(0.78, 0.78, { z: 0, rise: 0.34, edge: 0.14, of: 'brass' }); s.disc(0.62, 0.62, { on: true, rise: -0.05, edge: 0.04, form: 'flat', of: 'paper' }); s.limb(0.45, 0.05, 0.03, { turn: -1.2, on: true, rise: 0.04, edge: 0.03, of: 'ink' }); s.limb(0.32, 0.06, 0.04, { turn: 0.5, on: true, rise: 0.04, edge: 0.03, of: 'ink' }); s.box(0.13, 0.11, 0.03, { x: 0.86, z: 0, rise: 0.30, edge: 0.07, of: 'brass' }); s.disc(0.20, 0.20, { x: 1.10, z: 0, rise: 0.20, edge: 0.08, of: 'brass' }); });
const locket = part('locket', { ...PROP, half: 1.3 }, s => { s.disc(0.46, 0.46, { x: -0.30, y: 0.36, both: true, z: 0, rise: 0.40, edge: 0.26, of: 'gold', melt: 0.08 }); s.poly(0.66, 4, { x: 0.12, z: 0, rise: 0.40, edge: 0.30, of: 'gold', melt: 0.10 }); s.disc(0.24, 0.24, { x: -0.05, on: true, rise: 0.12, edge: 0.14, of: 'ruby' }); });
const pencil = part('pencil', { ...PROP, half: 1.6 }, s => { s.limb(1.9, 0.13, 0.13, { x: -1.2, y: -0.3, turn: 0.28, z: 0, rise: 0.30, edge: 0.10, form: 'flat', of: 'teal' }); s.limb(0.42, 0.13, 0.02, { x: 0.62, y: 0.225, turn: 0.28, z: 0, rise: 0.30, edge: 0.10, of: 'wood' }); s.disc(0.05, 0.05, { x: 1.00, y: 0.335, z: 0.05, rise: 0.12, edge: 0.04, of: 'ink' }); });
const inkwell = part('inkwell', { ...PROP, half: 1.4 }, s => { s.disc(1.05, 0.66, { x: 0.22, y: 0.14, z: 0, rise: 0.04, edge: 0.10, of: 'ink' }); s.box(0.46, 0.46, 0.12, { x: -0.40, y: -0.10, turn: 0.3, z: 0, rise: 0.62, edge: 0.14, of: 'casing' }); s.disc(0.25, 0.25, { x: -0.40, y: -0.10, on: true, rise: -0.12, edge: 0.07, of: 'dark' }); });
const pawn = part('pawn', { ...PROP, half: 1.4 }, s => { s.box(0.13, 0.50, 0.06, { x: -0.86, z: 0, rise: 0.6, edge: 0.12, of: 'ivory' }); s.limb(1.10, 0.40, 0.15, { x: -0.76, z: 0, rise: 0.55, edge: 0.26, of: 'ivory' }); s.disc(0.34, 0.34, { x: 0.58, z: 0, rise: 0.60, edge: 0.32, of: 'ivory' }); });
const handMirror = part('hand mirror', { ...PROP, half: 1.5 }, s => { s.disc(0.72, 0.62, { x: -0.38, z: 0, rise: 0.26, edge: 0.10, of: 'steel' }); s.disc(0.56, 0.47, { x: -0.38, on: true, rise: -0.05, edge: 0.03, form: 'flat', of: 'mirror' }); s.limb(1.05, 0.10, 0.15, { x: 0.28, z: 0, rise: 0.26, edge: 0.10, of: 'steel' }); });
const prism = part('prism', { ...PROP, half: 1.3 }, s => { s.poly(0.88, 3, { turn: 0.4, z: 0, rise: 0.62, edge: 0.42, form: 'flat', of: 'mirror' }); });
const hat = part('top hat', { ...PROP, half: 1.3 }, s => { s.disc(1.00, 0.86, { z: 0, rise: 0.12, edge: 0.10, of: 'ink' }); s.disc(0.62, 0.55, { z: 0, rise: 0.75, edge: 0.12, form: 'flat', of: 'ink' }); s.disc(0.66, 0.59, { z: 0, rise: 0.26, edge: 0.05, of: 'cloth' }); });
const scroll = part('scroll', { ...PROP, half: 1.5 }, s => { s.box(0.92, 0.42, 0.03, { turn: 0.2, z: 0, rise: 0.08, edge: 0.04, form: 'flat', of: 'paper' }); for (const k of [-1, 1]) s.limb(1.00, 0.13, 0.13, { x: k * 0.92 + 0.10, y: k * 0.19 - 0.49, turn: 1.77, z: 0, rise: 0.30, edge: 0.12, of: 'ivory' }); });
const pot = part('flower pot', { ...PROP, half: 1.4 }, s => { // broken, the soil lies in front
    s.limb(0.95, 0.36, 0.56, { x: -0.85, turn: 0.15, z: 0, rise: 0.70, edge: 0.36, of: 'brick' }); s.box(0.13, 0.64, 0.05, { x: 0.18, y: 0.15, turn: 0.15, z: 0, rise: 0.80, edge: 0.10, of: 'brick' }); s.poly(0.55, 7, { x: 0.62, y: 0.24, z: 0, rise: 0.26, edge: 0.30, of: 'dark' }); for (const t of [-0.5, 0.2, 0.8]) s.limb(0.55, 0.05, 0.12, { x: 0.62, y: 0.24, turn: t, z: 0.15, rise: 0.24, edge: 0.08, of: 'moss' });
});
const briar = strand('briar', 'thorn', 'rose', 0.09);
const boat = part('paper boat', { ...PROP, half: 1.4 }, s => { s.limb(1.0, 0.46, 0.02, { z: 0, rise: 0.34, edge: 0.18, form: 'flat', of: 'marble' }); s.limb(1.0, 0.46, 0.02, { turn: Math.PI, z: 0, rise: 0.34, edge: 0.18, form: 'flat', of: 'marble' }); s.poly(0.42, 4, { stretch: 0.6, z: 0.2, rise: 0.42, edge: 0.24, form: 'flat', of: 'moonstone' }); });
const starStone = seed => part(`star stone ${seed}`, { ...PROP, half: 1.3, seed }, s => { for (let i = 0; i < 5; i++) s.limb(0.86, 0.32, 0.04, { turn: i * TAU / 5 + seed, z: 0, rise: 0.36, edge: 0.20, of: 'moonstone', melt: 0.05 }); });
const crescent = part('crescent', { ...PROP, half: 1.3 }, s => { for (let i = 0; i < 7; i++) { const a = 0.9 + i * 0.75, w = 0.10 + 0.20 * Math.sin((i + 0.5) / 7 * Math.PI); s.disc(w + 0.08, w, { x: Math.cos(a) * 0.66, y: Math.sin(a) * 0.66, turn: a, z: 0, rise: 0.36, edge: w * 0.9, of: 'ivory', melt: 0.14 }); } });

export const PROPS = {
    volcano: { common: some(heap('rubble', 'basalt'), 1, 2, 3, 4), other: some(splinters('shards', 'obsidian'), 1, 2), special: vent, rare: skull, smokes: vent },
    glacier: { common: some(heap('clods', ['snow', 'snow', 'ice']), 1, 2, 3), other: some(splinters('icicles', 'ice'), 1, 2), special: heap('floes', 'ice', { count: 4, form: 'flat', high: 0.7 })(5), rare: skull },
    ocean:   { common: some(heap('pebbles', 'reef', { corners: 7, high: 0.8 }), 1, 2, 3), other: some(coral, 1, 2), special: starfish, rare: shell },
    forest:  { common: [...some(fern, 1, 2), heap('mossy stones', ['moss', 'stone'])(3)], other: [twigs, heap('stones', 'stone')(4)], special: mushrooms, rare: skull, bloom },
    factory: { common: some(bolts, 1, 2, 3), other: [pipe, heap('scrap', ['iron', 'rust'], { form: 'flat', high: 0.7 })(2)], special: cog, rare: heap('coal', 'basalt')(9) },
    abyss:   { common: some(heap('chips', 'monolith', { form: 'flat' }), 1, 2, 3), other: some(splinters('needles', 'obsidian'), 5, 6), special: tablet, rare: urn },

    // DLC
    canyon:  { common: some(heap('sandstones', 'sandstone'), 1, 2, 3), other: [planks, heap('ore', ['sandstone', 'iron'], { count: 5 })(4)], special: pickaxe, rare: skull },
    thunder: { common: some(heap('slates', 'slate', { form: 'flat', high: 0.7 }), 1, 2, 3), other: some(splinters('glass', 'mirror'), 1, 2), special: coil, rare: strand('wire', 'copper', 'slate')(2) },
    chasm:   { common: some(heap('meteors', 'asteroid', { corners: 6 }), 1, 2, 3), other: some(splinters('crystals', 'amethyst'), 1, 2), special: tablet, rare: heap('cluster', ['amethyst', 'asteroid'], { count: 5 })(6) },
    fractured: { common: some(heap('cubes', 'casing', { corners: 4, form: 'flat', count: 6 }), 1, 2, 3), other: some(strand('cable', 'ink', 'casing'), 1, 2), special: circuit, rare: heap('voxels', ['casing', 'steel'], { corners: 4, form: 'flat', count: 9 })(8) },
    palace:  { common: some(heap('marble', 'marble', { form: 'flat', high: 0.6, count: 5 }), 1, 2, 3), other: some(feather, 1, 2), special: column, rare: cup },
    temple:  { common: [heap('gravel', 'sandstone', { corners: 7, high: 0.7 })(2), petals('petals', 'blossom')(1), rounds('offerings', 'gold', { count: 4, r: 0.24, mark: 'dark' })(3)], other: [candles, heap('stones', 'stone')(5)], special: bowl('bowl', 'gold', 'dark'), rare: flower('lotus', 'blossom', 'gold') },
    casino:  { common: some(rounds('casino chips', ['lacquer', 'teal', 'ivory'], { mark: 'ink' }), 1, 2, 3), other: some(sheets('cards', 'ivory', { mark: 'lacquer', w: 0.42, h: 0.60 }), 1, 2), special: cubes, rare: rounds('coins', 'gold', { count: 9, r: 0.24 })(4) },
    harmony: { common: [...some(sheets('broken keys', 'marble', { w: 0.62, h: 0.18, rise: 0.22, count: 3 }), 1, 2), sheets('black keys', 'ink', { w: 0.60, h: 0.13, rise: 0.26, count: 3 })(3)], other: some(strand('lead', 'ink', 'steel'), 3, 4), special: fork, rare: record },
    bog:     { common: [heap('mossy rocks', ['moss', 'stone'])(1), rounds('fungi', 'fungus', { count: 7, r: 0.26 })(2), heap('mud', ['stone', 'moss'], { corners: 7, high: 0.7 })(3)], other: [twigs, fern(3)], special: lying('poison bottle', 'bottle', 'bottle', 'wood'), rare: skull },
    eternity: { common: [heap('worn stones', 'sandstone', { corners: 7, high: 0.7 })(1), rounds('gears', ['brass', 'copper'], { count: 5, r: 0.30, mark: 'dark' })(2), heap('rubble of time', 'sandstone', { form: 'flat', high: 0.7 })(3)], other: [splinters('hands of clocks', 'brass')(1), planks], special: hourglass, rare: watch },
    heart:   { common: some(petals('rose petals', ['blossom', 'rose']), 1, 2, 3), other: some(splinters('rubies', 'ruby'), 1, 2), special: flower('rose', 'rose', 'rose'), rare: locket },
    mindscape: { common: [...some(sheets('notes', 'paper'), 1, 2), heap('crumpled paper', 'paper', { form: 'flat', count: 4 })(3)], other: [pencil, sheets('drawings', 'paper', { mark: 'ink' })(4)], special: inkwell, rare: pawn },
    mirrors: { common: some(splinters('mirror shards', 'mirror'), 1, 2, 3), other: some(heap('slivers', ['mirror', 'steel'], { form: 'flat', high: 0.6 }), 1, 2), special: handMirror, rare: prism },
    smog:    { common: [...some(sheets('bricks', 'brick', { w: 0.42, h: 0.22, rise: 0.30, count: 4 }), 1, 2), heap('coals', 'basalt')(3)], other: [pipe, sheets('newspapers', 'paper', { count: 3 })(2)], special: lying('green bottle', 'bottle', 'bottle', 'wood'), rare: hat },
    reliquary: { common: [heap('ivory chips', 'ivory', { form: 'flat', high: 0.6, count: 5 })(1), candles, rounds('old coins', 'gold', { count: 5, r: 0.22 })(3)], other: [scroll, heap('splinters of marble', 'ivory', { count: 4 })(4)], special: cup, rare: key },
    greenhouse: { common: [...some(sheets('broken tiles', 'tile', { w: 0.36, h: 0.36, rise: 0.12, count: 5 }), 1, 2), petals('dead leaves', ['thorn', 'moss'])(3)], other: some(briar, 1, 2), special: pot, rare: flower('dark rose', 'rose', 'thorn') },
    dreamspace: { common: [...some(heap('moon stones', 'moonstone', { corners: 7, high: 0.7, count: 5 }), 1, 2), starStone(1)], other: [feather(3), starStone(2)], special: boat, rare: crescent },
};
