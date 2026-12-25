// fire.js — the hero of fire: horned mask, plates of cooled magma, ember cape.

import { part } from './part.js';

const HERO = { radius: 20, detail: 6 };

export const FIRE_HERO = {
    torso: part('fire torso', { ...HERO, half: 1.3 }, s => {
        s.disc(0.44, 0.70, { x: -0.06, z: 0.1, rise: 0.4, edge: 0.4, of: 'magma', melt: 0.05 });
        s.poly(0.37, 6, { x: -0.04, y: 0.66, turn: 0.4, both: true, z: 0.25, rise: 0.42, edge: 0.24, of: 'magma', melt: 0.03 });
        s.poly(0.22, 5, { x: -0.12, y: 0.78, turn: 0.9, both: true, z: 0.4, rise: 0.4, edge: 0.16, of: 'basalt' });
        s.limb(0.26, 0.09, 0.01, { x: -0.10, y: 0.90, turn: 1.9, both: true, z: 0.42, rise: 0.36, edge: 0.07, of: 'obsidian' });
        s.box(0.10, 0.20, 0.05, { x: 0.28, z: 0.3, rise: 0.25, edge: 0.08, of: 'basalt' });
    }),
    head: part('fire head', { ...HERO, half: 1.15 }, s => {
        s.bow(0.46, 1.15, 0.115, { x: -0.40, y: 0.24, turn: 1.0, both: true, z: 0.5, rise: 0.42, edge: 0.1, of: 'horn' });       // horns, swept back
        s.disc(0.42, 0.38, { x: -0.02, z: 0.45, rise: 0.4, edge: 0.36, of: 'obsidian' });
        s.poly(0.40, 6, { x: 0.10, stretch: 0.92, z: 0.6, rise: 0.34, edge: 0.18, of: 'mask' });
        s.limb(0.40, 0.055, 0.02, { x: 0.42, turn: Math.PI, on: true, rise: 0.12, edge: 0.05, of: 'mask' });                    // ridge
        s.limb(0.20, 0.075, 0.03, { x: 0.29, y: 0.10, turn: 2.05, both: true, on: true, rise: -0.16, edge: 0.04, of: 'dark' });
        s.limb(0.15, 0.048, 0.02, { x: 0.29, y: 0.11, turn: 2.05, both: true, on: true, rise: 0.05, edge: 0.04, of: 'hot' });
        s.limb(0.12, 0.022, 0.01, { x: 0.05, y: 0.20, turn: 2.6, both: true, on: true, rise: -0.08, edge: 0.02, of: 'ember' });  // war paint
        s.disc(0.05, 0.05, { x: 0.0, on: true, rise: 0.08, edge: 0.04, of: 'ember' });
    }),
    arm: part('fire arm', { ...HERO, half: 0.62 }, s => { s.limb(0.56, 0.17, 0.13, { x: -0.28, z: 0.2, rise: 0.3, edge: 0.15, of: 'basalt' }); s.box(0.10, 0.16, 0.05, { x: 0.12, on: true, rise: 0.1, edge: 0.05, of: 'magma' }); }),
    hand: part('fire hand', { ...HERO, half: 0.5 }, s => {
        for (const a of [-0.45, 0, 0.45]) s.limb(0.16, 0.055, 0.03, { x: 0.10, y: a * 0.2, turn: a, z: 0.25, rise: 0.25, edge: 0.05, of: 'obsidian' });
        s.disc(0.19, 0.17, { z: 0.25, rise: 0.4, edge: 0.16, of: 'magma' });
    }),
    foot: part('fire foot', { ...HERO, half: 0.45 }, s => s.disc(0.25, 0.14, { z: 0, rise: 0.3, edge: 0.12, of: 'basalt' })),
    // The cape: one cloth, bent along a chain (rigs.js). Its hem burns.
    cape: part('fire cape', { ...HERO, half: 1.07 }, s => {
        s.limb(1.02, 0.36, 0.58, { x: 0.66, turn: Math.PI, z: 0.03, rise: 0.17, edge: 0.10, of: 'cloth' });
        for (const [y, l] of [[-0.50, 0.42], [-0.30, 0.62], [-0.08, 0.50], [0.14, 0.66], [0.36, 0.48], [0.52, 0.36]]) s.limb(l, 0.15, 0.02, { x: -0.38, y, turn: Math.PI - y * 0.35, z: 0.03, rise: 0.15, edge: 0.09, of: 'singed', melt: 0.03 });
        for (const [y, k] of [[-0.36, 0.30], [-0.17, 0.14], [0.02, -0.02], [0.20, -0.17], [0.37, -0.30]]) s.limb(1.12, 0.045, 0.075, { x: 0.74, y: y * 0.55, turn: Math.PI + k * 0.5, on: true, rise: 0.13, edge: 0.07 });
        for (const y of [-0.40, -0.12, 0.10, 0.42]) s.limb(0.30, 0.03, 0.01, { x: -0.55, y, turn: Math.PI - y * 0.4, on: true, rise: 0.02, edge: 0.03, of: 'ember' });
        s.box(0.10, 0.36, 0.08, { x: 0.86, z: 0.1, rise: 0.25, edge: 0.09, of: 'brass' });
    }),
};
