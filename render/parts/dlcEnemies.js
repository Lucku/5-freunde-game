// dlcEnemies.js — the parts of the enemies that the DLC packs bring. x points
// where they look, the body's radius is 1. How they move: render/poses/enemies.js.

import { part } from './part.js';

const EYES = { both: true, on: true };

// ── Rise of the Rock ────────────────────────────────────────────────────────
const STRATA = { radius: 25 };
/** GOLEM: slabs laid on each other, with a seam where it will break in two. */
export const CLIFF = {
    body: part('cliff body', { ...STRATA, half: 1.2 }, s => {
        for (const side of [1, -1]) {
            s.poly(0.80, 6, { x: -0.06, y: side * 0.34, turn: 0.2 * side, stretch: 0.82, z: 0.05, rise: 0.3, edge: 0.14, form: 'flat', of: 'sandstone' });
            s.poly(0.62, 6, { x: -0.10, y: side * 0.38, turn: 0.5 * side, stretch: 0.84, z: 0.25, rise: 0.3, edge: 0.12, form: 'flat', of: 'rust' });
            s.poly(0.44, 5, { x: -0.14, y: side * 0.42, turn: 0.9 * side, stretch: 0.9, z: 0.45, rise: 0.32, edge: 0.12, form: 'flat', of: 'sandstone' });
        }
        s.limb(1.10, 0.075, 0.06, { x: -0.72, on: true, rise: -0.4, edge: 0.06, of: 'dark' });
        s.limb(1.00, 0.035, 0.03, { x: -0.68, on: true, rise: 0.12, edge: 0.03, of: 'amber' });
        for (const [x, y] of [[-0.45, 0.72], [0.20, 0.70], [-0.62, 0.32]]) s.disc(0.13, 0.10, { x, y, both: true, on: true, rise: 0.05, edge: 0.1, of: 'moss' });
    }),
    head: part('cliff head', { ...STRATA, half: 0.6 }, s => {
        s.box(0.30, 0.36, 0.09, { z: 0.45, rise: 0.35, edge: 0.12, form: 'flat', of: 'sandstone' });
        s.box(0.22, 0.28, 0.07, { x: -0.06, z: 0.62, rise: 0.3, edge: 0.10, form: 'flat', of: 'rust' });
        s.box(0.05, 0.17, 0.03, { x: 0.24, on: true, rise: -0.16, edge: 0.03, of: 'dark' });
        s.box(0.035, 0.06, 0.02, { x: 0.245, y: 0.08, ...EYES, rise: 0.10, edge: 0.03, of: 'amber' });
    }),
    fist: part('cliff fist', { ...STRATA, half: 0.55 }, s => {
        s.poly(0.34, 5, { z: 0.15, rise: 0.4, edge: 0.14, form: 'flat', of: 'sandstone' });
        s.poly(0.22, 5, { turn: 0.6, z: 0.35, rise: 0.3, edge: 0.10, form: 'flat', of: 'rust' });
    }),
    foot: part('cliff foot', { ...STRATA, half: 0.5 }, s => s.poly(0.32, 5, { z: 0, rise: 0.25, edge: 0.12, form: 'flat', of: 'rust' })),
};

const DIGGER = { radius: 18, detail: 6 };
/** BURROWER: a mole with a drill for a nose. Below ground only the earth moves. */
export const MOLE = {
    body: part('mole body', { ...DIGGER, half: 1.2 }, s => {
        s.limb(0.36, 0.08, 0.02, { x: -0.76, turn: Math.PI, z: 0, rise: 0.2, edge: 0.07, of: 'flesh' });
        s.disc(0.80, 0.72, { x: -0.16, z: 0.05, rise: 0.55, edge: 0.65, of: 'fur' });
        s.disc(0.42, 0.44, { x: 0.36, z: 0.15, rise: 0.45, edge: 0.36, of: 'fur', melt: 0.1 });
        s.box(0.11, 0.62, 0.06, { x: -0.18, on: true, rise: 0.12, edge: 0.06, of: 'leather' });
        s.disc(0.10, 0.10, { x: -0.18, on: true, rise: 0.10, edge: 0.06, of: 'brass' });
        s.disc(0.13, 0.13, { x: 0.46, y: 0.23, both: true, on: true, rise: 0.12, edge: 0.05, of: 'brass' });    // goggles
        s.disc(0.08, 0.08, { x: 0.48, y: 0.23, both: true, on: true, rise: 0.06, edge: 0.06, of: 'amber' });
    }),
    drill: part('mole drill', { ...DIGGER, half: 0.75 }, s => {
        s.limb(0.92, 0.32, 0.01, { x: -0.30, z: 0.2, rise: 0.5, edge: 0.26, of: 'steel' });
        for (let i = 0; i < 5; i++) s.limb(0.62 - i * 0.12, 0.035, 0.03, { x: -0.26 + i * 0.18, y: -0.31 + i * 0.06, turn: 1.25, on: true, rise: -0.18, edge: 0.03, of: 'dark' });
    }),
    claw: part('mole claw', { ...DIGGER, half: 0.6 }, s => {
        for (const a of [-0.5, -0.15, 0.2, 0.55]) s.limb(0.36, 0.08, 0.015, { x: 0.10, y: a * 0.32, turn: a * 0.8, z: 0.1, rise: 0.25, edge: 0.06, of: 'bone' });
        s.disc(0.24, 0.24, { z: 0.15, rise: 0.4, edge: 0.2, of: 'fur' });
    }),
    mound: part('mole mound', { ...DIGGER, half: 1.3 }, s => {
        for (const [x, y, r] of [[-0.78, 0.10, 0.30], [-0.50, -0.38, 0.30], [-0.40, 0.44, 0.32], [0.46, 0.34, 0.28], [0.40, -0.40, 0.30]]) s.poly(r, 5, { x, y, turn: x * 9, z: 0, rise: 0.28, edge: r * 0.6, of: 'rust', melt: 0.03 });
        s.disc(0.74, 0.62, { z: 0.02, rise: 0.42, edge: 0.6, of: 'rust', melt: 0.08 });
        s.limb(0.80, 0.05, 0.02, { x: 0.56, turn: Math.PI, on: true, rise: -0.25, edge: 0.05, of: 'dark' });
    }),
};

// ── Tournament of Thunder ───────────────────────────────────────────────────
const BAT = { radius: 15, detail: 6 };
export const STORMBAT = {
    wing: part('storm wing', { ...BAT, half: 1.2 }, s => { // root at the origin's left, tip to the right
        for (const [l, a] of [[1.05, 0.15], [0.95, -0.35], [0.70, -0.85]]) s.limb(l, 0.20, 0.03, { x: -0.72, y: 0.16, turn: a, z: 0.1, rise: 0.12, edge: 0.10, form: 'flat', of: 'membrane', melt: 0.10 });
        for (const [l, a] of [[1.10, 0.15], [1.00, -0.35], [0.74, -0.85]]) s.limb(l, 0.05, 0.02, { x: -0.72, y: 0.16, turn: a, z: 0.22, rise: 0.12, edge: 0.04, of: 'horn' });
    }),
    body: part('storm bat', { ...BAT, half: 0.95 }, s => {
        s.limb(0.42, 0.10, 0.01, { x: 0.12, y: 0.16, both: true, turn: 2.55, z: 0.5, rise: 0.3, edge: 0.08, of: 'fur' });             // ears
        s.disc(0.50, 0.34, { x: -0.16, z: 0.2, rise: 0.45, edge: 0.32, of: 'fur' });
        s.disc(0.32, 0.31, { x: 0.28, z: 0.35, rise: 0.42, edge: 0.28, of: 'fur' });
        s.disc(0.075, 0.07, { x: 0.42, y: 0.13, ...EYES, rise: 0.10, edge: 0.05, of: 'bolt' });
        s.limb(0.14, 0.035, 0.01, { x: 0.52, y: 0.07, both: true, turn: 0.1, z: 0.35, rise: 0.25, edge: 0.03, of: 'bone' });               // fangs
        s.limb(0.42, 0.05, 0.02, { x: 0.02, turn: Math.PI, on: true, rise: 0.08, edge: 0.04, of: 'membrane' });
    }),
};

const VORTEX = { radius: 25 };
/** STORM_ELEMENTAL: two wheels of cloud that turn against each other, a storm in the middle. */
export const TEMPEST = {
    outer: part('vortex outer', { ...VORTEX, half: 1.2 }, s => {
        for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; s.bow(0.66, 0.85, 0.25, { x: 0.26 * Math.cos(a), y: 0.26 * Math.sin(a), turn: a + 0.9, z: 0.05, rise: 0.4, edge: 0.22, of: 'cloud', melt: 0.06 }); }
        s.disc(0.62, 0.62, { z: 0.05, rise: 0.3, edge: 0.4, of: 'cloud', melt: 0.08 });
    }),
    inner: part('vortex inner', { ...VORTEX, half: 0.8 }, s => {
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; s.bow(0.40, 1.0, 0.17, { x: 0.18 * Math.cos(a), y: 0.18 * Math.sin(a), turn: a - 0.9, z: 0.35, rise: 0.4, edge: 0.15, of: 'cloud', melt: 0.05 }); }
        s.disc(0.30, 0.30, { on: true, rise: -0.1, edge: 0.15, of: 'dark' });
    }),
    core: part('vortex core', { ...VORTEX, half: 0.42 }, s => {
        s.poly(0.30, 4, { turn: Math.PI / 4, stretch: 0.8, z: 0.6, rise: 0.35, edge: 0.2, of: 'bolt' });
        s.limb(0.12, 0.05, 0.02, { x: 0.05, y: 0.05, both: true, turn: 0.8, on: true, rise: -0.1, edge: 0.03, of: 'dark' });      // scowls
    }),
};

const AUTOMATON = { radius: 35, detail: 4 };
export const IDOL = {
    foot: part('idol foot', { ...AUTOMATON, half: 0.45 }, s => { s.box(0.30, 0.19, 0.08, { z: 0, rise: 0.3, edge: 0.10, of: 'bronze' }); s.box(0.05, 0.17, 0.02, { x: 0.10, on: true, rise: 0.06, edge: 0.03, of: 'gold' }); }),
    torso: part('idol torso', { ...AUTOMATON, half: 1.15 }, s => {
        s.disc(0.56, 0.74, { x: -0.06, z: 0.15, rise: 0.42, edge: 0.35, of: 'bronze' });
        s.disc(0.40, 0.34, { x: -0.04, y: 0.68, both: true, z: 0.35, rise: 0.45, edge: 0.3, of: 'bronze' });
        s.bow(0.28, 2.6, 0.05, { x: -0.04, y: 0.68, both: true, on: true, rise: 0.08, edge: 0.04, of: 'gold' });
        s.box(0.13, 0.13, 0.04, { x: -0.50, y: 0.24, both: true, z: 0.3, rise: 0.4, edge: 0.05, of: 'copper' });                       // coils
        for (const x of [-0.58, -0.50, -0.42]) s.box(0.015, 0.13, 0.01, { x, y: 0.24, ...EYES, rise: -0.1, edge: 0.02, of: 'dark' });
        s.limb(0.44, 0.06, 0.06, { x: 0.10, y: 0.40, turn: -2.2, on: true, rise: 0.10, edge: 0.04, of: 'gold' });                    // sash
        s.disc(0.12, 0.12, { x: 0.28, on: true, rise: 0.10, edge: 0.08, of: 'bolt' });
    }),
    head: part('idol head', { ...AUTOMATON, half: 0.62 }, s => {
        for (const y of [-0.16, -0.08, 0, 0.08, 0.16]) s.limb(0.28 - Math.abs(y) * 0.5, 0.075, 0.02, { x: 0.22, y, turn: y * 1.4, z: 0.45, rise: 0.3, edge: 0.06, of: 'marble' }); // beard
        s.disc(0.31, 0.30, { x: 0.00, z: 0.6, rise: 0.4, edge: 0.26, of: 'bronze' });
        s.limb(0.10, 0.03, 0.015, { x: 0.18, y: 0.06, both: true, turn: 0.9, on: true, rise: 0.05, edge: 0.03, of: 'bolt' });
        for (const a of [0.7, 1.15, 1.6, 2.05, 2.5]) s.limb(0.17, 0.055, 0.02, { x: 0.29 * Math.cos(a) - 0.02, y: 0.29 * Math.sin(a), both: true, turn: a + 0.9, z: 0.8, rise: 0.2, edge: 0.05, of: 'gold' }); // laurel
    }),
    arm: part('idol arm', { ...AUTOMATON, half: 0.55 }, s => { s.limb(0.56, 0.16, 0.13, { x: -0.28, z: 0.2, rise: 0.35, edge: 0.13, of: 'bronze' }); s.box(0.06, 0.16, 0.03, { x: 0.14, on: true, rise: 0.08, edge: 0.04, of: 'gold' }); }),
    hand: part('idol hand', { ...AUTOMATON, half: 0.36 }, s => { s.disc(0.19, 0.18, { z: 0.25, rise: 0.4, edge: 0.15, of: 'bronze' }); s.box(0.06, 0.16, 0.03, { x: 0.10, on: true, rise: 0.08, edge: 0.04, of: 'gold' }); }),
    bolt: part('idol bolt', { ...AUTOMATON, half: 0.95 }, s => { // the thunderbolt it carries
        s.limb(0.62, 0.02, 0.10, { x: -0.86, y: 0.10, turn: -0.10, z: 0.5, rise: 0.3, edge: 0.08, form: 'flat', of: 'bolt' });
        s.limb(0.50, 0.10, 0.10, { x: -0.26, y: 0.04, turn: 0.30, z: 0.5, rise: 0.3, edge: 0.08, form: 'flat', of: 'gold' });
        s.limb(0.72, 0.10, 0.01, { x: 0.20, y: 0.06, turn: -0.12, z: 0.5, rise: 0.3, edge: 0.08, form: 'flat', of: 'bolt' });
    }),
};

// ── Waker of Winds ──────────────────────────────────────────────────────────
const BIRD = { radius: 14, detail: 6 };
export const DIVER = {
    wing: part('harpy wing', { ...BIRD, half: 1.35 }, s => { // root on the left, feathers point back (−y)
        for (const [x, l, a] of [[0.62, 0.78, -1.05], [0.36, 0.86, -1.25], [0.08, 0.84, -1.45], [-0.20, 0.74, -1.6], [-0.48, 0.60, -1.7]]) s.limb(l, 0.15, 0.05, { x, y: 0.16, turn: a, z: 0.1, rise: 0.15, edge: 0.09, of: 'plume' });
        s.limb(1.60, 0.20, 0.10, { x: -0.88, y: 0.04, turn: 0.10, z: 0.25, rise: 0.3, edge: 0.14, of: 'plume' });
        s.limb(1.30, 0.05, 0.02, { x: -0.70, y: 0.12, turn: 0.09, on: true, rise: 0.10, edge: 0.04, of: 'paper' });
    }),
    tail: part('harpy tail', { ...BIRD, half: 0.7 }, s => { for (const a of [-0.4, 0, 0.4]) s.limb(0.72, 0.10, 0.09, { x: 0.40, turn: Math.PI + a, z: 0.05, rise: 0.2, edge: 0.08, of: 'plume' }); }),
    body: part('harpy body', { ...BIRD, half: 1.15 }, s => {
        s.disc(0.62, 0.40, { x: -0.10, z: 0.2, rise: 0.5, edge: 0.36, of: 'plume' });
        s.disc(0.34, 0.33, { x: 0.46, z: 0.4, rise: 0.45, edge: 0.28, of: 'mask' });
        s.limb(0.36, 0.15, 0.015, { x: 0.68, z: 0.5, rise: 0.35, edge: 0.1, of: 'gold' });                                            // beak
        s.limb(0.17, 0.045, 0.015, { x: 0.50, y: 0.10, both: true, turn: 0.75, on: true, rise: -0.06, edge: 0.03, of: 'ember' });
        for (const a of [2.5, 2.9]) s.limb(0.44, 0.09, 0.01, { x: 0.32, y: 0.10, both: true, turn: a, z: 0.6, rise: 0.3, edge: 0.06, of: 'plume' }); // crest
        for (const [x, y] of [[-0.05, 0.12], [-0.30, 0.16], [-0.18, 0], [-0.46, 0]]) s.disc(0.09, 0.07, { x, y, both: y > 0, on: true, rise: 0.06, edge: 0.06, of: 'paper' });
    }),
};

const DRONE = { radius: 18, detail: 6 };
export const ROTORS = {
    hull: part('drone hull', { ...DRONE, half: 1.3 }, s => {
        s.limb(1.02, 0.10, 0.07, { turn: Math.PI / 4, both: true, z: 0.2, rise: 0.3, edge: 0.08, of: 'iron' });
        s.limb(1.02, 0.10, 0.07, { turn: Math.PI * 0.75, both: true, z: 0.2, rise: 0.3, edge: 0.08, of: 'iron' });
        for (const [x, y] of [[0.74, 0.74], [-0.74, 0.74]]) { s.disc(0.16, 0.16, { x, y, both: true, z: 0.25, rise: 0.35, edge: 0.08, of: 'steel' }); }
        s.poly(0.62, 8, { turn: Math.PI / 8, z: 0.2, rise: 0.45, edge: 0.2, of: 'steel' });
        s.poly(0.40, 8, { turn: Math.PI / 8, on: true, rise: 0.10, edge: 0.06, form: 'flat', of: 'casing' });
        s.disc(0.17, 0.17, { on: true, rise: 0.10, edge: 0.10, of: 'spectre' });
        s.box(0.05, 0.28, 0.03, { x: -0.44, on: true, rise: -0.10, edge: 0.03, of: 'dark' });
    }),
    eye: part('drone eye', { ...DRONE, half: 0.42 }, s => { s.box(0.18, 0.24, 0.08, { z: 0.4, rise: 0.4, edge: 0.1, of: 'iron' }); s.disc(0.08, 0.15, { x: 0.12, on: true, rise: 0.06, edge: 0.06, of: 'ember' }); }),
    rotor: part('drone rotor', { ...DRONE, half: 0.6 }, s => { s.limb(1.06, 0.06, 0.06, { x: -0.53, z: 0.7, rise: 0.2, edge: 0.06, form: 'flat', of: 'mirror' }); s.disc(0.10, 0.10, { z: 0.8, rise: 0.2, edge: 0.06, of: 'brass' }); }),
};

const RAY = { radius: 26 };
export const MANTA = {
    wing: part('manta wing', { ...RAY, half: 1.05 }, s => { // left half of the glider; y outwards
        s.limb(0.92, 0.52, 0.06, { x: 0.06, y: -0.50, turn: 1.95, z: 0.1, rise: 0.3, edge: 0.32, of: 'manta' });
        s.limb(0.80, 0.03, 0.01, { x: 0.12, y: -0.40, turn: 1.9, on: true, rise: 0.06, edge: 0.03, of: 'spectre' });
        for (const [x, y] of [[-0.06, 0.02], [-0.16, 0.24]]) s.disc(0.05, 0.05, { x, y, on: true, rise: 0.05, edge: 0.04, of: 'spectre' });
    }),
    body: part('manta body', { ...RAY, half: 0.95 }, s => {
        s.limb(0.26, 0.10, 0.03, { x: 0.52, y: 0.22, both: true, turn: 0.1, z: 0.1, rise: 0.25, edge: 0.08, of: 'manta' });               // horns at the mouth
        s.disc(0.66, 0.42, { x: -0.02, z: 0.15, rise: 0.45, edge: 0.4, of: 'manta' });
        s.limb(0.50, 0.12, 0.03, { x: -0.40, turn: Math.PI, z: 0.15, rise: 0.25, edge: 0.1, of: 'manta' });
        s.limb(0.86, 0.04, 0.02, { x: 0.36, turn: Math.PI, on: true, rise: 0.08, edge: 0.03, of: 'spectre' });
        s.limb(0.13, 0.04, 0.015, { x: 0.40, y: 0.20, both: true, turn: 0.6, on: true, rise: 0.05, edge: 0.03, of: 'ember' });
    }),
    tail: part('manta tail', { ...RAY, half: 1.0, detail: 3 }, s => s.limb(1.80, 0.015, 0.075, { x: -0.92, z: 0.1, rise: 0.2, edge: 0.06, of: 'manta' })),
};

// ── Champions of Chaos ──────────────────────────────────────────────────────
const HOLLOW = { radius: 24 };
/** VOID_WALKER: armour without anybody in it. */
export const HUSK = {
    core: part('husk core', { ...HOLLOW, half: 0.95 }, s => {
        for (const a of [2.2, 2.7, 3.14, 3.6, 4.1]) s.limb(0.62, 0.17, 0.01, { x: 0.24 * Math.cos(a), y: 0.24 * Math.sin(a), turn: a, z: 0, rise: 0.2, edge: 0.14, of: 'dark' });
        s.disc(0.62, 0.66, { z: 0.05, rise: 0.2, edge: 0.4, of: 'dark' });
        s.disc(0.20, 0.22, { x: -0.04, on: true, rise: 0.05, edge: 0.2, of: 'rift' });
    }),
    shoulder: part('husk shoulder', { ...HOLLOW, half: 0.62 }, s => {
        s.poly(0.40, 5, { turn: 0.3, z: 0.3, rise: 0.4, edge: 0.2, of: 'voidplate' });
        s.limb(0.46, 0.12, 0.01, { x: 0.02, y: 0.10, turn: 1.9, z: 0.5, rise: 0.3, edge: 0.09, of: 'voidplate' });
        s.limb(0.42, 0.03, 0.02, { x: -0.20, y: -0.14, turn: 0.3, on: true, rise: -0.1, edge: 0.03, of: 'rift' });
    }),
    chest: part('husk chest', { ...HOLLOW, half: 0.55 }, s => { s.box(0.16, 0.34, 0.08, { z: 0.35, rise: 0.4, edge: 0.13, of: 'voidplate' }); s.limb(0.26, 0.03, 0.02, { x: 0.02, y: -0.13, turn: Math.PI / 2, on: true, rise: -0.1, edge: 0.03, of: 'rift' }); }),
    helm: part('husk helm', { ...HOLLOW, half: 0.72 }, s => {
        s.limb(0.48, 0.09, 0.01, { x: 0.02, y: 0.24, both: true, turn: 2.6, z: 0.6, rise: 0.3, edge: 0.07, of: 'voidplate' });              // horns
        s.disc(0.34, 0.33, { z: 0.55, rise: 0.42, edge: 0.28, of: 'voidplate' });
        s.box(0.05, 0.22, 0.03, { x: 0.20, on: true, rise: -0.2, edge: 0.04, of: 'dark' });
        s.box(0.028, 0.18, 0.02, { x: 0.205, on: true, rise: 0.12, edge: 0.03, of: 'rift' });
        s.limb(0.42, 0.04, 0.02, { x: 0.10, turn: Math.PI, on: true, rise: 0.10, edge: 0.03, of: 'voidplate' });
    }),
};

const BROKEN = { radius: 17, detail: 6 };
/** GLITCH: a picture that failed to load. */
export const ERROR = {
    block: part('error block', { ...BROKEN, half: 0.6 }, s => {
        s.box(0.44, 0.44, 0.03, { z: 0.2, rise: 0.5, edge: 0.06, form: 'flat', of: 'ink' });
        for (const [x, y, w, h] of [[-0.24, 0.24, 0.13, 0.06], [0.16, -0.26, 0.20, 0.05], [0.26, 0.10, 0.08, 0.10]]) s.box(w, h, 0.01, { x, y, on: true, rise: 0.05, edge: 0.02, form: 'flat', of: 'magenta' });
        s.box(0.10, 0.035, 0.01, { x: -0.10, y: -0.04, on: true, rise: 0.05, edge: 0.02, form: 'flat', of: 'cyan' });
    }),
    pink: part('error pink', { ...BROKEN, half: 0.4 }, s => s.box(0.27, 0.27, 0.02, { z: 0.35, rise: 0.4, edge: 0.05, form: 'flat', of: 'magenta' })),
    blue: part('error blue', { ...BROKEN, half: 0.4 }, s => s.box(0.27, 0.17, 0.02, { z: 0.3, rise: 0.4, edge: 0.05, form: 'flat', of: 'cyan' })),
    face: part('error face', { ...BROKEN, half: 0.5 }, s => { // two missing pixels and a bar
        s.box(0.32, 0.36, 0.02, { z: 0.5, rise: 0.4, edge: 0.05, form: 'flat', of: 'ink' });
        s.box(0.06, 0.09, 0.01, { x: 0.12, y: 0.17, ...EYES, rise: 0.05, edge: 0.02, form: 'flat', of: 'white' });
        s.box(0.05, 0.22, 0.01, { x: -0.12, on: true, rise: 0.05, edge: 0.02, form: 'flat', of: 'magenta' });
    }),
};

const MAGE = { radius: 25 };
/** ENTROPY_MAGE: its robe comes apart at the hem. */
export const UNMAKER = {
    robe: part('unmaker robe', { ...MAGE, half: 1.15 }, s => {
        for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9 + 0.2, l = [0.52, 0.34, 0.46][i % 3]; s.limb(l, 0.30, 0.03, { x: 0.52 * Math.cos(a), y: 0.52 * Math.sin(a), turn: a + 0.35, z: 0, rise: 0.25, edge: 0.2, of: 'chaos', melt: 0.03 }); }
        s.disc(0.66, 0.66, { z: 0.05, rise: 0.5, edge: 0.55, of: 'chaos', melt: 0.05 });
        s.bow(0.52, 2.8, 0.045, { on: true, rise: -0.1, edge: 0.03, of: 'rift' });
        s.poly(0.42, 7, { x: -0.02, z: 0.45, rise: 0.3, edge: 0.2, of: 'voidplate' });
    }),
    head: part('unmaker head', { ...MAGE, half: 0.7 }, s => { // one eye in a cowl with three points
        for (const [a, l] of [[2.45, 0.44], [Math.PI, 0.50], [-2.45, 0.44]]) s.limb(l, 0.16, 0.01, { x: 0.14 * Math.cos(a), y: 0.14 * Math.sin(a), turn: a, z: 0.6, rise: 0.3, edge: 0.12, of: 'chaos' });
        s.disc(0.33, 0.33, { x: 0.04, z: 0.6, rise: 0.4, edge: 0.26, of: 'chaos' });
        s.disc(0.21, 0.23, { x: 0.14, on: true, rise: -0.3, edge: 0.08, of: 'dark' });
        s.disc(0.13, 0.10, { x: 0.16, on: true, rise: 0.2, edge: 0.08, of: 'rift' });
        s.disc(0.03, 0.075, { x: 0.18, on: true, rise: 0.04, edge: 0.02, of: 'dark' });
    }),
    orb: part('unmaker orb', { ...MAGE, half: 0.46 }, s => { s.disc(0.34, 0.34, { z: 0.5, rise: 0.5, edge: 0.32, of: 'amethyst' }); s.disc(0.17, 0.17, { on: true, rise: 0.06, edge: 0.16, of: 'rift' }); s.bow(0.29, 1.4, 0.04, { turn: 2.4, on: true, rise: 0.08, edge: 0.03, of: 'gold' }); }),
    scrap: part('unmaker scrap', { ...MAGE, half: 0.3 }, s => s.poly(0.20, 3, { z: 0.2, rise: 0.25, edge: 0.08, of: 'chaos' })),
};
