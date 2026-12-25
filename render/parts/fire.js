// fire.js — the hero of fire: red helmet, plates of cooled magma, ember cape.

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
    // The helmet all five friends wear (images/title.png): dome with a ridge, one
    // dark visor from side to side, below it two jaw plates with a slit between them.
    head: part('fire head', { ...HERO, half: 0.8 }, s => {
        s.disc(0.58, 0.46, { x: -0.02, z: 0.04, rise: 0.06, edge: 0.1, of: 'dark' });                                             // keeps it apart from the cape
        s.box(0.13, 0.08, 0.03, { x: 0.52, z: 0.04, rise: 0.08, edge: 0.05, of: 'dark' });
        s.disc(0.38, 0.38, { x: 0.08, z: 0.44, rise: 0.10, edge: 0.2, of: 'visor' });                                            // one slit from cheek to cheek
        s.poly(0.225, 4, { x: 0.52, y: 0.172, turn: Math.PI / 4 + 0.16, both: true, z: 0.30, rise: 0.24, edge: 0.06, of: 'crimson' });               // jaw, …
        s.poly(0.150, 4, { x: 0.535, y: 0.172, turn: Math.PI / 4 + 0.16, both: true, on: true, rise: -0.14, edge: 0.10, form: 'flat' });               // … hollowed
        s.box(0.22, 0.055, 0.03, { x: 0.21, y: 0.395, turn: -0.24, both: true, z: 0.42, rise: 0.28, edge: 0.05, of: 'crimson' });                   // cheeks
        s.disc(0.36, 0.41, { x: -0.17, z: 0.42, rise: 0.36, edge: 0.3, of: 'crimson' });
        s.disc(0.35, 0.33, { x: -0.17, z: 0.62, rise: 0.36, edge: 0.33, form: 'flat', of: 'crimson', melt: 0.03 });              // two slopes up to the ridge
        s.bow(0.365, 1.0, 0.026, { x: -0.17, on: true, rise: 0.08, edge: 0.03, of: 'glint' });                                   // brow
        s.limb(0.71, 0.026, 0.045, { x: -0.50, on: true, rise: 0.09, edge: 0.03, of: 'glint' });                                 // ridge
        s.limb(0.17, 0.020, 0.020, { x: 0.03, y: 0.10, turn: 1.75, both: true, on: true, rise: -0.10, edge: 0.02, of: 'dark' });  // engraved panels
        s.limb(0.33, 0.020, 0.012, { x: 0.00, y: 0.265, turn: Math.PI - 0.06, both: true, on: true, rise: -0.10, edge: 0.02, of: 'dark' });
        s.box(0.10, 0.045, 0.03, { x: -0.15, y: 0.42, both: true, z: 0.5, rise: 0.2, edge: 0.05, of: 'glint' });                 // ears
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
