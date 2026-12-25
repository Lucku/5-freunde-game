// enemies.js — the parts of the enemies. x points where they look, the body's
// radius is 1, heights run from 0 to 1. How they move: render/rigs.js.

import { part } from './part.js';

const EYES = { both: true, on: true };

// ── BASIC: a stone imp with a cracked mask ──────────────────────────────────
const BASIC = { radius: 20 };
export const IMP = {
    body: part('imp body', { ...BASIC, half: 1.35 }, s => {
        s.limb(0.55, 0.16, 0.03, { x: -0.6, turn: Math.PI - 0.25, z: 0.05, rise: 0.16, edge: 0.14, of: 'stone', melt: 0.08 });
        s.disc(0.62, 0.66, { x: -0.18, z: 0.12, rise: 0.36, edge: 0.55, of: 'stone', melt: 0.08 });
        s.disc(0.30, 0.27, { x: -0.10, y: 0.56, both: true, z: 0.22, rise: 0.3, edge: 0.26, of: 'stone', melt: 0.10 });
        for (const [x, r] of [[-0.62, 0.10], [-0.42, 0.13], [-0.18, 0.15]]) s.poly(r, 3, { x, turn: Math.PI, stretch: 0.8, on: true, rise: 0.16, edge: r * 0.6, form: 'flat', of: 'horn' });
    }),
    head: part('imp head', { ...BASIC, half: 1.1 }, s => {
        s.limb(0.46, 0.13, 0.02, { x: 0.02, y: 0.34, both: true, turn: 2.35, z: 0.42, rise: 0.3, edge: 0.11, of: 'horn' });
        s.disc(0.50, 0.50, { x: 0.02, z: 0.35, rise: 0.4, edge: 0.45, of: 'stone' });
        s.disc(0.44, 0.47, { x: 0.16, z: 0.52, rise: 0.36, edge: 0.3, of: 'bone' });
        s.limb(0.34, 0.09, 0.07, { x: 0.22, y: 0.03, both: true, turn: 1.1, on: true, rise: 0.10, edge: 0.08, of: 'bone' });  // brow
        s.disc(0.105, 0.15, { x: 0.36, y: 0.19, turn: 0.55, ...EYES, rise: -0.16, edge: 0.05, of: 'dark' });
        s.disc(0.06, 0.10, { x: 0.375, y: 0.185, turn: 0.55, ...EYES, rise: 0.05, edge: 0.05, of: 'ember' });
        s.box(0.035, 0.16, 0.02, { x: 0.52, on: true, rise: -0.12, edge: 0.03, of: 'dark' });
        for (const y of [0.05, 0.12]) s.poly(0.04, 3, { x: 0.53, y, ...EYES, turn: Math.PI, rise: 0.12, edge: 0.03, of: 'bone' });
        s.limb(0.22, 0.022, 0.012, { x: 0.12, y: 0.22, turn: -0.9, on: true, rise: -0.12, edge: 0.02, of: 'dark' });          // the crack
        s.limb(0.20, 0.016, 0.008, { x: 0.25, y: 0.05, turn: -2.4, on: true, rise: -0.12, edge: 0.02, of: 'dark' });
    }),
    hand: part('imp hand', { ...BASIC, half: 0.5 }, s => {
        for (const a of [-0.5, 0, 0.5]) s.limb(0.24, 0.07, 0.015, { x: 0.06, y: a * 0.18, turn: a, z: 0.1, rise: 0.2, edge: 0.06, of: 'horn' });
        s.disc(0.19, 0.17, { z: 0.2, rise: 0.35, edge: 0.17, of: 'stone' });
    }),
    foot: part('imp foot', { ...BASIC, half: 0.45 }, s => s.disc(0.26, 0.17, { z: 0, rise: 0.25, edge: 0.15, of: 'stone' })),
};

// ── SHOOTER: a hovering eye with a barrel for an iris ───────────────────────
const SHOOTER = { radius: 18 };
export const EYE = {
    ball: part('eye ball', { ...SHOOTER, half: 1.3 }, s => {
        s.disc(0.86, 0.86, { z: 0.05, rise: 0.75, edge: 0.86, of: 'white' });
        s.disc(0.52, 0.90, { x: -0.62, z: 0.1, rise: 0.72, edge: 0.5, of: 'flesh', melt: 0.1 });       // lid at the back
        s.box(0.09, 0.93, 0.08, { x: -0.16, z: 0.15, rise: 0.78, edge: 0.08, of: 'brass' });         // the harness
        for (const y of [0.3, 0.62]) s.disc(0.055, 0.055, { x: -0.16, y, both: true, on: true, rise: 0.07, edge: 0.05, of: 'steel' });
        s.poly(0.34, 6, { x: -0.55, on: true, rise: 0.12, edge: 0.06, form: 'flat', of: 'brass' });
        s.disc(0.13, 0.13, { x: -0.55, on: true, rise: 0.05, edge: 0.08, of: 'amber' });
        s.disc(0.44, 0.44, { x: 0.42, on: true, rise: -0.05, edge: 0.1, of: 'flesh' });              // sore around the barrel
    }),
    barrel: part('eye barrel', { ...SHOOTER, half: 0.95 }, s => {
        s.limb(0.50, 0.38, 0.30, { x: -0.18, z: 0.3, rise: 0.5, edge: 0.32, of: 'iron' });
        s.box(0.075, 0.42, 0.06, { x: -0.10, z: 0.35, rise: 0.55, edge: 0.07, of: 'brass' });
        s.box(0.095, 0.37, 0.07, { x: 0.46, z: 0.35, rise: 0.55, edge: 0.08, of: 'brass' });
        s.box(0.05, 0.23, 0.04, { x: 0.54, on: true, rise: -0.4, edge: 0.05, of: 'dark' });
        s.limb(0.28, 0.035, 0.035, { x: 0.04, on: true, rise: -0.15, edge: 0.03, of: 'amber' });
    }),
    lens: part('eye lens', { ...SHOOTER, half: 0.4 }, s => { s.disc(0.13, 0.25, { z: 0.6, rise: 0.3, edge: 0.13, of: 'amber' }); s.disc(0.05, 0.13, { x: 0.02, on: true, rise: 0.1, edge: 0.05, of: 'hot' }); }),
    fin: part('eye fin', { ...SHOOTER, half: 0.85 }, s => {
        s.limb(0.62, 0.17, 0.03, { turn: 0.35, z: 0.1, rise: 0.2, edge: 0.12, of: 'flesh' });
        s.limb(0.48, 0.13, 0.02, { turn: -0.25, z: 0.08, rise: 0.2, edge: 0.1, of: 'flesh' });
        s.limb(0.5, 0.05, 0.02, { turn: 0.35, on: true, rise: 0.1, edge: 0.04, of: 'horn' });
    }),
};

// ── BRUTE: a golem of boulders ──────────────────────────────────────────────
const BRUTE = { radius: 30 };
export const GOLEM = {
    body: part('golem body', { ...BRUTE, half: 1.35 }, s => {
        s.disc(0.62, 0.80, { x: -0.10, z: 0.1, rise: 0.5, edge: 0.55, of: 'boulder', melt: 0.05 });
        s.poly(0.50, 5, { x: -0.38, turn: 0.5, z: 0.3, rise: 0.34, edge: 0.28, of: 'boulder', melt: 0.04 });
        s.poly(0.46, 6, { x: -0.02, y: 0.66, turn: 0.3, both: true, z: 0.25, rise: 0.45, edge: 0.3, of: 'boulder', melt: 0.04 });
        s.poly(0.25, 5, { x: -0.30, y: 0.80, turn: 0.9, both: true, z: 0.2, rise: 0.4, edge: 0.2, of: 'stone', melt: 0.03 });
        s.poly(0.17, 5, { x: 0.06, y: 0.78, both: true, on: true, rise: 0.12, edge: 0.1, of: 'stone' });
        // The rune that keeps it together.
        s.bow(0.20, 2.3, 0.045, { x: -0.30, on: true, rise: -0.1, edge: 0.03, of: 'amber' });
        s.limb(0.26, 0.035, 0.035, { x: -0.44, on: true, rise: -0.1, edge: 0.03, of: 'amber' });
        s.limb(0.18, 0.03, 0.02, { x: -0.05, y: 0.50, turn: 0.7, both: true, on: true, rise: -0.1, edge: 0.03, of: 'amber' });
    }),
    head: part('golem head', { ...BRUTE, half: 0.6 }, s => {
        s.poly(0.33, 6, { z: 0.45, rise: 0.4, edge: 0.24, of: 'boulder' });
        s.box(0.10, 0.27, 0.06, { x: 0.10, z: 0.6, rise: 0.35, edge: 0.1, of: 'stone' });           // brow
        s.box(0.05, 0.06, 0.02, { x: 0.235, y: 0.12, both: true, z: 0.55, rise: 0.25, edge: 0.03, of: 'amber' });
        s.box(0.10, 0.20, 0.05, { x: 0.27, z: 0.3, rise: 0.22, edge: 0.07, of: 'stone' });          // jaw
    }),
    arm: part('golem arm', { ...BRUTE, half: 0.62 }, s => { s.limb(0.6, 0.2, 0.16, { x: -0.3, z: 0.2, rise: 0.32, edge: 0.18, of: 'boulder' }); s.poly(0.17, 5, { x: 0.05, on: true, rise: 0.1, edge: 0.08, of: 'stone' }); }),
    fist: part('golem fist', { ...BRUTE, half: 0.6 }, s => {
        s.box(0.27, 0.29, 0.12, { z: 0.2, rise: 0.5, edge: 0.2, of: 'boulder' });
        for (const y of [-0.2, -0.065, 0.07, 0.2]) s.box(0.1, 0.06, 0.04, { x: 0.23, y, z: 0.25, rise: 0.45, edge: 0.06, of: 'stone' });
        s.box(0.09, 0.055, 0.04, { x: 0.05, y: 0.29, turn: 0.5, z: 0.3, rise: 0.35, edge: 0.05, of: 'stone' });
        s.limb(0.2, 0.025, 0.015, { x: -0.12, y: -0.06, turn: 0.5, on: true, rise: -0.1, edge: 0.03, of: 'amber' });
    }),
    foot: part('golem foot', { ...BRUTE, half: 0.5 }, s => s.box(0.32, 0.22, 0.12, { z: 0, rise: 0.25, edge: 0.14, of: 'boulder' })),
};

// ── BOMBER: a powder keg on legs ────────────────────────────────────────────
const BOMBER = { radius: 22 };
export const KEG = {
    body: part('keg body', { ...BOMBER, half: 1.15 }, s => {
        s.disc(0.86, 0.86, { z: 0.1, rise: 0.55, edge: 0.3, of: 'wood' });
        s.disc(0.80, 0.80, { z: 0.2, rise: 0.60, edge: 0.10, of: 'iron' });
        s.disc(0.64, 0.64, { on: true, rise: -0.14, edge: 0.05, of: 'wood' });
        for (const y of [-0.38, -0.13, 0.13, 0.38]) s.box(0.62, 0.018, 0.01, { y, on: true, rise: -0.08, edge: 0.02, form: 'flat', of: 'dark' });
        for (let i = 0; i < 8; i++) s.disc(0.045, 0.045, { x: 0.72 * Math.cos(i * Math.PI / 4 + 0.39), y: 0.72 * Math.sin(i * Math.PI / 4 + 0.39), on: true, rise: 0.06, edge: 0.04, of: 'steel' });
        // Skull and eyes, burnt into the lid.
        s.disc(0.25, 0.27, { x: 0.10, on: true, rise: 0.05, edge: 0.05, of: 'bone' });
        s.box(0.10, 0.15, 0.03, { x: 0.36, on: true, rise: 0.05, edge: 0.04, of: 'bone' });
        s.disc(0.075, 0.08, { x: 0.18, y: 0.11, ...EYES, rise: -0.1, edge: 0.04, of: 'ember' });
        s.poly(0.045, 3, { x: 0.28, turn: Math.PI, on: true, rise: -0.08, edge: 0.02, of: 'dark' });
        for (const y of [-0.075, 0, 0.075]) s.box(0.06, 0.012, 0.005, { x: 0.40, y, on: true, rise: -0.08, edge: 0.01, of: 'dark' });
    }),
    /** What sets it off when somebody touches it: six knobs, as on a mine. */
    knobs: part('keg knobs', { ...BOMBER, half: 1.3 }, s => {
        s.limb(0.36, 0.13, 0.085, { x: 0.76, around: 6, z: 0.15, rise: 0.35, edge: 0.09, of: 'iron' });
        s.disc(0.105, 0.125, { x: 1.10, around: 6, z: 0.2, rise: 0.40, edge: 0.09, of: 'brass' });
    }),
    fuse: part('keg fuse', { ...BOMBER, half: 0.6 }, s => { s.disc(0.13, 0.13, { x: 0.28, z: 0.6, rise: 0.25, edge: 0.08, of: 'brass' }); s.bow(0.30, 1.1, 0.055, { x: 0.02, y: 0.02, turn: 1.6, z: 0.65, rise: 0.3, edge: 0.05, of: 'rope' }); }),
    foot: part('keg foot', { ...BOMBER, half: 0.5 }, s => { s.disc(0.28, 0.19, { z: 0, rise: 0.3, edge: 0.16, of: 'iron' }); s.box(0.05, 0.17, 0.03, { x: 0.05, on: true, rise: 0.06, edge: 0.03, of: 'brass' }); }),
    hand: part('keg hand', { ...BOMBER, half: 0.42 }, s => { s.disc(0.2, 0.18, { z: 0.15, rise: 0.4, edge: 0.18, of: 'wood' }); s.box(0.05, 0.17, 0.03, { x: -0.08, on: true, rise: 0.05, edge: 0.03, of: 'iron' }); }),
};

// ── SPEEDSTER: a lean runner with sickles for arms ──────────────────────────
const SPEEDSTER = { radius: 12, detail: 7 };
export const RUNNER = {
    body: part('runner body', { ...SPEEDSTER, half: 1.4 }, s => {
        s.limb(0.62, 0.15, 0.02, { x: -0.62, turn: Math.PI, z: 0.2, rise: 0.2, edge: 0.12, of: 'chitin' });
        s.limb(0.95, 0.24, 0.36, { x: -0.62, z: 0.2, rise: 0.45, edge: 0.3, of: 'chitin' });
        s.disc(0.22, 0.26, { x: 0.16, y: 0.36, both: true, z: 0.3, rise: 0.35, edge: 0.2, of: 'chitin', melt: 0.06 });
        for (const [x, r] of [[-0.66, 0.17], [-0.38, 0.21], [-0.06, 0.24]]) s.poly(r, 3, { x, turn: Math.PI, stretch: 0.8, on: true, rise: 0.22, edge: r * 0.7, form: 'flat', of: 'bone' });
    }),
    head: part('runner head', { ...SPEEDSTER, half: 0.95 }, s => {
        s.limb(0.66, 0.12, 0.02, { x: -0.04, y: 0.12, both: true, turn: Math.PI - 0.22, z: 0.5, rise: 0.3, edge: 0.1, of: 'horn' }); // crest, laid back by the wind
        s.limb(0.46, 0.29, 0.10, { x: 0.02, z: 0.5, rise: 0.42, edge: 0.24, of: 'bone' });
        s.limb(0.22, 0.055, 0.02, { x: 0.16, y: 0.12, both: true, turn: 0.45, on: true, rise: -0.1, edge: 0.04, of: 'ember' });
        s.limb(0.40, 0.03, 0.012, { x: 0.12, on: true, rise: 0.08, edge: 0.03, of: 'horn' });
    }),
    blade: part('runner blade', { ...SPEEDSTER, half: 0.9 }, s => {
        s.limb(0.46, 0.10, 0.08, { x: -0.62, z: 0.3, rise: 0.25, edge: 0.08, of: 'chitin' });
        s.bow(0.62, 0.95, 0.15, { x: 0.20, y: -0.54, turn: Math.PI / 2, z: 0.35, rise: 0.35, edge: 0.12, form: 'flat', of: 'steel' });
        s.bow(0.60, 0.80, 0.03, { x: 0.20, y: -0.60, turn: Math.PI / 2, on: true, rise: 0.12, edge: 0.03, of: 'glint' });
    }),
    leg: part('runner leg', { ...SPEEDSTER, half: 0.6 }, s => { s.limb(0.36, 0.13, 0.09, { x: -0.40, z: 0, rise: 0.3, edge: 0.1, of: 'chitin' }); s.limb(0.42, 0.10, 0.02, { x: 0, z: 0, rise: 0.2, edge: 0.08, of: 'steel' }); }),
};

// ── SWARM: a beetle. Many of them, so three parts and no more ───────────────
const SWARM = { radius: 8, detail: 8 };
export const BEETLE = {
    legs: part('beetle legs', { ...SWARM, half: 1.3 }, s => {
        for (const [x, y, a] of [[0.42, 0.40, 0.75], [0.02, 0.55, 1.5], [-0.42, 0.45, 2.3]]) s.limb(0.60, 0.09, 0.03, { x, y, turn: a, both: true, z: 0, rise: 0.2, edge: 0.07, of: 'horn' });
    }),
    shell: part('beetle shell', { ...SWARM, half: 1.25 }, s => {
        s.limb(0.36, 0.10, 0.02, { x: 0.76, y: 0.16, both: true, turn: 0.35, z: 0.1, rise: 0.25, edge: 0.08, of: 'horn' });  // jaws
        s.disc(0.28, 0.36, { x: 0.62, z: 0.15, rise: 0.35, edge: 0.26, of: 'carapace' });
        s.disc(0.09, 0.09, { x: 0.76, y: 0.20, both: true, on: true, rise: 0.08, edge: 0.07, of: 'ember' });
        s.disc(0.78, 0.74, { x: -0.16, z: 0.2, rise: 0.6, edge: 0.66, of: 'carapace' });
        s.limb(1.36, 0.035, 0.05, { x: 0.52, turn: Math.PI, on: true, rise: -0.16, edge: 0.05, of: 'dark' });                   // where the wings open
        s.bow(0.56, 0.75, 0.06, { x: 0.02, on: true, rise: -0.12, edge: 0.05, of: 'dark' });
        for (const [x, y] of [[0.02, 0.34], [-0.42, 0.30]]) s.disc(0.11, 0.09, { x, y, both: true, on: true, rise: 0.05, edge: 0.08, of: 'bone' });
    }),
};

// ── SUMMONER: a robe without a body, and its seals ──────────────────────────
const SUMMONER = { radius: 25 };
export const CALLER = {
    robe: part('caller robe', { ...SUMMONER, half: 1.1 }, s => {
        s.disc(1.02, 0.98, { x: -0.06, z: 0, rise: 0.45, edge: 0.8, of: 'robe' });
        s.limb(0.42, 0.02, 0.075, { x: 0.52, around: 15, on: true, rise: -0.16, edge: 0.07 });              // folds
        s.bow(0.93, Math.PI, 0.05, { x: -0.06, on: true, rise: 0.07, edge: 0.04, of: 'gold' });
        s.poly(0.62, 9, { x: -0.08, z: 0.42, rise: 0.3, edge: 0.3, of: 'robe' });
        s.bow(0.55, 1.9, 0.055, { x: -0.08, on: true, rise: 0.08, edge: 0.05, of: 'gold' });
        s.limb(0.34, 0.10, 0.07, { x: 0.40, on: true, rise: 0.10, edge: 0.05, of: 'gold' });                   // stole
    }),
    hood: part('caller hood', { ...SUMMONER, half: 0.75 }, s => {
        s.limb(0.50, 0.34, 0.03, { x: -0.10, turn: Math.PI, z: 0.6, rise: 0.36, edge: 0.3, of: 'robe' });
        s.disc(0.42, 0.41, { x: 0.03, z: 0.6, rise: 0.4, edge: 0.32, of: 'robe' });
        s.disc(0.24, 0.27, { x: 0.22, on: true, rise: -0.36, edge: 0.10, of: 'dark' });
        s.limb(0.11, 0.045, 0.02, { x: 0.22, y: 0.08, both: true, turn: 0.7, on: true, rise: 0.14, edge: 0.04, of: 'arcane' });
        s.bow(0.34, 1.35, 0.045, { x: 0.06, on: true, rise: 0.08, edge: 0.04, of: 'gold' });
    }),
    hand: part('caller hand', { ...SUMMONER, half: 0.65 }, s => {
        s.limb(0.46, 0.20, 0.13, { x: -0.40, z: 0.25, rise: 0.3, edge: 0.17, of: 'robe' });
        for (const a of [-0.55, -0.15, 0.25, 0.65]) s.limb(0.20, 0.05, 0.02, { x: 0.14, y: a * 0.16, turn: a, z: 0.25, rise: 0.3, edge: 0.04, of: 'bone' });
        s.disc(0.12, 0.13, { x: 0.08, z: 0.3, rise: 0.3, edge: 0.12, of: 'bone' });
    }),
    seal: part('caller seal', { ...SUMMONER, half: 0.4 }, s => {
        s.poly(0.30, 6, { z: 0.6, rise: 0.3, edge: 0.06, form: 'flat', of: 'gold' });
        s.poly(0.23, 6, { on: true, rise: -0.1, edge: 0.05, of: 'ink' });
        s.bow(0.13, 2.4, 0.035, { on: true, rise: 0.08, edge: 0.03, of: 'arcane' });
        s.limb(0.20, 0.03, 0.03, { x: -0.10, on: true, rise: 0.08, edge: 0.03, of: 'arcane' });
    }),
};

// ── GHOST: a torn veil over nothing ─────────────────────────────────────────
const GHOST = { radius: 15, detail: 6 };
export const SHADE = {
    drape: part('shade drape', { ...GHOST, half: 1.5 }, s => {
        for (const [y, l, w] of [[-0.62, 0.70, 0.17], [-0.32, 1.02, 0.19], [0.02, 0.84, 0.20], [0.34, 1.08, 0.18], [0.60, 0.62, 0.16]]) s.limb(l, w, 0.015, { x: -0.22, y: y * 0.8, turn: Math.PI - y * 0.30, z: 0.05, rise: 0.22, edge: 0.14, of: 'veil', melt: 0.05 });
        s.disc(0.70, 0.72, { x: 0.02, z: 0.15, rise: 0.45, edge: 0.6, of: 'veil', melt: 0.05 });
        for (const [y, k] of [[-0.42, 0.24], [-0.15, 0.06], [0.16, -0.08], [0.44, -0.22]]) s.limb(0.95, 0.03, 0.06, { x: 0.20, y, turn: Math.PI + k, on: true, rise: -0.14, edge: 0.06 });
    }),
    face: part('shade face', { ...GHOST, half: 0.72 }, s => {
        s.disc(0.46, 0.47, { x: 0.08, z: 0.55, rise: 0.4, edge: 0.4, of: 'veil' });
        s.disc(0.13, 0.12, { x: 0.24, y: 0.18, both: true, turn: 0.4, on: true, rise: -0.34, edge: 0.07, of: 'dark' });
        s.disc(0.05, 0.045, { x: 0.26, y: 0.18, both: true, on: true, rise: 0.10, edge: 0.04, of: 'spectre' });
        s.disc(0.13, 0.08, { x: 0.45, on: true, rise: -0.34, edge: 0.05, of: 'dark' });                      // it wails
    }),
    sleeve: part('shade sleeve', { ...GHOST, half: 0.8 }, s => {
        s.limb(0.72, 0.13, 0.20, { x: -0.36, z: 0.2, rise: 0.25, edge: 0.15, of: 'veil' });
        for (const a of [-0.6, 0, 0.6]) s.limb(0.32, 0.09, 0.012, { x: 0.36, y: a * 0.18, turn: a * 0.7, z: 0.15, rise: 0.2, edge: 0.07, of: 'veil' });
    }),
};

// ── SNIPER: a stalker on four long legs, its head is the lens ───────────────
const SNIPER = { radius: 15, detail: 6 };
export const STALKER = {
    leg: part('stalker leg', { ...SNIPER, half: 0.85 }, s => {
        s.limb(0.72, 0.10, 0.075, { x: -0.74, z: 0.35, rise: 0.3, edge: 0.08, of: 'teal' });
        s.limb(0.72, 0.075, 0.015, { x: -0.02, z: 0.1, rise: 0.3, edge: 0.07, of: 'steel' });
        s.disc(0.11, 0.11, { x: -0.02, z: 0.45, rise: 0.25, edge: 0.09, of: 'brass' });
    }),
    body: part('stalker body', { ...SNIPER, half: 0.85 }, s => {
        s.limb(0.52, 0.36, 0.16, { x: -0.04, turn: Math.PI, z: 0.4, rise: 0.4, edge: 0.3, of: 'teal' });
        s.poly(0.40, 6, { x: 0.06, z: 0.45, rise: 0.4, edge: 0.22, of: 'teal' });
        s.limb(0.52, 0.045, 0.02, { x: -0.02, turn: Math.PI, on: true, rise: 0.12, edge: 0.04, of: 'brass' });
        for (const x of [-0.16, -0.34]) s.box(0.03, 0.22, 0.02, { x, on: true, rise: -0.1, edge: 0.03, of: 'dark' });
    }),
    scope: part('stalker scope', { ...SNIPER, half: 1.0 }, s => {
        s.limb(0.90, 0.10, 0.10, { x: -0.34, z: 0.7, rise: 0.25, edge: 0.09, of: 'iron' });
        s.box(0.16, 0.17, 0.05, { x: 0.02, z: 0.7, rise: 0.28, edge: 0.1, of: 'steel' });
        s.box(0.11, 0.18, 0.05, { x: 0.60, z: 0.7, rise: 0.28, edge: 0.08, of: 'brass' });
        s.disc(0.06, 0.13, { x: 0.70, on: true, rise: 0.05, edge: 0.05, of: 'amber' });
        s.disc(0.12, 0.12, { x: -0.38, z: 0.7, rise: 0.25, edge: 0.08, of: 'brass' });
    }),
};

// ── TOXIC: a bloated toad ───────────────────────────────────────────────────
const TOXIC = { radius: 18, detail: 6 };
export const TOAD = {
    leg: part('toad leg', { ...TOXIC, half: 0.65 }, s => { // hind leg, folded
        s.limb(0.42, 0.21, 0.15, { x: -0.30, z: 0, rise: 0.35, edge: 0.18, of: 'toad' });
        for (const a of [-0.55, 0, 0.55]) s.limb(0.26, 0.07, 0.05, { x: 0.18, y: a * 0.14, turn: a, z: 0, rise: 0.18, edge: 0.05, of: 'toad' });
    }),
    body: part('toad body', { ...TOXIC, half: 1.2 }, s => {
        s.disc(0.92, 0.95, { x: -0.10, z: 0.05, rise: 0.55, edge: 0.8, of: 'toad' });
        s.disc(0.52, 0.66, { x: 0.36, z: 0.15, rise: 0.45, edge: 0.42, of: 'toad', melt: 0.1 });
        s.bow(0.60, 1.0, 0.035, { x: 0.22, on: true, rise: -0.16, edge: 0.03, of: 'dark' });                                    // mouth
        s.disc(0.19, 0.19, { x: 0.48, y: 0.42, both: true, z: 0.45, rise: 0.4, edge: 0.17, of: 'toad' });
        s.disc(0.11, 0.10, { x: 0.55, y: 0.44, both: true, on: true, rise: 0.10, edge: 0.07, of: 'amber' });
        s.box(0.09, 0.022, 0.015, { x: 0.56, y: 0.44, both: true, on: true, rise: -0.05, edge: 0.02, of: 'dark' });
        for (const [x, y, r] of [[-0.42, 0.02, 0.19], [-0.14, 0.42, 0.15], [-0.55, 0.46, 0.13], [-0.18, -0.36, 0.17], [-0.60, -0.42, 0.14], [0.08, 0.06, 0.13], [-0.80, 0.05, 0.10]]) {
            s.disc(r * 1.3, r * 1.3, { x, y, on: true, rise: 0.10, edge: r, of: 'moss' });
            s.disc(r, r, { x, y, on: true, rise: 0.14, edge: r * 0.9, of: 'slime' });
        }
    }),
    throat: part('toad throat', { ...TOXIC, half: 0.5 }, s => s.disc(0.30, 0.42, { z: 0.05, rise: 0.4, edge: 0.3, of: 'slime' })),
};

// ── SHIELDER: a knight and the slab that circles around it ──────────────────
const SHIELDER = { radius: 25 };
export const KNIGHT = {
    cloak: part('knight cloak', { ...SHIELDER, half: 1.25 }, s => {
        s.limb(0.52, 0.52, 0.66, { x: -0.02, turn: Math.PI, z: 0, rise: 0.3, edge: 0.2, of: 'tabard' });
        for (const k of [-0.32, -0.1, 0.12, 0.34]) s.limb(0.75, 0.04, 0.08, { x: -0.14, y: k * 0.9, turn: Math.PI - k * 0.6, on: true, rise: 0.12, edge: 0.07 });
    }),
    torso: part('knight torso', { ...SHIELDER, half: 1.3 }, s => {
        s.disc(0.52, 0.76, { x: -0.02, z: 0.2, rise: 0.4, edge: 0.4, of: 'iron' });
        s.poly(0.42, 5, { x: -0.02, y: 0.66, both: true, turn: 0.3, z: 0.4, rise: 0.4, edge: 0.18, of: 'steel' });
        s.poly(0.27, 5, { x: -0.02, y: 0.72, both: true, turn: 0.3, on: true, rise: 0.12, edge: 0.05, form: 'flat', of: 'steel' });
        s.disc(0.07, 0.07, { x: 0.00, y: 0.72, both: true, on: true, rise: 0.08, edge: 0.05, of: 'brass' });
        s.limb(0.40, 0.09, 0.02, { x: 0.02, y: 0.86, both: true, turn: 1.75, z: 0.5, rise: 0.3, edge: 0.08, of: 'steel' });       // spike
        s.box(0.10, 0.30, 0.05, { x: 0.36, z: 0.3, rise: 0.3, edge: 0.08, of: 'steel' });
    }),
    helm: part('knight helm', { ...SHIELDER, half: 0.7 }, s => {
        s.disc(0.36, 0.34, { x: -0.04, z: 0.6, rise: 0.4, edge: 0.3, of: 'steel' });
        s.poly(0.31, 3, { x: 0.18, stretch: 1.0, z: 0.6, rise: 0.34, edge: 0.16, of: 'steel' });                                        // pointed visor
        s.limb(0.20, 0.035, 0.02, { x: 0.12, y: 0.05, both: true, turn: 1.15, on: true, rise: -0.14, edge: 0.03, of: 'ember' });
        s.limb(0.84, 0.05, 0.04, { x: -0.44, z: 0.8, rise: 0.25, edge: 0.04, of: 'brass' });                                          // comb
    }),
    slab: part('knight slab', { ...SHIELDER, half: 0.85 }, s => { // stands across the way outwards
        s.box(0.17, 0.72, 0.08, { z: 0.2, rise: 0.6, edge: 0.09, of: 'iron' });
        s.box(0.11, 0.62, 0.05, { on: true, rise: 0.10, edge: 0.05, form: 'flat', of: 'marble' });
        for (const y of [0, 0.55]) s.disc(0.07, 0.07, { x: 0.02, y, both: true, on: true, rise: 0.10, edge: 0.05, of: 'brass' });
        s.box(0.05, 0.40, 0.02, { x: 0.12, on: true, rise: 0.08, edge: 0.03, of: 'steel' });
    }),
    fist: part('knight fist', { ...SHIELDER, half: 0.45 }, s => { s.disc(0.19, 0.18, { z: 0.2, rise: 0.4, edge: 0.15, of: 'iron' }); s.box(0.06, 0.17, 0.03, { x: 0.12, z: 0.25, rise: 0.4, edge: 0.05, of: 'steel' }); }),
};

// ── GOBLIN: runs off with a sack of gold ────────────────────────────────────
const GOBLIN = { radius: 12, detail: 7 };
export const THIEF = {
    foot: part('thief foot', { ...GOBLIN, half: 0.5 }, s => s.disc(0.32, 0.18, { z: 0, rise: 0.3, edge: 0.14, of: 'goblin' })),
    sack: part('thief sack', { ...GOBLIN, half: 0.95 }, s => {
        s.disc(0.62, 0.66, { x: -0.12, z: 0.2, rise: 0.5, edge: 0.5, of: 'leather' });
        s.limb(0.30, 0.20, 0.10, { x: 0.38, z: 0.4, rise: 0.35, edge: 0.14, of: 'leather' });
        s.box(0.05, 0.19, 0.03, { x: 0.48, on: true, rise: 0.08, edge: 0.04, of: 'rope' });
        for (const [x, y] of [[-0.30, 0.16], [-0.06, -0.18], [-0.40, -0.20]]) s.disc(0.12, 0.12, { x, y, on: true, rise: 0.10, edge: 0.04, of: 'gold' });
    }),
    head: part('thief head', { ...GOBLIN, half: 1.25 }, s => {
        s.limb(0.72, 0.20, 0.02, { x: 0.04, y: 0.34, both: true, turn: 1.95, z: 0.5, rise: 0.3, edge: 0.14, of: 'goblin' });              // ears
        s.disc(0.44, 0.46, { x: 0.06, z: 0.5, rise: 0.42, edge: 0.4, of: 'goblin' });
        s.limb(0.38, 0.12, 0.05, { x: 0.38, z: 0.6, rise: 0.3, edge: 0.1, of: 'goblin' });                                             // nose
        s.disc(0.11, 0.12, { x: 0.26, y: 0.21, both: true, on: true, rise: 0.06, edge: 0.07, of: 'amber' });
        s.disc(0.05, 0.05, { x: 0.29, y: 0.20, both: true, on: true, rise: -0.05, edge: 0.03, of: 'dark' });
    }),
    knife: part('thief knife', { ...GOBLIN, half: 0.65 }, s => {
        s.disc(0.15, 0.15, { x: -0.30, z: 0.3, rise: 0.4, edge: 0.13, of: 'goblin' });
        s.limb(0.62, 0.11, 0.015, { x: -0.10, z: 0.4, rise: 0.3, edge: 0.08, form: 'flat', of: 'steel' });
        s.box(0.05, 0.15, 0.03, { x: -0.14, z: 0.45, rise: 0.3, edge: 0.04, of: 'brass' });
    }),
};
