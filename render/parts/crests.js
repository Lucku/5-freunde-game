// crests.js — what is put on top of a body: the four kinds of elites, and what a
// status does to it. The body's radius is 1. Elites are told apart by shape:
// Commander = points in front, Mender = cross and leaves, Volatile = shards all
// around, Juggernaut = a closed ring of plates.

import { part } from './part.js';

const CREST = { radius: 24, detail: 4 };

export const CREST_PARTS = {
    // Commander: a crown of spear points, open at the back, and a pennant.
    crown: part('crest crown', { ...CREST, half: 1.55 }, s => {
        for (const a of [0, 0.62, 1.24, 1.86]) s.limb(0.44 - a * 0.06, 0.13, 0.005, { x: 1.00 * Math.cos(a), y: 1.00 * Math.sin(a), both: a > 0, turn: a, z: 0.05, rise: 0.35, edge: 0.10, of: 'gold' });
        s.bow(1.02, 2.3, 0.09, { z: 0.05, rise: 0.3, edge: 0.07, of: 'brass' });
    }),
    pennant: part('crest pennant', { ...CREST, half: 1.05 }, s => {
        s.limb(0.86, 0.045, 0.03, { x: 0.86, turn: Math.PI, z: 0.8, rise: 0.2, edge: 0.04, of: 'brass' });
        s.limb(0.92, 0.30, 0.20, { x: 0.10, turn: Math.PI, z: 0.6, rise: 0.2, edge: 0.10, of: 'gold' });
        s.poly(0.26, 3, { x: -0.92, on: true, rise: -0.5, edge: 0.05, of: 'dark' });
        s.poly(0.15, 4, { x: -0.32, on: true, rise: 0.10, edge: 0.06, of: 'ink' });
    }),
    // Mender: a wreath with a glowing cross on its back.
    wreath: part('crest wreath', { ...CREST, half: 1.5 }, s => {
        for (let i = 0; i < 9; i++) { const a = 0.55 + i * 0.30; s.limb(0.34, 0.13, 0.015, { x: 1.06 * Math.cos(a), y: 1.06 * Math.sin(a), both: true, turn: a + (i % 2 ? 0.9 : 0.35), z: 0.05, rise: 0.28, edge: 0.10, of: i % 2 ? 'fern' : 'moss' }); }
    }),
    cross: part('crest cross', { ...CREST, half: 0.6 }, s => {
        s.box(0.44, 0.17, 0.05, { z: 0.8, rise: 0.2, edge: 0.06, form: 'flat', of: 'ivory' }); s.box(0.17, 0.44, 0.05, { z: 0.8, rise: 0.2, edge: 0.06, form: 'flat', of: 'ivory' });
        s.box(0.35, 0.09, 0.03, { on: true, rise: 0.06, edge: 0.04, of: 'heal' }); s.box(0.09, 0.35, 0.03, { on: true, rise: 0.06, edge: 0.04, of: 'heal' });
    }),
    // Volatile: glowing shards that break out all around.
    shards: part('crest shards', { ...CREST, half: 1.62 }, s => {
        for (let i = 0; i < 11; i++) { const a = i * Math.PI * 2 / 11 + 0.15, l = [0.50, 0.32, 0.42][i % 3]; s.limb(l, 0.15, 0.005, { x: 0.92 * Math.cos(a), y: 0.92 * Math.sin(a), turn: a + [0.2, -0.25, 0][i % 3], z: 0.05, rise: 0.4, edge: 0.12, of: 'obsidian' }); s.limb(l * 0.72, 0.055, 0.004, { x: 0.94 * Math.cos(a), y: 0.94 * Math.sin(a), turn: a + [0.2, -0.25, 0][i % 3], on: true, rise: 0.08, edge: 0.04, of: 'ember' }); }
    }),
    // Juggernaut: plates riveted into a ring.
    plates: part('crest plates', { ...CREST, half: 1.4 }, s => {
        s.box(0.19, 0.44, 0.06, { x: 1.06, around: 7, z: 0.1, rise: 0.45, edge: 0.10, of: 'steel' });
        s.box(0.10, 0.34, 0.03, { x: 1.07, around: 7, on: true, rise: 0.10, edge: 0.04, form: 'flat', of: 'iron' });
        s.disc(0.05, 0.05, { x: 1.08, y: 0.24, around: 7, on: true, rise: 0.08, edge: 0.04, of: 'brass' });
        s.disc(0.05, 0.05, { x: 1.08, y: -0.24, around: 7, on: true, rise: 0.08, edge: 0.04, of: 'brass' });
        s.disc(0.86, 0.86, { on: true, rise: -0.6, edge: 0.03, of: 'dark' });
    }),
};

export const STATUS_PARTS = {
    // Frozen: crystals that grew over it.
    ice: part('status ice', { ...CREST, half: 1.45 }, s => {
        for (const [x, y, r, a] of [[0.62, 0.72, 0.28, 0.5], [-0.70, 0.66, 0.32, 1.1], [-0.84, -0.52, 0.27, 0.2], [0.70, -0.74, 0.31, 0.9], [0.02, 0.98, 0.20, 0.3], [0.00, -0.98, 0.19, 1.3]]) s.poly(r, 5, { x, y, turn: a, z: 0.45, rise: 0.5, edge: r * 0.5, form: 'flat', of: 'ice' });
        for (const [x, y, a] of [[0.92, 0.30, 0.4], [-0.98, 0.10, 3.0], [0.30, -1.02, -1.3], [-0.36, 1.00, 1.9]]) s.limb(0.32, 0.12, 0.01, { x, y, turn: a, z: 0.2, rise: 0.4, edge: 0.09, of: 'ice' });
    }),
    heart: part('status heart', { ...CREST, half: 0.4 }, s => { s.disc(0.17, 0.16, { x: 0.06, y: 0.11, both: true, z: 0.9, rise: 0.1, edge: 0.12, of: 'magenta' }); s.poly(0.25, 3, { x: -0.06, turn: Math.PI, z: 0.9, rise: 0.1, edge: 0.10, of: 'magenta' }); }),
    star: part('status star', { ...CREST, half: 0.32 }, s => s.limb(0.24, 0.10, 0.005, { around: 5, z: 0.9, rise: 0.1, edge: 0.08, of: 'bolt' })),
    frost: part('status frost', { ...CREST, half: 1.4 }, s => { for (const [x, y, a] of [[0.70, 0.62, 0.7], [-0.72, 0.62, 2.4], [0.72, -0.62, -0.8], [-0.70, -0.66, -2.3], [0.05, 0.98, 1.5], [0, -0.98, -1.6]]) s.limb(0.30, 0.17, 0.01, { x, y, turn: a, z: 0, rise: 0.22, edge: 0.12, of: 'ice' }); }),
};
