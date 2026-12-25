// tank.js — the boss TANK: a siege machine. It fires in twelve directions, so
// its turret has twelve muzzles.

import { part } from './part.js';

const TANK = { radius: 60, detail: 3.2 };

function hull(s, broken) {
    // Tracks
    s.box(0.98, 0.21, 0.14, { y: 0.80, both: true, z: 0, rise: 0.36, edge: 0.1, of: 'iron' });
    for (let i = 0; i < 8; i++) s.box(0.055, 0.225, 0.03, { x: -0.84 + i * 0.24, y: 0.80, both: true, z: 0.1, rise: 0.32, edge: 0.05, of: 'steel' });
    // Hull, with a ram in front
    s.poly(0.92, 8, { turn: Math.PI / 8, stretch: 0.86, z: 0.15, rise: 0.38, edge: 0.16, form: 'flat', of: 'iron' });
    s.box(0.13, 0.62, 0.06, { x: 0.86, z: 0.18, rise: 0.36, edge: 0.09, of: 'steel' });
    for (const y of [0.18, 0.5]) s.poly(0.17, 3, { x: 1.04, y, both: true, stretch: 0.62, z: 0.2, rise: 0.36, edge: 0.09, form: 'flat', of: 'steel' });
    // Painted plates; in the second phase some are gone and the furnace shows
    s.box(0.30, 0.25, 0.06, { x: 0.46, y: 0.33, both: true, turn: 0.18, z: 0.3, rise: 0.36, edge: 0.05, form: 'flat', of: 'armor' });
    if (!broken) s.box(0.34, 0.24, 0.06, { x: -0.38, y: 0.40, both: true, z: 0.3, rise: 0.36, edge: 0.05, form: 'flat', of: 'armor' });
    else {
        s.box(0.34, 0.24, 0.06, { x: -0.38, y: -0.40, z: 0.3, rise: 0.36, edge: 0.05, form: 'flat', of: 'armor' });
        s.poly(0.30, 5, { x: -0.36, y: 0.42, turn: 0.4, on: true, rise: -0.3, edge: 0.1, of: 'dark' });
        s.poly(0.21, 5, { x: -0.36, y: 0.42, turn: 0.9, on: true, rise: -0.05, edge: 0.1, of: 'ember' });
        s.limb(0.42, 0.035, 0.01, { x: 0.30, y: -0.50, turn: 0.9, on: true, rise: -0.15, edge: 0.04, of: 'ember' });
        s.limb(0.34, 0.03, 0.01, { x: 0.56, y: 0.44, turn: -2.0, on: true, rise: -0.15, edge: 0.04, of: 'ember' });
    }
    s.box(0.13, 0.30, 0.04, { x: -0.80, z: 0.25, rise: 0.4, edge: 0.06, of: 'iron' });
    for (const y of [-0.18, 0, 0.18]) s.box(0.10, 0.045, 0.02, { x: -0.80, y, on: true, rise: -0.12, edge: 0.03, of: 'ember' });    // furnace grate
    for (const [x, y] of [[0.24, 0.14], [0.24, 0.52], [0.66, 0.18], [0.66, 0.46], [-0.64, 0.24], [-0.64, 0.56], [-0.12, 0.56]]) s.disc(0.03, 0.03, { x, y, both: true, on: true, rise: 0.05, edge: 0.03, of: 'brass' });
}

export const SIEGE = {
    hull: part('siege hull', { ...TANK, half: 1.3 }, s => hull(s, false)),
    broken: part('siege hull, broken', { ...TANK, half: 1.3, seed: 1 }, s => hull(s, true)),
    turret: part('siege turret', { ...TANK, half: 0.95 }, s => {
        s.limb(0.22, 0.075, 0.085, { x: 0.52, around: 12, z: 0.45, rise: 0.28, edge: 0.07, of: 'steel' });
        s.disc(0.62, 0.62, { z: 0.35, rise: 0.4, edge: 0.12, of: 'iron' });
        s.disc(0.035, 0.05, { x: 0.76, around: 12, on: true, rise: -0.2, edge: 0.03, of: 'dark' });
        s.poly(0.50, 12, { z: 0.5, rise: 0.3, edge: 0.06, form: 'flat', of: 'armor' });
        s.disc(0.03, 0.03, { x: 0.43, around: 12, on: true, rise: 0.05, edge: 0.03, of: 'brass' });
        s.disc(0.33, 0.33, { on: true, rise: 0.12, edge: 0.05, of: 'brass' });
        s.disc(0.27, 0.27, { on: true, rise: -0.2, edge: 0.05, of: 'dark' });
        s.disc(0.23, 0.23, { on: true, rise: 0.12, edge: 0.2, of: 'ember' });
        for (const y of [-0.11, 0, 0.11]) s.box(0.27, 0.02, 0.01, { y, on: true, rise: 0.14, edge: 0.02, of: 'iron' });
    }),
    // The gunner's mask on top of the furnace: where the machine looks.
    mask: part('siege mask', { ...TANK, half: 0.55 }, s => {
        s.limb(0.36, 0.085, 0.012, { x: -0.02, y: 0.19, both: true, turn: 0.9, z: 0.7, rise: 0.2, edge: 0.07, of: 'horn' });
        s.poly(0.25, 6, { stretch: 1.05, z: 0.7, rise: 0.28, edge: 0.16, of: 'iron' });
        s.box(0.055, 0.20, 0.03, { x: 0.06, z: 0.8, rise: 0.2, edge: 0.05, of: 'steel' });
        s.limb(0.13, 0.034, 0.02, { x: 0.13, y: 0.05, both: true, turn: 0.95, on: true, rise: -0.08, edge: 0.03, of: 'ember' });
    }),
    stack: part('siege chimney', { ...TANK, half: 0.24 }, s => { s.disc(0.15, 0.15, { z: 0.5, rise: 0.45, edge: 0.05, of: 'iron' }); s.disc(0.10, 0.10, { on: true, rise: -0.4, edge: 0.03, of: 'dark' }); s.disc(0.07, 0.07, { on: true, rise: 0.02, edge: 0.05, of: 'ember' }); }),
};
