// dlcBosses.js — the bosses of the DLCs. How they move: render/poses/dlcBosses.js.

import { part } from './part.js';

const { PI, cos, sin } = Math;
const big = (radius, detail) => (name, half, build, more = {}) => part(name, { radius, detail, half, ...more }, build);

// ── DARK GOLEM (rock): obsidian, sealed; it cracks, and at last it breaks off ─
const golem = big(88, 2.2);
const SLABS = [[0.26, 0.40, 0.34, 0.3], [0.28, -0.38, 0.33, 1.2], [-0.10, 0.62, 0.32, 0.9], [-0.12, -0.60, 0.33, 0.2], [-0.42, 0.30, 0.36, 0.6], [-0.44, -0.28, 0.35, 1.4], [0.00, 0.02, 0.30, 0.8]];
const slabs = which => s => { for (const i of which) { const [x, y, r, a] = SLABS[i]; s.poly(r, 5 + i % 2, { x, y, turn: a, z: 0.55, rise: 0.38, edge: r * 0.34, form: 'flat', of: 'sealed' }); s.limb(r * 0.9, 0.03, 0.006, { x: x - r * 0.4, y: y + r * 0.1, turn: a, on: true, rise: 0.07, edge: 0.03, of: 'slate' }); } };
export const OBSIDIAN = {
    core: golem('obsidian core', 1.12, s => {
        s.disc(0.72, 0.84, { x: -0.10, z: 0.2, rise: 0.5, edge: 0.45, of: 'molten' });
        s.poly(0.40, 6, { x: -0.02, y: 0.66, both: true, turn: 0.4, z: 0.3, rise: 0.45, edge: 0.16, of: 'molten' });
        s.disc(0.20, 0.20, { x: 0.16, on: true, rise: -0.25, edge: 0.08, of: 'dark' });
        s.disc(0.15, 0.15, { x: 0.16, on: true, rise: 0.16, edge: 0.12, of: 'ember' });
    }),
    whole: golem('obsidian plates', 1.1, slabs([0, 1, 2, 3, 4, 5, 6])),
    half: golem('obsidian plates, half', 1.1, slabs([1, 2, 4])),
    last: golem('obsidian plates, last', 1.1, slabs([5])),
    slab: golem('obsidian slab', 0.36, s => s.poly(0.26, 5, { z: 0.4, rise: 0.35, edge: 0.09, form: 'flat', of: 'sealed' })),
    head: golem('obsidian head', 0.62, s => {
        for (const [y, a] of [[0.22, 2.2], [0.12, 2.7]]) s.limb(0.34, 0.11, 0.004, { x: -0.10, y, both: true, turn: a, z: 0.6, rise: 0.35, edge: 0.09, of: 'sealed' });
        s.poly(0.34, 6, { x: -0.02, z: 0.6, rise: 0.38, edge: 0.14, form: 'flat', of: 'sealed' });
        s.box(0.10, 0.22, 0.04, { x: 0.26, z: 0.6, rise: 0.25, edge: 0.07, of: 'molten' });
        s.limb(0.20, 0.055, 0.02, { x: 0.12, y: 0.07, both: true, turn: 0.95, on: true, rise: -0.10, edge: 0.03, of: 'ember' });
    }),
    arm: golem('obsidian arm', 0.55, s => { s.limb(0.50, 0.19, 0.17, { x: -0.25, z: 0.3, rise: 0.35, edge: 0.17, of: 'molten' }); s.poly(0.19, 5, { x: 0.02, z: 0.5, rise: 0.35, edge: 0.07, form: 'flat', of: 'sealed' }); }),
    fist: golem('obsidian fist', 0.6, s => {
        s.poly(0.38, 7, { z: 0.3, rise: 0.55, edge: 0.20, of: 'sealed' });
        for (const y of [-0.22, 0, 0.22]) s.box(0.15, 0.09, 0.03, { x: 0.30, y, z: 0.3, rise: 0.42, edge: 0.06, of: 'sealed' });
        for (const y of [-0.11, 0.11]) s.limb(0.34, 0.03, 0.01, { x: 0.04, y, on: true, rise: -0.10, edge: 0.03, of: 'ember' });
    }),
    foot: golem('obsidian foot', 0.44, s => s.poly(0.32, 5, { stretch: 0.8, z: 0, rise: 0.35, edge: 0.12, of: 'sealed' })),
};

// ── ZEUS (thunder): white beard, golden crown, a cloud for a throne ─────────
const god = big(80, 2.4);
export const OLYMP = {
    cloud: god('olymp cloud', 1.18, s => {
        for (const [x, y, r] of [[-0.62, 0.46, 0.38], [-0.66, -0.42, 0.40], [0.44, 0.62, 0.34], [0.48, -0.58, 0.35], [-0.10, 0.76, 0.34], [-0.06, -0.74, 0.35], [-0.86, 0.02, 0.30], [0.72, 0.10, 0.30]]) s.disc(r, r * 0.94, { x, y, z: 0, rise: 0.4, edge: r * 0.8, of: 'thunderhead', melt: 0.08 });
        s.disc(0.70, 0.66, { z: 0, rise: 0.4, edge: 0.4, of: 'thunderhead', melt: 0.08 });
    }),
    torso: god('olymp torso', 1.0, s => {
        s.disc(0.46, 0.72, { x: -0.08, z: 0.3, rise: 0.4, edge: 0.4, of: 'ivorycloth' });
        for (const [y, a] of [[0.42, 2.7], [0.22, 2.55], [0.02, 2.45], [-0.18, 2.35]]) s.limb(0.62, 0.04, 0.05, { x: 0.28, y, turn: a, on: true, rise: -0.10, edge: 0.06 });   // folds of the toga
        s.disc(0.32, 0.30, { x: -0.06, y: -0.66, z: 0.4, rise: 0.4, edge: 0.24, of: 'skin' });                                         // one shoulder bare
        s.disc(0.34, 0.32, { x: -0.06, y: 0.64, z: 0.45, rise: 0.4, edge: 0.18, of: 'gold' });
        for (const r of [0.14, 0.25]) s.bow(r, PI, 0.03, { x: -0.06, y: 0.64, on: true, rise: 0.08, edge: 0.03, of: 'brass' });
        s.limb(1.10, 0.07, 0.07, { x: 0.20, y: 0.46, turn: -1.95, on: true, rise: 0.10, edge: 0.05, of: 'gold' });
    }),
    head: god('olymp head', 0.95, s => { // the old man's face looks up to whoever looks down
        for (const [x, y, r] of [[-0.34, 0.12, 0.20], [-0.22, 0.29, 0.19], [-0.02, 0.36, 0.17], [0.17, 0.34, 0.15]]) s.disc(r, r, { x, y, both: true, z: 0.45, rise: 0.35, edge: r * 0.8, of: 'beard', melt: 0.04 });   // hair, …
        for (const [x, y, r] of [[0.34, 0.20, 0.17], [0.40, 0, 0.24], [0.54, 0.11, 0.15], [0.68, 0, 0.12]]) s.disc(r, r, { x, y, both: y > 0, z: 0.45, rise: 0.32, edge: r * 0.8, of: 'beard', melt: 0.05 });     // … and beard
        for (const y of [0.04, 0.13, 0.24]) s.limb(0.36, 0.02, 0.01, { x: 0.30, y, both: true, turn: -y * 0.9, on: true, rise: -0.09, edge: 0.03 });
        s.disc(0.26, 0.25, { x: 0.02, z: 0.55, rise: 0.36, edge: 0.2, of: 'skin' });
        s.limb(0.16, 0.045, 0.06, { x: 0.06, z: 0.7, rise: 0.28, edge: 0.05, of: 'skin' });
        s.limb(0.22, 0.075, 0.01, { x: 0.24, y: 0.03, both: true, turn: 1.0, z: 0.72, rise: 0.22, edge: 0.05, of: 'beard' });            // moustache
        s.disc(0.05, 0.055, { x: 0.12, y: 0.12, both: true, on: true, rise: 0.04, edge: 0.03, of: 'arcane' });
        s.limb(0.16, 0.05, 0.03, { x: 0.07, y: 0.05, both: true, turn: 1.75, on: true, rise: 0.13, edge: 0.03, of: 'beard' });            // brows
        s.bow(0.34, 1.0, 0.075, { x: 0.18, turn: PI, z: 0.8, rise: 0.22, edge: 0.05, of: 'gold' });                                      // crown
        for (const a of [-0.84, -0.42, 0, 0.42, 0.84]) s.limb(a ? 0.24 : 0.32, 0.09, 0.004, { x: 0.18 - 0.34 * cos(a), y: 0.34 * sin(a), turn: PI - a, z: 0.78, rise: 0.22, edge: 0.05, of: 'gold' });
        s.disc(0.05, 0.05, { x: -0.16, on: true, rise: 0.08, edge: 0.04, of: 'arcane' });
    }),
    arm: god('olymp arm', 0.55, s => { s.limb(0.52, 0.16, 0.12, { x: -0.26, z: 0.3, rise: 0.3, edge: 0.14, of: 'skin' }); s.box(0.10, 0.14, 0.04, { x: 0.12, on: true, rise: 0.12, edge: 0.05, of: 'gold' }); }),
    hand: god('olymp hand', 0.42, s => { for (const a of [-0.45, 0, 0.45]) s.limb(0.18, 0.06, 0.04, { x: 0.10, y: a * 0.24, turn: a, z: 0.35, rise: 0.25, edge: 0.05, of: 'skin' }); s.disc(0.17, 0.15, { z: 0.35, rise: 0.35, edge: 0.13, of: 'skin' }); }),
    bolt: god('olymp bolt', 0.9, s => { // the lightning he throws
        for (const [x, y, a, l] of [[-0.70, -0.06, 0.35, 0.52], [-0.24, 0.12, -0.75, 0.32], [-0.02, -0.08, 0.35, 0.50]]) s.limb(l, 0.09, 0.07, { x, y, turn: a, z: 0.6, rise: 0.3, edge: 0.06, of: 'bolt' });
        s.limb(0.36, 0.14, 0.004, { x: 0.44, y: 0.08, turn: 0.05, z: 0.6, rise: 0.3, edge: 0.07, of: 'bolt' });
    }),
};

// ── The winds share one stuff: cloud with thunder in it ─────────────────────
const giant = big(80, 2.3);
export const CLOUDGIANT = {
    puffs: giant('cloudgiant puffs', 1.15, s => {
        for (let i = 0; i < 9; i++) { const a = i * 2 * PI / 9, r = [0.36, 0.30, 0.33][i % 3]; s.disc(r, r, { x: 0.70 * cos(a), y: 0.70 * sin(a), z: 0.05, rise: 0.5, edge: r * 0.85, of: 'cloud', melt: 0.10 }); }
        s.disc(0.72, 0.72, { z: 0.1, rise: 0.4, edge: 0.4, of: 'cloud', melt: 0.10 });
    }),
    crown: giant('cloudgiant upper puffs', 0.95, s => { for (let i = 0; i < 6; i++) { const a = i * 2 * PI / 6 + 0.4, r = [0.27, 0.32][i % 2]; s.disc(r, r, { x: -0.08 + 0.48 * cos(a), y: 0.48 * sin(a), z: 0.5, rise: 0.35, edge: r * 0.85, of: 'cloud', melt: 0.09 }); } }),
    face: giant('cloudgiant face', 0.66, s => {
        s.poly(0.48, 7, { x: 0.04, z: 0.6, rise: 0.36, edge: 0.18, of: 'stone' });
        s.box(0.09, 0.30, 0.04, { x: 0.26, z: 0.75, rise: 0.25, edge: 0.07, of: 'stone' });                                        // brow
        s.limb(0.20, 0.06, 0.02, { x: 0.33, y: 0.08, both: true, turn: 1.1, on: true, rise: -0.08, edge: 0.03, of: 'arcane' });
        s.limb(0.44, 0.03, 0.006, { x: -0.10, y: -0.20, turn: 0.6, on: true, rise: -0.1, edge: 0.03, of: 'arcane' });
        s.limb(0.36, 0.03, 0.006, { x: -0.14, y: 0.16, turn: 2.4, on: true, rise: -0.1, edge: 0.03, of: 'arcane' });
    }),
    fist: giant('cloudgiant fist', 0.5, s => { for (const [x, y, r] of [[0, 0, 0.32], [0.18, 0.17, 0.18], [0.24, -0.02, 0.19], [0.17, -0.19, 0.17]]) s.disc(r, r, { x, y, z: 0.3, rise: 0.45, edge: r * 0.8, of: 'cloud', melt: 0.05 }); }),
};
const bird = big(50, 3.4);
export const STORMCROW = {
    wing: bird('stormcrow wing', 1.35, s => { // shoulder at the origin, spread along +y
        for (const [a, l] of [[1.18, 0.98], [1.38, 1.10], [1.58, 1.12], [1.78, 1.06], [1.98, 0.96], [2.20, 0.84], [2.44, 0.70], [2.72, 0.54]]) s.limb(l, 0.06, 0.115, { x: 0.02, turn: a, z: 0.1, rise: 0.26, edge: 0.09, of: 'crow' });
        for (const [a, l] of [[1.30, 0.66], [1.56, 0.66], [1.82, 0.60], [2.10, 0.50], [2.44, 0.40]]) s.limb(l, 0.05, 0.11, { x: 0.04, turn: a, z: 0.22, rise: 0.28, edge: 0.09, of: 'membrane' });
        s.limb(0.80, 0.14, 0.05, { x: 0.05, turn: 1.32, z: 0.35, rise: 0.28, edge: 0.11, of: 'crow' });
        s.limb(0.62, 0.028, 0.01, { x: 0.08, y: 0.08, turn: 1.32, on: true, rise: 0.08, edge: 0.03, of: 'arcane' });
    }),
    body: bird('stormcrow body', 1.15, s => {
        for (const a of [-0.34, -0.12, 0.12, 0.34]) s.limb(0.56, 0.09, 0.05, { x: -0.50, turn: PI + a, z: 0.15, rise: 0.25, edge: 0.07, of: 'crow' }); // tail
        s.disc(0.58, 0.34, { x: -0.10, z: 0.3, rise: 0.45, edge: 0.3, of: 'crow' });
        for (const x of [-0.38, -0.18, 0.04]) s.bow(0.20, 1.1, 0.05, { x, turn: PI, on: true, rise: 0.06, edge: 0.04, of: 'crow' });
        s.limb(0.62, 0.028, 0.008, { x: 0.24, turn: PI, on: true, rise: -0.06, edge: 0.03, of: 'arcane' });
    }),
    head: bird('stormcrow head', 0.72, s => {
        for (const [y, a] of [[0.05, 2.9], [0.13, 2.6]]) s.limb(0.40, 0.08, 0.01, { x: -0.08, y, both: true, turn: a, z: 0.6, rise: 0.25, edge: 0.06, of: 'crow' });
        s.limb(0.46, 0.125, 0.004, { x: 0.12, z: 0.55, rise: 0.36, edge: 0.10, of: 'gold' });
        s.limb(0.40, 0.012, 0.004, { x: 0.16, y: 0.03, on: true, rise: -0.12, edge: 0.02, of: 'dark' });
        s.disc(0.26, 0.24, { x: -0.02, z: 0.6, rise: 0.36, edge: 0.2, of: 'crow' });
        s.limb(0.14, 0.05, 0.015, { x: 0.05, y: 0.13, both: true, turn: 0.5, on: true, rise: 0.08, edge: 0.03, of: 'bolt' });
    }),
    claw: bird('stormcrow claw', 0.4, s => { for (const a of [-0.5, 0, 0.5]) s.limb(0.26, 0.05, 0.004, { x: 0.02, turn: a, z: 0.2, rise: 0.25, edge: 0.04, of: 'gold' }); s.disc(0.09, 0.09, { z: 0.2, rise: 0.3, edge: 0.07, of: 'gold' }); }),
};
const engine = big(70, 2.6);
const rotor = (name, core) => engine(name, 1.12, s => {
    s.limb(0.58, 0.10, 0.25, { x: 0.26, turn: 0.42, around: 5, z: 0.25, rise: 0.36, edge: 0.12, form: 'flat', of: 'teal' });
    s.limb(0.62, 0.035, 0.025, { x: 0.28, y: 0.10, turn: 0.50, around: 5, on: true, rise: 0.09, edge: 0.03, of: 'chrome' });
    s.disc(0.36, 0.36, { z: 0.45, rise: 0.4, edge: 0.10, of: 'iron' });
    s.disc(0.27, 0.27, { on: true, rise: -0.2, edge: 0.05, of: 'dark' });
    s.bow(0.17, 0.9, 0.09, { around: 3, on: true, rise: 0.14, edge: 0.06, of: core });
});
export const TURBINE = {
    rotor: rotor('turbine rotor', 'cyan'),
    hot: rotor('turbine rotor, hot', 'ember'),
    housing: engine('turbine housing', 1.1, s => {
        s.bow(0.92, PI, 0.14, { z: 0, rise: 0.4, edge: 0.07, form: 'flat', of: 'nightmetal' });
        s.disc(0.055, 0.055, { x: 0.92, around: 10, on: true, rise: 0.10, edge: 0.04, of: 'brass' });
        s.box(0.13, 0.16, 0.04, { x: 0.92, around: 5, z: 0.1, rise: 0.45, edge: 0.06, of: 'iron' });
    }),
    face: engine('turbine face', 0.6, s => {
        s.poly(0.36, 6, { x: 0.02, stretch: 1.1, z: 0.8, rise: 0.2, edge: 0.10, form: 'flat', of: 'iron' });
        for (const y of [-0.12, 0, 0.12]) s.box(0.12, 0.022, 0.01, { x: -0.16, y, on: true, rise: -0.1, edge: 0.02, of: 'dark' });
        s.limb(0.22, 0.055, 0.02, { x: 0.13, y: 0.07, both: true, turn: 1.0, on: true, rise: 0.08, edge: 0.03, of: 'cyan' });
    }),
};
const storm = big(90, 2.1);
const spiral = (name, n, size, stuff) => storm(name, 1.18, s => {
    for (let k = 0; k < n; k++) for (let i = 0; i < 6; i++) { const a = k * 2 * PI / n + i * 0.36, d = (0.34 + i * 0.125) * size, r = (0.27 - i * 0.031) * size; s.disc(r * 1.25, r, { x: d * cos(a), y: d * sin(a), turn: a + 1.2, z: 0.1, rise: 0.45, edge: r * 0.8, of: stuff, melt: 0.07 }); }
    s.disc(0.46 * size, 0.46 * size, { z: 0.1, rise: 0.45, edge: 0.3 * size, of: stuff, melt: 0.10 });
});
export const EYEWALL = {
    outer: spiral('eyewall outer', 5, 1.0, 'thunderhead'),
    inner: spiral('eyewall inner', 4, 0.74, 'cloud'),
    eye: storm('eyewall eye', 0.5, s => {
        s.disc(0.40, 0.40, { z: 0.6, rise: 0.2, edge: 0.10, of: 'dark' });
        s.disc(0.34, 0.34, { z: 0.6, rise: 0.35, edge: 0.26, of: 'gleam' });
        s.disc(0.23, 0.23, { x: 0.05, on: true, rise: 0.05, edge: 0.06, of: 'rift' });
        s.disc(0.05, 0.17, { x: 0.07, on: true, rise: 0.05, edge: 0.03, of: 'dark' });
    }),
    lid: storm('eyewall lid', 0.62, s => { s.bow(0.40, 1.35, 0.17, { turn: PI / 2, z: 0.75, rise: 0.25, edge: 0.13, of: 'thunderhead' }); s.bow(0.33, 1.15, 0.03, { turn: PI / 2, on: true, rise: 0.06, edge: 0.03, of: 'arcane' }); }),
};

// ── MIMIC KING (fortune): a chest that wears a crown; last it is a throne ───
const king = big(62, 3.0);
export const MIMIC = {
    chest: king('mimic chest', 1.05, s => {
        s.box(0.60, 0.74, 0.08, { x: -0.10, z: 0.15, rise: 0.45, edge: 0.12, of: 'wood' });
        s.box(0.44, 0.58, 0.05, { x: -0.06, on: true, rise: -0.35, edge: 0.06, of: 'dark' });
        s.box(0.62, 0.07, 0.03, { x: -0.10, y: 0.50, both: true, z: 0.2, rise: 0.46, edge: 0.04, of: 'gold' });
        s.box(0.07, 0.78, 0.03, { x: 0.46, z: 0.2, rise: 0.48, edge: 0.05, of: 'gold' });
        for (const y of [0.10, 0.28, 0.44, 0.60]) s.limb(0.20, 0.07, 0.004, { x: 0.40, y, both: true, turn: 0, z: 0.55, rise: 0.25, edge: 0.05, of: 'bone' });         // teeth
        for (const [x, y] of [[-0.20, 0.24], [0.02, 0.10], [-0.14, -0.20], [0.08, -0.32], [-0.34, 0.02]]) s.disc(0.11, 0.10, { x, y, on: true, rise: 0.10, edge: 0.05, of: 'gold' }); // what it keeps
    }),
    lid: king('mimic lid', 1.0, s => {
        s.box(0.52, 0.76, 0.10, { x: -0.08, z: 0.5, rise: 0.42, edge: 0.30, of: 'wood' });
        for (const x of [-0.36, -0.12, 0.12]) s.box(0.012, 0.74, 0.01, { x, on: true, rise: -0.08, edge: 0.02, of: 'dark' });
        s.box(0.54, 0.07, 0.03, { x: -0.08, y: 0.50, both: true, on: true, rise: 0.10, edge: 0.04, of: 'gold' });
        s.box(0.07, 0.78, 0.03, { x: 0.40, z: 0.55, rise: 0.35, edge: 0.05, of: 'gold' });
        for (const y of [0.08, 0.24, 0.40, 0.56]) s.limb(0.18, 0.065, 0.004, { x: 0.44, y, both: true, z: 0.5, rise: 0.25, edge: 0.05, of: 'bone' });
        s.disc(0.13, 0.15, { x: 0.20, y: 0.26, both: true, on: true, rise: 0.08, edge: 0.08, of: 'amber' });                       // eyes
        s.disc(0.03, 0.11, { x: 0.24, y: 0.26, both: true, on: true, rise: 0.05, edge: 0.03, of: 'dark' });
        s.disc(0.10, 0.08, { x: 0.44, on: true, rise: 0.12, edge: 0.04, of: 'brass' });
    }),
    tongue: king('mimic tongue', 0.6, s => { s.limb(0.72, 0.20, 0.13, { x: -0.34, z: 0.4, rise: 0.25, edge: 0.13, of: 'rose' }); s.limb(0.62, 0.02, 0.015, { x: -0.30, on: true, rise: -0.08, edge: 0.03 }); }),
    leg: king('mimic leg', 0.5, s => { s.limb(0.34, 0.11, 0.08, { x: -0.28, z: 0.1, rise: 0.3, edge: 0.09, of: 'wood' }); for (const a of [-0.5, 0, 0.5]) s.limb(0.22, 0.05, 0.004, { x: 0.12, turn: a, z: 0.05, rise: 0.25, edge: 0.04, of: 'bone' }); }),
    crown: king('mimic crown', 0.5, s => { s.bow(0.26, PI, 0.11, { z: 0.8, rise: 0.2, edge: 0.05, of: 'gold' }); s.limb(0.20, 0.09, 0.004, { x: 0.26, around: 7, z: 0.8, rise: 0.25, edge: 0.06, of: 'gold' }); s.disc(0.05, 0.05, { x: 0.26, around: 7, on: true, rise: 0.06, edge: 0.04, of: 'ruby' }); }),
    throne: king('mimic throne', 1.12, s => {
        s.box(0.62, 0.66, 0.08, { x: -0.06, z: 0.1, rise: 0.3, edge: 0.10, of: 'wood' });
        for (const [y, l] of [[0, 0.46], [0.24, 0.38], [0.46, 0.28]]) s.limb(l, 0.13, 0.004, { x: -0.56, y, both: y > 0, turn: PI - y * 0.6, z: 0.5, rise: 0.4, edge: 0.08, of: 'gold' });
        s.box(0.15, 0.64, 0.05, { x: -0.52, z: 0.45, rise: 0.45, edge: 0.08, of: 'gold' });
        s.box(0.09, 0.50, 0.04, { x: -0.50, on: true, rise: 0.08, edge: 0.05, of: 'wine' });
        s.box(0.46, 0.11, 0.05, { x: -0.02, y: 0.64, both: true, z: 0.35, rise: 0.4, edge: 0.07, of: 'gold' });
        s.box(0.40, 0.44, 0.08, { x: -0.04, on: true, rise: 0.06, edge: 0.14, of: 'wine' });
        for (const y of [0.12, 0.32, 0.52]) s.limb(0.22, 0.07, 0.004, { x: 0.52, y, both: true, z: 0.25, rise: 0.25, edge: 0.05, of: 'bone' });
    }),
    mask: king('mimic mask', 0.62, s => { // the king's face, cracked
        s.disc(0.42, 0.38, { x: -0.02, z: 0.6, rise: 0.38, edge: 0.26, of: 'gold' });
        s.limb(0.30, 0.13, 0.05, { x: 0.18, z: 0.6, rise: 0.3, edge: 0.10, of: 'gold', melt: 0.05 });
        s.disc(0.11, 0.08, { x: 0.10, y: 0.17, both: true, turn: -0.5, on: true, rise: -0.2, edge: 0.04, of: 'dark' });
        s.disc(0.045, 0.045, { x: 0.12, y: 0.16, both: true, on: true, rise: 0.12, edge: 0.03, of: 'ember' });
        s.bow(0.18, 1.0, 0.05, { x: 0.12, on: true, rise: -0.15, edge: 0.03, of: 'dark' });
        for (const [x, y, a, l] of [[-0.04, 0.02, 2.4, 0.36], [0.02, -0.06, -1.9, 0.30], [-0.10, 0.10, 1.3, 0.24]]) s.limb(l, 0.028, 0.004, { x, y, turn: a, on: true, rise: -0.14, edge: 0.03, of: 'dark' });
    }),
    hand: king('mimic hand', 0.45, s => { for (const a of [-0.5, 0, 0.5]) s.limb(0.24, 0.05, 0.004, { x: 0.08, y: a * 0.2, turn: a, z: 0.4, rise: 0.25, edge: 0.04, of: 'gold' }); s.disc(0.15, 0.14, { z: 0.4, rise: 0.35, edge: 0.12, of: 'gold' }); }),
    wheel: king('mimic wheel', 2.1, s => { // of fate: six fields, the colours of the game's own drawing
        ['armor', 'cyan', 'amber', 'lacquer', 'magenta', 'heal'].forEach((of, i) => s.bow(1.70, 0.50, 0.44, { turn: (i + 0.5) * PI / 3, z: 0.1, rise: 0.25, edge: 0.05, form: 'flat', of }));
        s.bow(1.96, PI, 0.05, { z: 0.15, rise: 0.3, edge: 0.03, of: 'gold' }); s.bow(1.44, PI, 0.05, { z: 0.15, rise: 0.3, edge: 0.03, of: 'gold' });
        s.limb(0.50, 0.03, 0.03, { x: 1.45, around: 6, z: 0.2, rise: 0.3, edge: 0.03, of: 'gold' });
    }, { detail: 1.9 }),
    pointer: king('mimic pointer', 0.3, s => s.poly(0.22, 3, { stretch: 0.7, z: 0.8, rise: 0.2, edge: 0.05, form: 'flat', of: 'ivory' })),
};

// ── VOID WALKER (chaos): a hole that wears a cloak ──────────────────────────
const hollow = big(72, 2.5);
export const HOLLOW = {
    cloak: hollow('hollow cloak', 1.18, s => {
        for (let i = 0; i < 10; i++) { const a = i * 2 * PI / 10, l = [0.52, 0.36, 0.46, 0.40][i % 4]; s.limb(l, 0.24, 0.006, { x: 0.52 * cos(a), y: 0.52 * sin(a), turn: a + 0.45, z: 0, rise: 0.3, edge: 0.16, of: 'starcloth', melt: 0.03 }); }
        s.disc(0.66, 0.66, { z: 0.05, rise: 0.45, edge: 0.3, of: 'starcloth', melt: 0.06 });
        s.disc(0.44, 0.44, { on: true, rise: -0.45, edge: 0.10, of: 'dark' });
        s.bow(0.47, PI, 0.03, { on: true, rise: 0.05, edge: 0.03, of: 'rift' });
    }),
    shard: hollow('hollow shard', 0.75, s => { s.bow(0.60, 0.42, 0.17, { z: 0.5, rise: 0.35, edge: 0.08, form: 'flat', of: 'voidplate' }); s.bow(0.53, 0.36, 0.03, { on: true, rise: 0.08, edge: 0.02, of: 'rift' }); }),
    eye: hollow('hollow eye', 0.34, s => { s.disc(0.10, 0.28, { z: 0.8, rise: 0.15, edge: 0.07, of: 'rift' }); s.disc(0.03, 0.12, { x: 0.02, on: true, rise: 0.05, edge: 0.02, of: 'dark' }); }),
    arm: hollow('hollow tendril', 0.5, s => { s.limb(0.80, 0.09, 0.05, { x: -0.40, z: 0.3, rise: 0.3, edge: 0.08, of: 'voidplate' }); s.limb(0.60, 0.02, 0.01, { x: -0.30, on: true, rise: 0.05, edge: 0.02, of: 'rift' }); }),
    claw: hollow('hollow claw', 0.42, s => { for (const a of [-0.55, 0, 0.55]) s.limb(0.32, 0.055, 0.004, { x: 0.02, y: a * 0.16, turn: a, z: 0.4, rise: 0.25, edge: 0.04, of: 'voidplate' }); s.disc(0.11, 0.11, { z: 0.4, rise: 0.3, edge: 0.09, of: 'voidplate' }); }),
};

// ── GLITCH BOSS (chaos): a warning that has come loose from its screen ──────
const broken = big(60, 3.0);
export const FAULT = {
    sign: broken('fault sign', 1.12, s => { // the triangle of all warnings
        s.poly(1.00, 3, { z: 0.3, rise: 0.4, edge: 0.06, form: 'flat', of: 'magenta' });
        s.poly(0.84, 3, { on: true, rise: 0.05, edge: 0.05, form: 'flat', of: 'dark' });
        for (const [x, y, w, h] of [[-0.30, 0.30, 0.03, 0.16], [-0.20, -0.36, 0.03, 0.12], [0.30, 0.16, 0.02, 0.07], [0.12, -0.27, 0.03, 0.08]]) s.box(w, h, 0.01, { x, y, on: true, rise: 0.04, edge: 0.02, form: 'flat', of: 'cyan' });
    }),
    mark: broken('fault mark', 0.62, s => { s.limb(0.52, 0.14, 0.075, { x: 0.40, turn: PI, z: 0.7, rise: 0.3, edge: 0.05, form: 'flat', of: 'gleam' }); s.disc(0.12, 0.12, { x: -0.36, z: 0.7, rise: 0.3, edge: 0.05, form: 'flat', of: 'gleam' }); }),
    chip: broken('fault chip', 0.42, s => { s.poly(0.34, 3, { z: 0.4, rise: 0.35, edge: 0.05, form: 'flat', of: 'ink' }); s.poly(0.20, 3, { on: true, rise: 0.05, edge: 0.03, form: 'flat', of: 'magenta' }); }),
    bar: broken('fault bar', 0.62, s => s.box(0.05, 0.56, 0.01, { z: 0.8, rise: 0.2, edge: 0.03, form: 'flat', of: 'cyan' })),
    trace: broken('fault trace', 1.12, s => s.poly(1.00, 3, { z: 0.2, rise: 0.3, edge: 0.06, form: 'flat', of: 'cyan' })),
};

// ── ENTROPY LORD (chaos): four arms, one eye, and what obeys it ─────────────
const lord = big(82, 2.3);
export const UNDOER = {
    robe: lord('undoer robe', 1.12, s => {
        for (let i = 0; i < 9; i++) { const a = i * 2 * PI / 9 + 0.3, l = [0.44, 0.30, 0.38][i % 3]; s.limb(l, 0.26, 0.02, { x: 0.56 * cos(a), y: 0.56 * sin(a), turn: a + 0.3, z: 0, rise: 0.25, edge: 0.18, of: 'chaos', melt: 0.03 }); }
        s.disc(0.72, 0.72, { z: 0.05, rise: 0.45, edge: 0.45, of: 'chaos', melt: 0.05 });
        s.poly(0.56, 8, { x: -0.04, z: 0.4, rise: 0.35, edge: 0.18, of: 'voidplate' });
        for (const a of [2.1, 2.6, PI]) s.limb(0.50, 0.13, 0.004, { x: 0.40 * cos(a), y: 0.40 * sin(a), turn: a, both: a < 3, z: 0.6, rise: 0.35, edge: 0.10, of: 'horn' }); // spines
    }),
    runes: lord('undoer runes', 1.0, s => { s.bow(0.84, 1.25, 0.06, { around: 2, z: 0.7, rise: 0.15, edge: 0.03, form: 'flat', of: 'gold' }); s.box(0.06, 0.035, 0.01, { x: 0.84, around: 12, on: true, rise: 0.08, edge: 0.02, of: 'rift' }); }),
    ring: lord('undoer ring', 0.72, s => { s.bow(0.58, 0.85, 0.05, { around: 3, z: 0.75, rise: 0.15, edge: 0.03, form: 'flat', of: 'gold' }); s.poly(0.06, 3, { x: 0.58, around: 9, on: true, rise: 0.08, edge: 0.02, of: 'rift' }); }),
    head: lord('undoer head', 0.6, s => {
        for (const [a, l] of [[1.9, 0.32], [2.45, 0.40], [PI, 0.44]]) s.limb(l, 0.13, 0.004, { x: 0.12 * cos(a), y: 0.18 * sin(a), turn: a, both: a < 3, z: 0.7, rise: 0.3, edge: 0.10, of: 'voidplate' });
        s.disc(0.34, 0.33, { z: 0.7, rise: 0.3, edge: 0.22, of: 'voidplate' });
        s.disc(0.22, 0.24, { x: 0.10, on: true, rise: -0.2, edge: 0.06, of: 'dark' });
        s.disc(0.16, 0.18, { x: 0.11, on: true, rise: 0.16, edge: 0.12, of: 'gleam' });
        s.disc(0.09, 0.09, { x: 0.15, on: true, rise: 0.05, edge: 0.04, of: 'rift' });
        s.disc(0.025, 0.065, { x: 0.17, on: true, rise: 0.04, edge: 0.02, of: 'dark' });
    }),
    arm: lord('undoer arm', 0.5, s => { s.limb(0.72, 0.13, 0.08, { x: -0.36, z: 0.3, rise: 0.3, edge: 0.11, of: 'chaos' }); s.box(0.06, 0.11, 0.03, { x: 0.24, on: true, rise: 0.1, edge: 0.04, of: 'gold' }); }),
    hand: lord('undoer hand', 0.42, s => { for (const a of [-0.65, -0.2, 0.25, 0.7]) s.limb(0.26, 0.042, 0.004, { x: 0.05, y: a * 0.15, turn: a, z: 0.4, rise: 0.25, edge: 0.04, of: 'bone' }); s.disc(0.11, 0.11, { z: 0.4, rise: 0.35, edge: 0.09, of: 'bone' }); }),
    orb: lord('undoer orb', 0.2, s => { s.disc(0.14, 0.14, { z: 0.6, rise: 0.4, edge: 0.13, of: 'amethyst' }); s.disc(0.07, 0.07, { on: true, rise: 0.05, edge: 0.06, of: 'rift' }); }, { detail: 3 }),
    /** Third phase: it comes apart itself. */
    cracks: lord('undoer cracks', 0.85, s => { for (const a of [0.4, 1.1, 1.9, 2.8, 3.6, 4.7, 5.5]) { s.limb(0.44, 0.04, 0.004, { x: 0.28 * cos(a), y: 0.28 * sin(a), turn: a, z: 0.8, rise: 0.12, edge: 0.03, of: 'ember' }); s.limb(0.20, 0.03, 0.004, { x: 0.52 * cos(a), y: 0.52 * sin(a), turn: a + 0.8, z: 0.8, rise: 0.12, edge: 0.03, of: 'ember' }); } }),
};

// ── Echos of Eternity ───────────────────────────────────────────────────────
const wraith = big(52, 3.4);
export const HOURGLASS = {
    shroud: wraith('hourglass shroud', 1.25, s => {
        for (const [y, l] of [[-0.52, 0.54], [-0.30, 0.76], [-0.06, 0.60], [0.18, 0.82], [0.40, 0.62], [0.56, 0.44]]) s.limb(l, 0.20, 0.045, { x: -0.28, y, turn: PI - y * 0.5, z: 0, rise: 0.25, edge: 0.15, of: 'dusk', melt: 0.08 });
        s.disc(0.54, 0.72, { x: -0.08, z: 0.05, rise: 0.4, edge: 0.42, of: 'dusk', melt: 0.08 });
        for (const y of [-0.42, -0.20, 0.20, 0.42]) s.limb(0.86, 0.03, 0.055, { x: 0.14, y: y * 0.8, turn: PI - y * 0.5, on: true, rise: -0.10, edge: 0.06 });
        s.bow(0.52, 1.1, 0.05, { x: -0.10, on: true, rise: 0.10, edge: 0.04, of: 'gold' });                                          // the hem of its collar
    }),
    glass: wraith('hourglass glass', 0.72, s => { // its heart
        s.box(0.52, 0.09, 0.03, { y: 0.36, both: true, x: 0, z: 0.5, rise: 0.35, edge: 0.05, of: 'gold', turn: 0 });
        s.poly(0.38, 3, { y: 0.17, both: true, turn: -PI / 2, stretch: 1, z: 0.5, rise: 0.3, edge: 0.08, form: 'flat', of: 'mirror' });
        s.poly(0.24, 3, { y: 0.21, both: true, turn: -PI / 2, on: true, rise: 0.06, edge: 0.05, form: 'flat', of: 'amber' });
        s.disc(0.06, 0.13, { on: true, rise: 0.10, edge: 0.04, of: 'gold' });
        for (const x of [-0.44, 0.44]) s.limb(0.70, 0.028, 0.028, { x, y: -0.35, turn: PI / 2, z: 0.6, rise: 0.3, edge: 0.03, of: 'gold' });
    }),
    head: wraith('hourglass head', 0.62, s => {
        s.limb(0.42, 0.24, 0.01, { x: -0.08, turn: PI, z: 0.6, rise: 0.3, edge: 0.18, of: 'dusk' });
        s.disc(0.34, 0.33, { x: 0.02, z: 0.6, rise: 0.36, edge: 0.24, of: 'dusk' });
        s.bow(0.25, 1.3, 0.035, { x: 0.12, on: true, rise: 0.08, edge: 0.03, of: 'gold' });
        s.disc(0.19, 0.21, { x: 0.15, on: true, rise: -0.3, edge: 0.07, of: 'dark' });
        s.disc(0.055, 0.04, { x: 0.20, y: 0.08, both: true, on: true, rise: 0.12, edge: 0.03, of: 'spectre' });
    }),
    long: wraith('hourglass long hand', 0.95, s => { s.limb(0.80, 0.085, 0.045, { x: -0.62, z: 0.4, rise: 0.3, edge: 0.06, of: 'brass' }); s.poly(0.25, 3, { x: 0.42, stretch: 0.8, z: 0.4, rise: 0.3, edge: 0.06, form: 'flat', of: 'brass' }); s.bow(0.13, PI, 0.05, { x: 0.02, z: 0.4, rise: 0.3, edge: 0.04, of: 'brass' }); s.disc(0.13, 0.13, { x: -0.62, z: 0.4, rise: 0.38, edge: 0.08, of: 'gold' }); }), // of a clock: its arms
};
const crack = big(62, 2.9);
export const RIFT = {
    rim: crack('rift rim', 1.18, s => {
        for (let i = 0; i < 11; i++) { const a = i * 2 * PI / 11, l = [0.46, 0.30, 0.40, 0.34][i % 4]; s.limb(l, 0.20, 0.004, { x: 0.58 * cos(a), y: 0.58 * sin(a), turn: a + [0.3, -0.2, 0.1][i % 3], z: 0.2, rise: 0.5, edge: 0.13, of: 'amethyst' }); }
        s.bow(0.60, PI, 0.13, { z: 0.2, rise: 0.4, edge: 0.10, of: 'asteroid' });
        s.bow(0.50, PI, 0.03, { on: true, rise: 0.05, edge: 0.03, of: 'rift' });
    }),
    hole: crack('rift hole', 0.62, s => { s.disc(0.54, 0.54, { z: 0, rise: 0.05, edge: 0.05, of: 'dark' }); s.bow(0.36, 1.15, 0.06, { x: 0.02, around: 3, on: true, rise: 0.05, edge: 0.05, of: 'lacquer' }); s.bow(0.20, 1.2, 0.045, { around: 2, on: true, rise: 0.05, edge: 0.04, of: 'rift' }); s.disc(0.07, 0.07, { on: true, rise: 0.08, edge: 0.06, of: 'gleam' }); }),
    portal: crack('rift portal', 0.42, s => { s.disc(0.22, 0.34, { z: 0.3, rise: 0.3, edge: 0.07, of: 'amethyst' }); s.disc(0.15, 0.26, { on: true, rise: -0.2, edge: 0.05, of: 'rift' }); s.disc(0.08, 0.17, { on: true, rise: 0.05, edge: 0.06, of: 'gleam' }); }),
};
const star = big(78, 2.4);
const gear = (name, n, out) => star(name, 1.12, s => { s.bow(out, 0.92, 0.12, { z: 0.4, rise: 0.35, edge: 0.05, form: 'flat', of: 'etched' }); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 1.5 / n; s.box(0.06, 0.06, 0.01, { x: (out + 0.13) * cos(a), y: (out + 0.13) * sin(a), turn: a, z: 0.4, rise: 0.33, edge: 0.03, form: 'flat', of: 'etched' }); } s.bow(out, 0.80, 0.025, { on: true, rise: 0.06, edge: 0.02, of: 'gold' }); });
export const COLLAPSE = {
    core: star('collapse core', 0.72, s => { s.disc(0.62, 0.62, { z: 0.3, rise: 0.4, edge: 0.10, of: 'arcane' }); s.disc(0.54, 0.54, { on: true, rise: 0.12, edge: 0.30, of: 'dark' }); s.bow(0.40, 0.7, 0.035, { around: 3, on: true, rise: 0.05, edge: 0.03, of: 'arcane' }); s.bow(0.24, 0.9, 0.03, { around: 2, on: true, rise: 0.05, edge: 0.03, of: 'cyan' }); s.disc(0.08, 0.08, { on: true, rise: 0.06, edge: 0.06, of: 'gleam' }); }),
    gear: gear('collapse gear', 7, 0.84),
    hand: star('collapse hand', 0.75, s => { s.limb(0.56, 0.07, 0.035, { x: 0, z: 0.8, rise: 0.15, edge: 0.03, of: 'brass' }); s.poly(0.15, 3, { x: 0.54, stretch: 0.75, z: 0.8, rise: 0.15, edge: 0.03, form: 'flat', of: 'brass' }); }),
    shard: star('collapse shard', 0.3, s => { s.poly(0.22, 4, { stretch: 0.6, turn: 0.3, z: 0.4, rise: 0.4, edge: 0.08, of: 'monolith' }); s.limb(0.22, 0.025, 0.006, { x: -0.10, turn: 0.3, on: true, rise: 0.05, edge: 0.02, of: 'arcane' }); }),
};
const idol = big(58, 3.0);
const golden = (name, open) => idol(name, 1.05, s => {
    s.disc(0.70, 0.62, { x: -0.04, z: 0.3, rise: 0.45, edge: 0.42, of: 'gold' });
    s.limb(0.36, 0.30, 0.16, { x: 0.34, z: 0.35, rise: 0.4, edge: 0.18, of: 'gold', melt: 0.06 });                             // chin
    s.limb(0.52, 0.07, 0.10, { x: -0.02, z: 0.7, rise: 0.25, edge: 0.06, of: 'brass' });                                    // nose
    s.bow(0.36, 0.95, 0.07, { x: -0.30, y: 0.22, both: true, turn: 0.35, on: true, rise: 0.12, edge: 0.05, of: 'brass' });              // brows
    s.disc(0.12, 0.17, { x: 0.12, y: 0.26, both: true, turn: -0.35, on: true, rise: -0.28, edge: 0.05, of: 'dark' });
    s.disc(0.05, open ? 0.12 : 0.05, { x: 0.13, y: 0.25, both: true, turn: -0.35, on: true, rise: 0.12, edge: 0.04, of: open ? 'hot' : 'amber' });
    s.box(0.05, 0.20, 0.02, { x: 0.50, on: true, rise: -0.25, edge: 0.03, of: open ? 'hot' : 'dark' });
    for (const y of [-0.12, 0, 0.12]) s.box(0.06, 0.018, 0.01, { x: 0.50, y, on: true, rise: 0.18, edge: 0.02, of: 'brass' });
    s.poly(0.10, 4, { x: -0.36, on: true, rise: 0.12, edge: 0.05, of: 'ruby' });
    if (open) for (const [x, y, a, l] of [[-0.20, 0.10, 2.4, 0.46], [-0.24, -0.16, -2.3, 0.40], [0.30, 0.34, 0.7, 0.24], [0.30, -0.40, -2.6, 0.30]]) s.limb(l, 0.04, 0.004, { x, y, turn: a, on: true, rise: -0.14, edge: 0.03, of: 'hot' });
});
export const TRUEMASK = {
    face: golden('truemask face', false),
    open: golden('truemask face, open', true),
    rays: idol('truemask rays', 1.18, s => { s.limb(0.44, 0.13, 0.004, { x: 0.64, around: 12, z: 0.05, rise: 0.35, edge: 0.09, of: 'gold' }); s.bow(0.68, PI, 0.10, { z: 0.1, rise: 0.35, edge: 0.06, of: 'brass' }); }),
    hand: idol('truemask hand', 0.4, s => { for (const a of [-0.45, 0, 0.45]) s.limb(0.20, 0.06, 0.03, { x: 0.08, y: a * 0.24, turn: a, z: 0.4, rise: 0.25, edge: 0.05, of: 'gold' }); s.disc(0.16, 0.15, { z: 0.4, rise: 0.35, edge: 0.13, of: 'gold' }); s.disc(0.05, 0.05, { on: true, rise: 0.06, edge: 0.04, of: 'ruby' }); }),
};
const whale = big(85, 2.2);
export const LEVIATHAN = {
    head: whale('leviathan head', 1.15, s => {
        s.limb(0.62, 0.17, 0.05, { x: 0.38, y: 0.36, both: true, turn: -0.16, z: 0.3, rise: 0.3, edge: 0.12, of: 'nightmetal' });     // jaws
        for (const x of [0.52, 0.68, 0.84]) s.poly(0.06, 3, { x, y: 0.20, both: true, turn: -PI / 2, z: 0.35, rise: 0.25, edge: 0.03, of: 'chrome' });
        s.disc(0.66, 0.70, { x: -0.18, z: 0.3, rise: 0.5, edge: 0.45, of: 'chrome' });
        s.limb(0.62, 0.42, 0.20, { x: 0.06, z: 0.45, rise: 0.4, edge: 0.2, of: 'chrome', melt: 0.05 });
        for (const [x, r] of [[-0.46, 0.44], [-0.18, 0.52], [0.10, 0.42]]) s.bow(r, 1.1, 0.045, { x, turn: PI, on: true, rise: -0.10, edge: 0.04, of: 'dark' });    // plates
        s.limb(1.0, 0.05, 0.03, { x: 0.52, turn: PI, on: true, rise: 0.12, edge: 0.05, of: 'nightmetal' });
        s.limb(0.20, 0.07, 0.03, { x: 0.22, y: 0.34, both: true, turn: 0.25, on: true, rise: 0.06, edge: 0.04, of: 'cyan' });
    }),
    segment: whale('leviathan segment', 0.72, s => {
        s.limb(0.30, 0.10, 0.004, { x: -0.10, y: 0.44, both: true, turn: 2.2, z: 0.2, rise: 0.3, edge: 0.07, of: 'nightmetal' });
        s.disc(0.42, 0.54, { z: 0.2, rise: 0.5, edge: 0.36, of: 'chrome' });
        s.bow(0.38, 1.2, 0.05, { x: 0.04, turn: PI, on: true, rise: -0.10, edge: 0.04, of: 'dark' });
        s.limb(0.44, 0.04, 0.04, { x: 0.22, turn: PI, on: true, rise: 0.10, edge: 0.04, of: 'nightmetal' });
    }),
    glow: whale('leviathan seam', 0.72, s => { s.bow(0.38, 1.2, 0.07, { x: 0.04, turn: PI, z: 0.7, rise: 0.1, edge: 0.04, of: 'cyan' }); }),
    fin: whale('leviathan fin', 0.75, s => { s.limb(0.80, 0.20, 0.01, { x: -0.30, turn: 0.2, z: 0.1, rise: 0.3, edge: 0.12, form: 'flat', of: 'nightmetal' }); s.limb(0.66, 0.03, 0.01, { x: -0.24, turn: 0.2, on: true, rise: 0.08, edge: 0.03, of: 'chrome' }); }),
    tail: whale('leviathan tail', 0.75, s => { s.limb(0.62, 0.17, 0.01, { x: 0.10, y: 0.05, both: true, turn: 2.5, z: 0.1, rise: 0.3, edge: 0.10, form: 'flat', of: 'nightmetal' }); s.limb(0.44, 0.24, 0.10, { x: 0.30, turn: PI, z: 0.2, rise: 0.4, edge: 0.18, of: 'chrome' }); }),
};
const guard = big(46, 3.8);
export const WARDEN = {
    torso: guard('warden torso', 1.0, s => {
        s.disc(0.44, 0.62, { x: -0.08, z: 0.3, rise: 0.4, edge: 0.34, of: 'frostplate' });
        s.poly(0.35, 6, { x: -0.06, y: 0.62, both: true, turn: 0.4, z: 0.4, rise: 0.4, edge: 0.16, of: 'frostplate' });
        s.bow(0.24, PI, 0.045, { x: -0.06, y: 0.62, both: true, on: true, rise: 0.10, edge: 0.03, of: 'gold' });
        s.disc(0.08, 0.08, { x: -0.06, y: 0.62, both: true, on: true, rise: 0.10, edge: 0.05, of: 'arcane' });
        s.bow(0.33, 1.2, 0.055, { x: 0.02, on: true, rise: 0.10, edge: 0.03, of: 'gold' });
    }),
    head: guard('warden head', 0.72, s => {
        s.limb(0.60, 0.13, 0.03, { x: 0.02, turn: PI, z: 0.75, rise: 0.25, edge: 0.08, of: 'gold' });                               // crest
        s.disc(0.34, 0.31, { z: 0.6, rise: 0.36, edge: 0.2, of: 'frostplate' });
        s.box(0.08, 0.27, 0.05, { x: 0.16, z: 0.65, rise: 0.30, edge: 0.05, of: 'ink' });                                          // visor
        s.limb(0.13, 0.05, 0.02, { x: 0.16, y: 0.06, both: true, turn: 1.45, on: true, rise: 0.06, edge: 0.03, of: 'arcane' });
        s.poly(0.17, 3, { x: 0.30, stretch: 0.9, z: 0.65, rise: 0.30, edge: 0.08, of: 'frostplate' });
        s.limb(0.34, 0.09, 0.004, { x: 0.02, y: 0.28, both: true, turn: 2.3, z: 0.7, rise: 0.25, edge: 0.06, of: 'gold' });              // wings
    }),
    blade: guard('warden blade', 1.05, s => { // the hand of a clock
        s.poly(0.17, 3, { x: 0.86, stretch: 0.62, z: 0.4, rise: 0.3, edge: 0.05, form: 'flat', of: 'chrome' });
        s.limb(0.74, 0.115, 0.085, { x: 0.10, z: 0.4, rise: 0.3, edge: 0.06, form: 'flat', of: 'chrome' });
        s.limb(0.78, 0.028, 0.012, { x: 0.12, on: true, rise: 0.06, edge: 0.02, of: 'arcane' });
        s.box(0.055, 0.22, 0.02, { x: 0.12, z: 0.45, rise: 0.3, edge: 0.04, of: 'gold' });
        s.limb(0.18, 0.06, 0.06, { x: 0.04, turn: PI, z: 0.4, rise: 0.3, edge: 0.04, of: 'gold' });
    }),
    foot: guard('warden foot', 0.4, s => s.disc(0.27, 0.15, { z: 0, rise: 0.3, edge: 0.11, of: 'steel' })),
    hand: guard('warden hand', 0.35, s => s.disc(0.18, 0.16, { z: 0.4, rise: 0.35, edge: 0.13, of: 'steel' })),
};
const titan = big(70, 2.7);
export const TITAN = {
    body: titan('titan body', 1.1, s => {
        s.disc(0.52, 0.72, { x: -0.10, z: 0.25, rise: 0.45, edge: 0.4, of: 'volt' });
        s.poly(0.38, 6, { x: -0.06, y: 0.66, both: true, turn: 0.5, z: 0.4, rise: 0.42, edge: 0.16, of: 'steel' });
        for (const r of [0.14, 0.26]) s.bow(r, PI, 0.035, { x: -0.06, y: 0.66, both: true, on: true, rise: 0.10, edge: 0.03, of: 'copper' });                 // coils
        s.disc(0.07, 0.07, { x: -0.06, y: 0.66, both: true, on: true, rise: 0.14, edge: 0.05, of: 'bolt' });
        for (const [x, y, a, l, w] of [[-0.44, 0.16, -0.42, 0.34, 0.07], [-0.16, -0.10, 1.75, 0.18, 0.05], [-0.18, 0.12, -0.42, 0.40, 0.055]]) s.limb(l, w, a > 1 ? 0.05 : 0.02, { x, y, turn: a, on: true, rise: 0.08, edge: 0.04, of: 'bolt' }); // the sign of his house
    }),
    head: titan('titan head', 0.76, s => {
        for (const [x, y, a, l, of] of [[-0.06, 0.22, 1.7, 0.28, 'copper'], [-0.10, 0.48, 0.7, 0.20, 'copper'], [0.04, 0.60, 0.5, 0.20, 'bolt']]) s.limb(l, 0.10, a < 1 ? 0.03 : 0.08, { x, y, turn: a, both: true, z: 0.65, rise: 0.3, edge: 0.07, of }); // horns, live at the tips
        s.poly(0.30, 6, { z: 0.6, rise: 0.36, edge: 0.14, of: 'steel' });
        s.box(0.10, 0.20, 0.04, { x: 0.20, z: 0.65, rise: 0.3, edge: 0.06, of: 'volt' });
        s.limb(0.16, 0.045, 0.015, { x: 0.17, y: 0.05, both: true, turn: 1.0, on: true, rise: -0.06, edge: 0.03, of: 'bolt' });
    }),
    arm: titan('titan arm', 0.5, s => { s.limb(0.52, 0.17, 0.14, { x: -0.26, z: 0.3, rise: 0.35, edge: 0.15, of: 'volt' }); s.box(0.06, 0.18, 0.03, { x: 0.10, on: true, rise: 0.10, edge: 0.04, of: 'copper' }); }),
    hammer: titan('titan hammer', 0.58, s => { s.box(0.26, 0.40, 0.06, { x: 0.02, z: 0.3, rise: 0.5, edge: 0.12, of: 'steel' }); s.box(0.07, 0.44, 0.03, { x: 0.18, z: 0.35, rise: 0.5, edge: 0.05, of: 'iron' }); s.disc(0.12, 0.12, { x: -0.06, on: true, rise: -0.1, edge: 0.04, of: 'dark' }); s.disc(0.09, 0.09, { x: -0.06, on: true, rise: 0.12, edge: 0.06, of: 'bolt' }); }),
    foot: titan('titan foot', 0.42, s => s.box(0.28, 0.19, 0.06, { z: 0, rise: 0.35, edge: 0.09, of: 'steel' })),
};
// ── GENERATOR GUARDIAN (thunder): the machine under the arena stands up ─────
const plant = big(60, 3.0);
export const DYNAMO = {
    stator: plant('dynamo stator', 1.08, s => {
        s.bow(0.78, PI, 0.20, { z: 0.05, rise: 0.40, edge: 0.10, form: 'flat', of: 'iron' });
        for (let i = 0; i < 6; i++) { const a = (i + 0.5) * PI / 3; for (const d of [-0.13, 0, 0.13]) s.bow(0.78, 0.045, 0.25, { turn: a + d, z: 0.15, rise: 0.42, edge: 0.04, of: 'copper' }); } // windings
        s.disc(0.05, 0.05, { x: 0.92, around: 6, on: true, rise: 0.10, edge: 0.04, of: 'brass' });
    }),
    rotor: plant('dynamo rotor', 0.62, s => {
        s.box(0.20, 0.15, 0.03, { x: 0.36, around: 4, z: 0.3, rise: 0.4, edge: 0.06, form: 'flat', of: 'steel' });
        s.box(0.045, 0.15, 0.02, { x: 0.50, around: 4, on: true, rise: 0.08, edge: 0.03, of: 'bolt' });
        s.disc(0.26, 0.26, { z: 0.35, rise: 0.4, edge: 0.10, of: 'iron' });
    }),
    head: plant('dynamo head', 0.62, s => { // the hatch, and what looks out of it
        s.poly(0.36, 8, { z: 0.7, rise: 0.28, edge: 0.10, form: 'flat', of: 'volt' });
        s.bow(0.26, 1.0, 0.03, { turn: PI, on: true, rise: 0.08, edge: 0.03, of: 'copper' });
        s.limb(0.19, 0.055, 0.02, { x: 0.15, y: 0.06, both: true, turn: 1.05, on: true, rise: 0.08, edge: 0.03, of: 'bolt' });
        for (const y of [-0.10, 0, 0.10]) s.box(0.045, 0.028, 0.01, { x: 0.27, y, on: true, rise: -0.12, edge: 0.02, of: 'dark' });
        for (const y of [0.24]) s.limb(0.26, 0.05, 0.03, { x: -0.12, y, both: true, turn: 2.3, z: 0.7, rise: 0.25, edge: 0.04, of: 'copper' });
    }),
    pylon: plant('dynamo pylon', 0.52, s => { // its arms: insulators with a ball on top
        s.limb(0.42, 0.10, 0.08, { x: -0.32, z: 0.3, rise: 0.3, edge: 0.08, of: 'iron' });
        for (const x of [-0.18, -0.04, 0.10]) s.box(0.035, 0.17, 0.03, { x, z: 0.35, rise: 0.35, edge: 0.04, of: 'marble' });
        s.disc(0.19, 0.19, { x: 0.28, z: 0.4, rise: 0.45, edge: 0.17, of: 'chrome' });
    }),
    foot: plant('dynamo foot', 0.42, s => { s.box(0.26, 0.15, 0.04, { z: 0, rise: 0.35, edge: 0.07, of: 'steel' }); s.box(0.05, 0.15, 0.02, { x: 0.14, on: true, rise: 0.08, edge: 0.03, of: 'brass' }); }),
};
const ghost = big(54, 3.3);
export const REVENANT = {
    robe: ghost('revenant robe', 1.2, s => {
        for (const [y, l] of [[-0.46, 0.52], [-0.16, 0.72], [0.16, 0.64], [0.46, 0.54]]) s.limb(l, 0.22, 0.01, { x: -0.30, y, turn: PI - y * 0.4, z: 0, rise: 0.25, edge: 0.15, of: 'starcloth', melt: 0.04 });
        s.disc(0.52, 0.66, { x: -0.06, z: 0.05, rise: 0.45, edge: 0.42, of: 'starcloth', melt: 0.06 });
        s.limb(1.0, 0.13, 0.10, { x: 0.34, y: -0.42, turn: 2.2, on: true, rise: 0.10, edge: 0.07, of: 'monk' });                       // sash of the monks
    }),
    beads: ghost('revenant beads', 0.66, s => { s.disc(0.09, 0.09, { x: 0.46, around: 13, z: 0.6, rise: 0.3, edge: 0.08, of: 'wood' }); s.poly(0.11, 6, { x: 0.52, z: 0.65, rise: 0.3, edge: 0.05, of: 'gold' }); }),
    head: ghost('revenant head', 0.66, s => { // a mask of the temple, half of it gone
        s.disc(0.34, 0.32, { x: -0.08, z: 0.5, rise: 0.35, edge: 0.26, of: 'starcloth' });
        s.disc(0.30, 0.28, { x: 0.06, z: 0.6, rise: 0.34, edge: 0.18, of: 'mask' });
        s.limb(0.20, 0.07, 0.04, { x: 0.20, z: 0.7, rise: 0.25, edge: 0.05, of: 'mask' });
        for (const [x, y, a, l] of [[0.02, 0.08, 1.9, 0.26], [0.10, -0.20, -1.2, 0.18]]) s.limb(l, 0.05, 0.004, { x, y, turn: a, on: true, rise: -0.2, edge: 0.03, of: 'dark' });
        s.disc(0.075, 0.055, { x: 0.14, y: 0.12, both: true, turn: 0.4, on: true, rise: -0.15, edge: 0.03, of: 'dark' });
        s.disc(0.045, 0.04, { x: 0.15, y: 0.12, both: true, on: true, rise: 0.10, edge: 0.03, of: 'spirit' });
        s.disc(0.05, 0.05, { x: -0.06, on: true, rise: 0.06, edge: 0.04, of: 'spirit' });
        s.limb(0.32, 0.09, 0.004, { x: -0.10, y: 0.24, both: true, turn: 2.2, z: 0.6, rise: 0.3, edge: 0.07, of: 'horn' });
    }),
    hand: ghost('revenant hand', 0.52, s => { s.limb(0.32, 0.14, 0.09, { x: -0.36, z: 0.3, rise: 0.3, edge: 0.12, of: 'starcloth' }); for (const a of [-0.5, -0.1, 0.35]) s.limb(0.26, 0.045, 0.004, { x: 0.06, y: a * 0.18, turn: a, z: 0.35, rise: 0.25, edge: 0.04, of: 'spirit' }); s.disc(0.11, 0.11, { z: 0.35, rise: 0.3, edge: 0.09, of: 'spirit' }); }),
    orb: ghost('revenant orb', 0.36, s => { s.disc(0.24, 0.24, { z: 0.5, rise: 0.4, edge: 0.20, of: 'spirit' }); s.disc(0.08, 0.06, { x: 0.06, y: 0.09, both: true, on: true, rise: -0.15, edge: 0.04, of: 'ink' }); s.disc(0.05, 0.09, { x: 0.15, on: true, rise: -0.15, edge: 0.03, of: 'ink' }); }),
};
