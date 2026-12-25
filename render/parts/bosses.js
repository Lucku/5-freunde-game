// bosses.js — the bosses of the base game, besides the siege machine (tank.js).
// Each has its own outline and shows its second and third phase on the body.
// How they move: render/poses/bosses.js.

import { part } from './part.js';
import { GOBLIN_LORD, MASK_LORD } from './friends.js';

const { PI, cos, sin } = Math;
const BIG = { radius: 60, detail: 3.2 };

/** The parts of a hero, sculpted finer, because a boss is larger. */
export const grown = (set, radius, detail) => Object.fromEntries(Object.entries(set).map(([key, p]) => [key, { ...p, name: `${p.name}, boss`, radius, detail }]));

// ── SPEEDSTER: a horseman without a horse. Four blades to run on, two to cut ──
function plates(s, broken) {
    s.disc(0.62, 0.34, { x: -0.42, z: 0.2, rise: 0.5, edge: 0.32, of: 'iron' });
    s.limb(0.40, 0.18, 0.01, { x: -0.90, turn: PI, z: 0.25, rise: 0.3, edge: 0.14, of: 'iron' });
    for (const [x, r] of [[-0.86, 0.24], [-0.60, 0.30], [-0.32, 0.33], [-0.04, 0.33]]) {
        if (broken && x === -0.60) { s.disc(0.16, 0.22, { x, on: true, rise: -0.2, edge: 0.08, of: 'dark' }); s.disc(0.10, 0.15, { x, on: true, rise: 0.06, edge: 0.09, of: 'amber' }); continue; }
        s.bow(r, 1.25, 0.14, { x, turn: PI, on: true, rise: 0.14, edge: 0.07, of: 'bronze' });
        s.poly(0.10, 3, { x: x - r * 0.75, turn: PI, on: true, rise: 0.25, edge: 0.08, of: 'steel' });
    }
}
export const BLADES = {
    body: part('blades body', { ...BIG, half: 1.42 }, s => plates(s, false)),
    broken: part('blades body, broken', { ...BIG, half: 1.42, seed: 1 }, s => plates(s, true)),
    chest: part('blades chest', { ...BIG, half: 0.85 }, s => {
        s.disc(0.36, 0.50, { z: 0.4, rise: 0.4, edge: 0.3, of: 'bronze' });
        s.poly(0.25, 5, { x: -0.04, y: 0.48, both: true, turn: 0.4, z: 0.5, rise: 0.35, edge: 0.14, of: 'steel' });
        s.limb(0.52, 0.05, 0.03, { x: 0.28, turn: PI, on: true, rise: 0.12, edge: 0.05, of: 'iron' });
        for (const y of [0.16, 0.30]) s.limb(0.30, 0.03, 0.02, { x: 0.14, y, both: true, turn: 2.6, on: true, rise: -0.1, edge: 0.03, of: 'dark' });
    }),
    head: part('blades head', { ...BIG, half: 0.72 }, s => {
        s.limb(0.62, 0.10, 0.004, { x: -0.02, y: 0.10, both: true, turn: PI - 0.25, z: 0.6, rise: 0.3, edge: 0.08, of: 'steel' }); // crest, laid back
        s.limb(0.42, 0.25, 0.05, { x: 0.02, z: 0.6, rise: 0.38, edge: 0.2, of: 'bronze' });
        s.limb(0.44, 0.04, 0.01, { x: 0.02, on: true, rise: 0.10, edge: 0.04, of: 'iron' });
        s.limb(0.20, 0.045, 0.015, { x: 0.14, y: 0.12, both: true, turn: 0.35, on: true, rise: -0.08, edge: 0.03, of: 'amber' });
    }),
    leg: part('blades leg', { ...BIG, half: 0.82 }, s => {
        s.limb(0.42, 0.12, 0.09, { x: -0.62, z: 0.15, rise: 0.3, edge: 0.1, of: 'iron' });
        s.disc(0.11, 0.11, { x: -0.18, z: 0.25, rise: 0.3, edge: 0.08, of: 'bronze' });
        s.limb(0.84, 0.10, 0.004, { x: -0.10, z: 0.05, rise: 0.25, edge: 0.08, form: 'flat', of: 'steel' });
        s.limb(0.70, 0.02, 0.004, { x: -0.06, on: true, rise: 0.06, edge: 0.02, of: 'mirror' });
    }),
    scythe: part('blades scythe', { ...BIG, half: 1.0 }, s => {
        s.limb(0.56, 0.11, 0.08, { x: -0.72, z: 0.4, rise: 0.3, edge: 0.1, of: 'iron' });
        s.bow(0.66, 1.05, 0.17, { x: 0.20, y: -0.56, turn: PI / 2, z: 0.45, rise: 0.35, edge: 0.12, form: 'flat', of: 'steel' });
        s.bow(0.72, 0.92, 0.03, { x: 0.20, y: -0.56, turn: PI / 2, on: true, rise: 0.10, edge: 0.03, of: 'mirror' });
        s.disc(0.13, 0.13, { x: -0.14, y: 0.06, z: 0.5, rise: 0.35, edge: 0.08, of: 'bronze' });
    }),
};

// ── SUMMONER: whoever sits on this throne has long forgotten to stand up ─────
function dais(s, broken) {
    s.poly(1.02, 8, { turn: PI / 8, z: 0, rise: 0.25, edge: 0.08, form: 'flat', of: 'slate' });
    s.poly(0.86, 8, { turn: PI / 8, on: true, rise: 0.12, edge: 0.06, form: 'flat', of: 'monolith' });
    s.bow(0.70, PI, 0.035, { on: true, rise: -0.05, edge: 0.03, of: 'arcane' });
    s.limb(0.16, 0.022, 0.022, { x: 0.52, around: 12, on: true, rise: -0.04, edge: 0.02, of: 'arcane' });
    s.box(0.11, 0.11, 0.03, { x: 0.93, around: 8, z: 0.1, rise: 0.4, edge: 0.05, of: 'slate' });
    s.disc(0.045, 0.045, { x: 0.93, around: 8, on: true, rise: 0.1, edge: 0.04, of: 'amber' });                                // candles
    if (broken) for (const [x, y, a, l] of [[0.20, 0.30, 0.7, 0.62], [-0.10, -0.40, -1.2, 0.56], [0.36, -0.20, -0.4, 0.55], [-0.36, 0.36, 2.2, 0.50]]) s.limb(l, 0.05, 0.004, { x, y, turn: a, on: true, rise: -0.12, edge: 0.04, of: 'rift' });
}
export const THRONE = {
    dais: part('throne dais', { ...BIG, half: 1.12 }, s => dais(s, false)),
    broken: part('throne dais, broken', { ...BIG, half: 1.12, seed: 1 }, s => dais(s, true)),
    seat: part('throne seat', { ...BIG, half: 1.15 }, s => {
        for (const [y, l] of [[0, 0.50], [0.26, 0.42], [0.50, 0.32]]) s.limb(l, 0.13, 0.004, { x: -0.58, y, both: y > 0, turn: PI - y * 0.5, z: 0.45, rise: 0.4, edge: 0.10, of: 'horn' });
        s.box(0.15, 0.62, 0.06, { x: -0.52, z: 0.45, rise: 0.45, edge: 0.1, of: 'monolith' });
        s.box(0.44, 0.10, 0.05, { x: -0.12, y: 0.58, both: true, z: 0.35, rise: 0.4, edge: 0.07, of: 'monolith' });
        s.disc(0.12, 0.12, { x: 0.30, y: 0.58, both: true, z: 0.4, rise: 0.4, edge: 0.10, of: 'bone' });                          // skulls under its hands
        s.disc(0.03, 0.03, { x: 0.36, y: 0.63, both: true, on: true, rise: -0.1, edge: 0.02, of: 'dark' });
        s.disc(0.03, 0.03, { x: 0.36, y: 0.53, both: true, on: true, rise: -0.1, edge: 0.02, of: 'dark' });
        s.poly(0.10, 4, { x: -0.52, on: true, rise: 0.12, edge: 0.05, of: 'arcane' });
    }),
    figure: part('throne figure', { ...BIG, half: 0.92 }, s => {
        s.limb(0.62, 0.34, 0.42, { x: -0.16, z: 0.3, rise: 0.35, edge: 0.3, of: 'robe' });
        for (const y of [-0.24, -0.08, 0.08, 0.24]) s.limb(0.44, 0.03, 0.05, { x: 0.22, y: y * 0.7, turn: y * 0.8, on: true, rise: -0.10, edge: 0.06 });
        s.disc(0.32, 0.54, { x: -0.18, z: 0.45, rise: 0.4, edge: 0.3, of: 'robe' });
        s.bow(0.42, 1.2, 0.09, { x: -0.30, on: true, rise: 0.10, edge: 0.05, of: 'gold' });
        s.poly(0.09, 4, { x: 0.12, on: true, rise: 0.10, edge: 0.05, of: 'arcane' });
    }),
    head: part('throne head', { ...BIG, half: 0.72 }, s => {
        for (const [y, a, l] of [[0.22, 1.9, 0.38], [0.14, 2.5, 0.44]]) s.limb(l, 0.08, 0.004, { x: -0.04, y, both: true, turn: a, z: 0.65, rise: 0.3, edge: 0.07, of: 'horn' });
        s.disc(0.33, 0.32, { x: -0.02, z: 0.65, rise: 0.33, edge: 0.26, of: 'robe' });
        s.disc(0.20, 0.22, { x: 0.12, on: true, rise: -0.3, edge: 0.08, of: 'dark' });
        s.limb(0.10, 0.045, 0.015, { x: 0.12, y: 0.06, both: true, turn: 0.7, on: true, rise: 0.12, edge: 0.03, of: 'arcane' });
        s.bow(0.28, 1.6, 0.05, { x: 0, on: true, rise: 0.08, edge: 0.04, of: 'gold' });
    }),
    hand: part('throne hand', { ...BIG, half: 0.62 }, s => {
        s.limb(0.42, 0.17, 0.12, { x: -0.42, z: 0.5, rise: 0.3, edge: 0.15, of: 'robe' });
        for (const a of [-0.55, -0.15, 0.25, 0.65]) s.limb(0.24, 0.042, 0.01, { x: 0.12, y: a * 0.16, turn: a, z: 0.5, rise: 0.3, edge: 0.04, of: 'bone' });
        s.disc(0.12, 0.12, { x: 0.05, z: 0.55, rise: 0.3, edge: 0.1, of: 'bone' });
    }),
    seal: part('throne seal', { ...BIG, half: 0.36 }, s => {
        s.poly(0.28, 6, { z: 0.6, rise: 0.3, edge: 0.05, form: 'flat', of: 'gold' });
        s.poly(0.22, 6, { on: true, rise: -0.1, edge: 0.04, of: 'ink' });
        s.bow(0.12, 2.4, 0.03, { on: true, rise: 0.08, edge: 0.03, of: 'arcane' });
        s.limb(0.18, 0.025, 0.025, { x: -0.09, on: true, rise: 0.08, edge: 0.03, of: 'arcane' });
    }),
};

// ── NOVA: a star somebody has put in irons ──────────────────────────────────
export const STAR = {
    rays: part('star rays', { ...BIG, half: 1.3 }, s => {
        s.limb(0.62, 0.19, 0.004, { x: 0.56, around: 8, z: 0.1, rise: 0.35, edge: 0.14, of: 'amethyst' });
        s.limb(0.48, 0.055, 0.004, { x: 0.58, around: 8, on: true, rise: 0.08, edge: 0.05, of: 'rift' });
    }),
    small: part('star small rays', { ...BIG, half: 1.02 }, s => s.limb(0.44, 0.13, 0.004, { x: 0.52, around: 11, z: 0.05, rise: 0.3, edge: 0.1, of: 'nebula' })),
    core: part('star core', { ...BIG, half: 0.68 }, s => {
        s.disc(0.58, 0.58, { z: 0.3, rise: 0.6, edge: 0.5, of: 'amethyst' });
        s.bow(0.30, 0.62, 0.10, { x: 0.20, around: 6, turn: 1.9, on: true, rise: 0.09, edge: 0.08, of: 'rift' });              // its fire turns inwards
        s.disc(0.19, 0.19, { on: true, rise: 0.10, edge: 0.14, of: 'magenta' });
        s.disc(0.10, 0.10, { on: true, rise: 0.08, edge: 0.08, of: 'gleam' });
    }),
    /** One of three plates of its cage; the shots leave through them. */
    plate: part('star plate', { ...BIG, half: 1.0 }, s => {
        s.bow(0.66, 0.78, 0.22, { z: 0.5, rise: 0.35, edge: 0.10, form: 'flat', of: 'nightplate' });
        s.bow(0.75, 0.66, 0.04, { on: true, rise: 0.10, edge: 0.03, of: 'gold' });
        s.bow(0.56, 0.62, 0.03, { on: true, rise: 0.08, edge: 0.03, of: 'gold' });
        s.box(0.17, 0.12, 0.03, { x: 0.76, z: 0.55, rise: 0.4, edge: 0.05, of: 'gold' });
        s.disc(0.06, 0.07, { x: 0.86, on: true, rise: -0.25, edge: 0.03, of: 'dark' });
        for (const a of [-0.5, 0.5]) s.disc(0.05, 0.05, { x: 0.66 * cos(a), y: 0.66 * sin(a), on: true, rise: 0.10, edge: 0.04, of: 'rift' });
    }),
};

// ── RHINO: plates over plates, and in front two horns ───────────────────────
function mail(s, broken) {
    s.disc(0.84, 0.66, { x: -0.16, z: 0.2, rise: 0.45, edge: 0.5, of: 'hide' });
    s.limb(0.32, 0.08, 0.02, { x: -0.96, turn: PI, z: 0.2, rise: 0.25, edge: 0.07, of: 'hide' });                               // tail
    for (const [x, r, w] of [[-0.62, 0.40, 1.35], [-0.36, 0.52, 1.30], [-0.08, 0.60, 1.15], [0.20, 0.62, 1.0]]) {
        if (broken && (x === -0.36 || x === 0.20)) { for (const y of [0.24, -0.30]) s.limb(0.40, 0.055, 0.01, { x: x - r * 0.6, y, turn: y * 3, on: true, rise: -0.14, edge: 0.05, of: 'ember' }); continue; }
        s.bow(r, w, 0.20, { x, turn: PI, z: 0.42, rise: 0.40, edge: 0.10, form: 'flat', of: 'iron' });
        s.bow(r + 0.07, w * 0.92, 0.035, { x, turn: PI, on: true, rise: 0.09, edge: 0.03, of: 'steel' });
    }
    for (const x of [-0.92, -0.64, -0.36]) s.limb(0.24, 0.10, 0.004, { x, turn: PI, z: 0.75, rise: 0.25, edge: 0.08, of: 'bone' });
    if (!broken) for (const [x, y] of [[-0.42, 0.50], [-0.20, 0.56], [-0.66, 0.34]]) s.disc(0.04, 0.04, { x, y, both: true, on: true, rise: 0.08, edge: 0.03, of: 'brass' });
}
export const BEAST = {
    body: part('beast body', { ...BIG, half: 1.34 }, s => mail(s, false)),
    broken: part('beast body, broken', { ...BIG, half: 1.34, seed: 1 }, s => mail(s, true)),
    head: part('beast head', { ...BIG, half: 1.02 }, s => {
        s.limb(0.13, 0.10, 0.02, { x: -0.18, y: 0.34, both: true, turn: 1.9, z: 0.5, rise: 0.25, edge: 0.07, of: 'hide' });       // ears
        s.limb(0.50, 0.36, 0.22, { x: -0.18, z: 0.35, rise: 0.4, edge: 0.24, of: 'hide' });
        s.poly(0.33, 5, { x: -0.16, z: 0.6, rise: 0.3, edge: 0.10, form: 'flat', of: 'iron' });
        s.box(0.22, 0.13, 0.05, { x: 0.18, z: 0.6, rise: 0.25, edge: 0.07, of: 'iron' });
        s.limb(0.58, 0.14, 0.004, { x: 0.32, z: 0.6, rise: 0.35, edge: 0.11, of: 'bone' });                                        // the horn
        s.limb(0.24, 0.09, 0.004, { x: 0.06, z: 0.8, rise: 0.2, edge: 0.07, of: 'bone' });
        s.disc(0.05, 0.045, { x: 0.10, y: 0.23, both: true, on: true, rise: 0.08, edge: 0.03, of: 'ember' });
        s.disc(0.04, 0.03, { x: 0.38, y: 0.14, both: true, on: true, rise: -0.12, edge: 0.02, of: 'dark' });                       // nostrils
    }),
    foot: part('beast foot', { ...BIG, half: 0.42 }, s => { s.disc(0.26, 0.22, { x: -0.04, z: 0, rise: 0.35, edge: 0.18, of: 'hide' }); for (const y of [-0.12, 0, 0.12]) s.disc(0.07, 0.055, { x: 0.18, y, z: 0, rise: 0.3, edge: 0.05, of: 'bone' }); }),
};

// ── HYDRA: three heads that never agree ─────────────────────────────────────
export const SERPENT = {
    body: part('serpent body', { ...BIG, half: 1.05 }, s => {
        s.disc(0.62, 0.60, { x: -0.24, z: 0.15, rise: 0.5, edge: 0.45, of: 'scales' });
        s.disc(0.40, 0.44, { x: 0.12, z: 0.25, rise: 0.45, edge: 0.32, of: 'scales', melt: 0.06 });
        s.bow(0.46, 1.5, 0.07, { x: -0.14, on: true, rise: 0.06, edge: 0.05, of: 'belly' });
        for (const [x, r] of [[-0.74, 0.12], [-0.52, 0.15], [-0.28, 0.17], [-0.04, 0.15]]) s.poly(r, 3, { x, turn: PI, stretch: 0.7, on: true, rise: 0.28, edge: r * 0.7, of: 'horn' });
        for (const [x, y] of [[-0.44, 0.34], [-0.14, 0.40], [-0.60, 0.16]]) s.disc(0.09, 0.07, { x, y, both: true, on: true, rise: 0.07, edge: 0.06, of: 'toad' });
    }),
    neck: part('serpent neck', { ...BIG, half: 0.36 }, s => { s.limb(0.30, 0.17, 0.155, { x: -0.15, z: 0.4, rise: 0.4, edge: 0.15, of: 'scales' }); s.poly(0.09, 3, { x: 0.0, turn: PI, on: true, rise: 0.2, edge: 0.06, of: 'horn' }); s.limb(0.26, 0.03, 0.03, { x: -0.13, y: 0.12, both: true, on: true, rise: 0.04, edge: 0.03, of: 'belly' }); }),
    head: part('serpent head', { ...BIG, half: 0.66 }, s => {
        for (const [y, a, l] of [[0.18, 2.75, 0.34], [0.20, 2.2, 0.24]]) s.limb(l, 0.07, 0.004, { x: -0.10, y, both: true, turn: a, z: 0.6, rise: 0.25, edge: 0.06, of: 'horn' });
        s.limb(0.34, 0.12, 0.09, { x: 0.12, y: 0.03, both: true, turn: 0.10, z: 0.45, rise: 0.25, edge: 0.08, of: 'belly' });      // lower jaw
        s.disc(0.26, 0.25, { x: -0.06, z: 0.55, rise: 0.38, edge: 0.22, of: 'scales' });
        s.limb(0.36, 0.18, 0.11, { x: 0.06, z: 0.6, rise: 0.33, edge: 0.14, of: 'scales', melt: 0.03 });
        for (const y of [0.07, 0.13]) s.limb(0.12, 0.03, 0.002, { x: 0.42, y, both: true, turn: 0.1, z: 0.6, rise: 0.2, edge: 0.03, of: 'bone' });
        s.limb(0.11, 0.045, 0.02, { x: 0.06, y: 0.15, both: true, turn: 0.35, on: true, rise: 0.08, edge: 0.03, of: 'amber' });
        s.disc(0.025, 0.02, { x: 0.40, y: 0.05, both: true, on: true, rise: -0.1, edge: 0.02, of: 'dark' });
    }),
    tail: part('serpent tail', { ...BIG, half: 0.66 }, s => { s.limb(0.92, 0.20, 0.03, { x: 0.44, turn: PI, z: 0.1, rise: 0.35, edge: 0.16, of: 'scales' }); for (const [x, r] of [[0.28, 0.10], [0.04, 0.09], [-0.18, 0.07]]) s.poly(r, 3, { x, turn: PI, stretch: 0.7, on: true, rise: 0.2, edge: r * 0.7, of: 'horn' }); }),
    /** Second phase: a crest of poison opens behind each head. */
    frill: part('serpent frill', { ...BIG, half: 0.55 }, s => { for (const a of [1.5, 2.0, 2.5, PI]) s.limb(0.36, 0.12, 0.01, { x: -0.04, turn: a, both: a < 3, z: 0.4, rise: 0.25, edge: 0.08, of: 'toad' }); for (const a of [1.5, 2.0, 2.5, PI]) s.limb(0.32, 0.03, 0.006, { x: -0.04, turn: a, both: a < 3, on: true, rise: 0.06, edge: 0.02, of: 'slime' }); }),
};

// ── MAKUTA: the master of masks, in the shape the friends know him by ───────
export const MASTER = {
    ...grown(MASK_LORD, 85, 2.3),
    horn: part('makuta horn', { radius: 85, detail: 2.4, half: 0.52 }, s => {
        s.limb(0.40, 0.11, 0.07, { x: -0.40, z: 0.6, rise: 0.35, edge: 0.09, of: 'horn' });
        s.limb(0.44, 0.075, 0.004, { x: -0.02, turn: 0.45, z: 0.6, rise: 0.35, edge: 0.07, of: 'horn' });
        for (const x of [-0.30, -0.18, -0.06]) s.box(0.02, 0.10, 0.01, { x, on: true, rise: -0.06, edge: 0.02, of: 'copper' });
    }),
    orb: part('makuta orb', { radius: 85, detail: 3, half: 0.24 }, s => { s.disc(0.17, 0.17, { z: 0.5, rise: 0.45, edge: 0.15, of: 'voidplate' }); s.bow(0.12, 1.3, 0.03, { on: true, rise: 0.08, edge: 0.02, of: 'rift' }); }),
    /** What breaks out of him from the second phase on. */
    rifts: part('makuta rifts', { radius: 85, detail: 2.4, half: 0.95 }, s => {
        for (const [x, y, a, l] of [[0.12, 0.34, 1.0, 0.36], [0.06, 0.62, 2.3, 0.30], [-0.22, 0.20, 2.2, 0.42], [-0.12, -0.40, -0.9, 0.38], [-0.30, -0.18, -2.3, 0.36], [0.10, -0.66, -2.0, 0.28]]) {
            s.limb(l, 0.045, 0.004, { x, y, turn: a, z: 0.7, rise: 0.12, edge: 0.03, of: 'rift' });
            s.limb(l * 0.5, 0.03, 0.004, { x: x + cos(a) * l * 0.5, y: y + sin(a) * l * 0.5, turn: a + 0.9, z: 0.7, rise: 0.12, edge: 0.03, of: 'rift' });
        }
    }),
    wing: part('makuta wing', { radius: 85, detail: 2.2, half: 1.15 }, s => { // of shadow, in the third
        for (const [a, l] of [[1.35, 0.98], [1.75, 1.05], [2.15, 0.98], [2.55, 0.80]]) s.limb(l, 0.15, 0.004, { x: 0.05, y: -0.10, turn: a, z: 0.1, rise: 0.25, edge: 0.11, of: 'nightcloth' });
        for (const [a, l] of [[1.35, 0.94], [1.75, 1.0], [2.15, 0.94]]) s.limb(l, 0.028, 0.004, { x: 0.05, y: -0.10, turn: a, on: true, rise: 0.08, edge: 0.03, of: 'rift' });
    }),
};

// ── GREEN GOBLIN: the same who plays in Evil Mode ───────────────────────────
export const PRANKSTER = {
    ...grown(GOBLIN_LORD, 52, 3.8),
    blade: part('goblin wing blade', { radius: 52, detail: 3.6, half: 0.62 }, s => { s.limb(0.92, 0.10, 0.004, { x: -0.40, z: 0.1, rise: 0.25, edge: 0.07, form: 'flat', of: 'steel' }); s.limb(0.80, 0.025, 0.004, { x: -0.36, on: true, rise: 0.08, edge: 0.03, of: 'mirror' }); }),
};
