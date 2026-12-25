// props.js — small things that lie around and block nobody. Low and dark: a
// player must never take one for a wall, a pickup or an enemy.

import { part } from './part.js';

const PROP = { radius: 14, detail: 3.5 };
const rubble = seed => part(`rubble ${seed}`, { ...PROP, half: 1.7, seed }, s => {
    const at = i => { const v = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + at(i), far = 0.25 + 0.95 * at(i + 9), r = 0.16 + 0.34 * at(i + 20) * (1.3 - far * 0.6);
        s.poly(r, 5 + (i % 3), { x: Math.cos(a) * far, y: Math.sin(a) * far, turn: at(i + 5) * 3, stretch: 0.75 + 0.4 * at(i + 3), z: 0, rise: 0.35 + r, edge: r * 0.7, of: 'basalt' });
    }
});

export const VOLCANO_PROPS = {
    rubble: [1, 2, 3, 4].map(rubble),
    shards: [1, 2].map(seed => part(`shards ${seed}`, { ...PROP, half: 1.5, seed }, s => {
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + seed; s.limb(0.55 + 0.35 * Math.sin(i * 3 + seed), 0.20, 0.02, { x: Math.cos(a) * 0.12, y: Math.sin(a) * 0.12, turn: a, z: 0.1, rise: 0.5, edge: 0.13, form: 'flat', of: 'obsidian' }); }
        s.poly(0.3, 5, { turn: seed, z: 0.2, rise: 0.7, edge: 0.26, form: 'flat', of: 'obsidian' });
    })),
    vent: part('vent', { ...PROP, half: 1.6 }, s => {
        for (let i = 0; i < 9; i++) { const a = i * 0.698; s.poly(0.30 + 0.07 * Math.sin(i * 5), 5, { x: Math.cos(a) * 0.78, y: Math.sin(a) * 0.78, turn: i, z: 0, rise: 0.55, edge: 0.24, of: 'basalt', melt: 0.03 }); }
        s.disc(0.62, 0.62, { z: 0, rise: 0.10, edge: 0.4, of: 'dark' }); // no glow: it would look like something to pick up
    }),
    skull: part('skull', { ...PROP, half: 1.2 }, s => {
        s.disc(0.44, 0.40, { z: 0, rise: 0.6, edge: 0.38, of: 'bone' }); s.box(0.26, 0.21, 0.08, { x: 0.45, z: 0, rise: 0.4, edge: 0.15, of: 'bone', melt: 0.06 });
        s.disc(0.12, 0.10, { x: 0.28, y: 0.17, both: true, on: true, rise: -0.3, edge: 0.07, of: 'dark' });
        s.limb(0.42, 0.11, 0.02, { x: -0.05, y: 0.33, both: true, turn: 1.9, z: 0.1, rise: 0.3, edge: 0.09, of: 'horn' });
    }),
};
