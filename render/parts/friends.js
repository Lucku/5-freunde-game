// friends.js — the heroes. All friends wear one suit: the helmet of the title
// pictures (one visor from side to side), plates, gloves, boots, each in their own
// colour and material. What makes each one known from above is their own piece on
// the back and shoulders, and what they hold. How they move: render/poses/heroes.js.

import { part } from './part.js';

const HERO = { radius: 20, detail: 6 };
const { PI, cos, sin } = Math;

/** Dome with a ridge, one dark visor, below it two jaw plates with a slit between them (images/title.png). */
export const helmet = (name, shell, edge, glass = 'glass', more = null) => part(`${name} head`, { ...HERO, half: more ? 1.0 : 0.8 }, s => {
    s.disc(0.58, 0.46, { x: -0.02, z: 0.04, rise: 0.06, edge: 0.1, of: 'dark' });                                             // keeps it apart from the cape
    s.box(0.13, 0.08, 0.03, { x: 0.52, z: 0.04, rise: 0.08, edge: 0.05, of: 'dark' });
    s.disc(0.38, 0.38, { x: 0.08, z: 0.44, rise: 0.10, edge: 0.2, of: glass });                                              // one slit from cheek to cheek
    s.poly(0.225, 4, { x: 0.52, y: 0.172, turn: PI / 4 + 0.16, both: true, z: 0.30, rise: 0.24, edge: 0.06, of: shell });    // jaw, …
    s.poly(0.150, 4, { x: 0.535, y: 0.172, turn: PI / 4 + 0.16, both: true, on: true, rise: -0.14, edge: 0.10, form: 'flat' }); // … hollowed
    s.box(0.22, 0.055, 0.03, { x: 0.21, y: 0.395, turn: -0.24, both: true, z: 0.42, rise: 0.28, edge: 0.05, of: shell });     // cheeks
    s.disc(0.36, 0.41, { x: -0.17, z: 0.42, rise: 0.36, edge: 0.3, of: shell });
    s.disc(0.35, 0.33, { x: -0.17, z: 0.62, rise: 0.36, edge: 0.33, form: 'flat', of: shell, melt: 0.03 });                  // two slopes up to the ridge
    s.bow(0.365, 1.0, 0.026, { x: -0.17, on: true, rise: 0.08, edge: 0.03, of: edge });                                      // brow
    s.limb(0.71, 0.026, 0.045, { x: -0.50, on: true, rise: 0.09, edge: 0.03, of: edge });                                    // ridge
    s.limb(0.17, 0.020, 0.020, { x: 0.03, y: 0.10, turn: 1.75, both: true, on: true, rise: -0.10, edge: 0.02, of: 'dark' }); // engraved panels
    s.limb(0.33, 0.020, 0.012, { x: 0.00, y: 0.265, turn: PI - 0.06, both: true, on: true, rise: -0.10, edge: 0.02, of: 'dark' });
    s.box(0.10, 0.045, 0.03, { x: -0.15, y: 0.42, both: true, z: 0.5, rise: 0.2, edge: 0.05, of: edge });                    // ears
    more?.(s);
});

/** A hood of cloth over the back of the helmet. */
const cowl = (cloth, trim) => s => {
    s.bow(0.42, 1.75, 0.19, { x: -0.15, turn: PI, z: 0.58, rise: 0.36, edge: 0.16, of: cloth });                          // open in front, over ridge and brow
    s.bow(0.30, 1.7, 0.04, { x: -0.15, turn: PI, on: true, rise: 0.08, edge: 0.04, of: trim });
    s.limb(0.34, 0.20, 0.01, { x: -0.52, turn: PI, z: 0.55, rise: 0.30, edge: 0.14, of: cloth, melt: 0.06 });                // its tip hangs back
    for (const y of [-0.16, 0.16]) s.limb(0.34, 0.03, 0.02, { x: -0.44, y: y * 1.5, turn: PI - y * 3, on: true, rise: -0.10, edge: 0.05 });
};

/** The plates: chest, shoulders, collar. `more` adds what is their own. */
const torso = (name, { plate, trim, pads = 6, wide = 1, pad = 0.37 }, more) => part(`${name} torso`, { ...HERO, half: 1.4 }, s => {
    s.disc(0.44, 0.70 * wide, { x: -0.06, z: 0.1, rise: 0.4, edge: 0.4, of: plate, melt: 0.05 });
    if (pads) s.poly(pad, pads, { x: -0.04, y: 0.66 * wide, turn: 0.4, both: true, z: 0.25, rise: 0.42, edge: pad * 0.65, of: plate, melt: 0.03 });
    s.box(0.10, 0.20, 0.05, { x: 0.28, z: 0.3, rise: 0.25, edge: 0.08, of: trim });
    more?.(s);
});

const arm = (name, sleeve, band) => part(`${name} arm`, { ...HERO, half: 0.62 }, s => { s.limb(0.56, 0.17, 0.13, { x: -0.28, z: 0.2, rise: 0.3, edge: 0.15, of: sleeve }); s.box(0.10, 0.16, 0.05, { x: 0.12, on: true, rise: 0.1, edge: 0.05, of: band }); });
const hand = (name, glove, fingers, long = 1, more = null) => part(`${name} hand`, { ...HERO, half: more ? 1.25 : 0.5 }, s => {
    more?.(s);
    for (const a of [-0.45, 0, 0.45]) s.limb(0.16 * long, 0.055, 0.03 / long, { x: 0.10, y: a * 0.2, turn: a, z: 0.25, rise: 0.25, edge: 0.05, of: fingers });
    s.disc(0.19, 0.17, { z: 0.25, rise: 0.4, edge: 0.16, of: glove });
});
const foot = (name, boot) => part(`${name} foot`, { ...HERO, half: 0.45 }, s => s.disc(0.25, 0.14, { z: 0, rise: 0.3, edge: 0.12, of: boot }));

/** One cloth, bent along a chain (rigs.js). `tongues`: [y, length] of its ragged end. */
const RAGGED = [[-0.50, 0.42], [-0.30, 0.62], [-0.08, 0.50], [0.14, 0.66], [0.36, 0.48], [0.52, 0.36]];
const cape = (name, cloth, hem, line, { clasp = 'brass', wide = 1, tongues = RAGGED, thick = 0.15, half = 1.07 } = {}) => part(`${name} cape`, { ...HERO, half }, s => {
    s.limb(1.02, 0.36 * wide, 0.58 * wide, { x: 0.66, turn: PI, z: 0.03, rise: 0.17, edge: 0.10, of: cloth });
    for (const [y, l] of tongues) s.limb(l, thick * wide, 0.02, { x: -0.38, y: y * wide, turn: PI - y * 0.35, z: 0.03, rise: 0.15, edge: 0.09 * wide, of: hem, melt: 0.03 });
    for (const [y, k] of [[-0.36, 0.30], [-0.17, 0.14], [0.02, -0.02], [0.20, -0.17], [0.37, -0.30]]) s.limb(1.12, 0.045, 0.075, { x: 0.74, y: y * 0.55 * wide, turn: PI + k * 0.5 * wide, on: true, rise: 0.13, edge: 0.07 });
    if (line) for (const y of [-0.40, -0.12, 0.10, 0.42]) s.limb(0.30, 0.03, 0.01, { x: -0.55, y: y * wide, turn: PI - y * 0.4, on: true, rise: 0.02, edge: 0.03, of: line });
    if (clasp) s.box(0.10, 0.36 * wide, 0.08, { x: 0.86, z: 0.1, rise: 0.25, edge: 0.09, of: clasp });
});
const NARROW = [[-0.12, 0.62], [0.14, 0.50]], TAILS = [[-0.42, 0.66], [0.42, 0.66]];

/** What all friends have, in the colours of one. */
const suit = (name, { plate, trim, sleeve = trim, glove = plate, fingers = trim, boot = trim, more, helm, long, holds, ...body }) => ({
    torso: torso(name, { plate, trim, ...body }, more),
    head: helmet(name, `${name}Helm`, `${name}Edge`, 'glass', helm),
    arm: arm(name, sleeve, plate),
    hand: hand(name, glove, fingers, long, holds),
    foot: foot(name, boot),
});

/** A piece of its own that goes with the suit. */
const piece = (name, half, build, more = {}) => part(name, { ...HERO, half, ...more }, build);
const around = (n, f) => { for (let i = 0; i < n; i++) f(i * 2 * PI / n, i); };

// ── The base game ───────────────────────────────────────────────────────────

export const WATER = {
    ...suit('water', { plate: 'tide', trim: 'waterEdge', sleeve: 'tide', fingers: 'tide', boot: 'tide', pads: 0, more(s) {
        s.disc(0.38, 0.36, { x: -0.04, y: 0.66, both: true, z: 0.25, rise: 0.42, edge: 0.3, of: 'tide' });                            // shells on the shoulders
        for (const r of [0.14, 0.26]) s.bow(r, 1.7, 0.05, { x: -0.10, y: 0.72, both: true, turn: 1.3, on: true, rise: 0.09, edge: 0.04, of: 'waterEdge' });
        for (const [y, a, l] of [[0.96, 2.2, 0.34], [0.84, 2.7, 0.40]]) s.limb(l, 0.10, 0.01, { x: -0.16, y, turn: a, both: true, z: 0.2, rise: 0.25, edge: 0.07, of: 'waterEdge' }); // fins
    } }),
    cape: cape('water', 'stream', 'stream', null, { clasp: null, wide: 0.66, tongues: [[-0.44, 0.60], [0.02, 0.66], [0.46, 0.54]], thick: 0.20 }),
    /** Part of a ring of water. Several of them run along the arm. */
    coil: piece('water coil', 0.45, s => { s.bow(0.27, 1.75, 0.12, { x: -0.02, z: 0.5, rise: 0.3, edge: 0.06, of: 'stream' }); s.bow(0.29, 1.2, 0.035, { x: -0.02, on: true, rise: 0.08, edge: 0.03, of: 'waterEdge' }); }),
};

export const ICE = {
    ...suit('ice', { plate: 'frostplate', trim: 'iceEdge', sleeve: 'frostplate', fingers: 'ice', boot: 'frostplate', pads: 5, more(s) {
        for (const [x, y, a, l] of [[0.04, 0.78, 1.25, 0.52], [-0.12, 0.80, 1.85, 0.62], [-0.26, 0.66, 2.45, 0.56], [-0.34, 0.40, 2.85, 0.44]]) s.limb(l, 0.13, 0.004, { x, y, turn: a, both: true, z: 0.4, rise: 0.45, edge: 0.09, of: 'ice' }); // clear shards
        s.poly(0.20, 6, { x: -0.06, y: 0.68, both: true, on: true, rise: 0.12, edge: 0.08, form: 'flat', of: 'ice' });
    }, holds(s) { s.limb(0.86, 0.085, 0.004, { x: 0.14, z: 0.35, rise: 0.4, edge: 0.07, of: 'ice' }); s.poly(0.13, 4, { x: 0.16, z: 0.35, rise: 0.4, edge: 0.07, of: 'ice' }); } }),
};

export const PLANT = {
    ...suit('plant', { plate: 'bark', trim: 'plantEdge', sleeve: 'bark', fingers: 'bark', boot: 'bark', pads: 0, more(s) { // a mantle of leaves
        for (const [x, y, a, l, of] of [[0.16, 0.62, 0.9, 0.56, 'fern'], [0.02, 0.72, 1.45, 0.60, 'moss'], [-0.14, 0.70, 2.0, 0.62, 'fern'], [-0.30, 0.54, 2.5, 0.60, 'moss'], [-0.38, 0.28, 2.85, 0.56, 'fern']]) {
            s.limb(l * 0.5, 0.07, 0.17, { x, y, turn: a, both: true, z: 0.35, rise: 0.25, edge: 0.10, of });
            s.limb(l * 0.55, 0.17, 0.005, { x: x + cos(a) * l * 0.5, y: y + sin(a) * l * 0.5, turn: a, both: true, z: 0.35, rise: 0.25, edge: 0.10, of });
        }
        for (const [y, a] of [[0.72, 1.45], [0.54, 2.5]]) s.limb(0.5, 0.02, 0.01, { x: y === 0.72 ? 0.02 : -0.30, y, turn: a, both: true, on: true, rise: 0.05, edge: 0.02, of: 'plantEdge' });
        s.disc(0.13, 0.13, { x: 0.06, y: 0.50, both: true, z: 0.55, rise: 0.25, edge: 0.10, of: 'plantHelm' });
    } }),
    cape: cape('plant', 'moss', 'fern', 'plantEdge', { clasp: null, wide: 0.72, tongues: [[-0.52, 0.42], [-0.26, 0.62], [0.02, 0.50], [0.28, 0.64], [0.52, 0.44]] }),
    vine: piece('plant vine', 0.55, s => { // around the right arm
        for (const [x, a] of [[-0.26, 0.5], [-0.02, 0.5], [0.22, 0.5]]) s.limb(0.44, 0.07, 0.05, { x: x - 0.12, y: -0.20, turn: 1.2, z: 0.4, rise: 0.25, edge: 0.06, of: a ? 'plantHelm' : 'moss' });
        for (const [x, y, a] of [[-0.20, 0.22, 1.9], [0.06, -0.22, -1.0], [0.28, 0.20, 1.0]]) s.limb(0.20, 0.08, 0.004, { x, y, turn: a, z: 0.45, rise: 0.25, edge: 0.05, of: 'fern' });
    }),
    bud: piece('plant bud', 0.4, s => { around(5, a => s.disc(0.13, 0.09, { x: cos(a) * 0.13, y: sin(a) * 0.13, turn: a, z: 0.6, rise: 0.2, edge: 0.07, of: 'blossom' })); s.disc(0.08, 0.08, { z: 0.7, rise: 0.25, edge: 0.07, of: 'pollen' }); }),
};

export const METAL = {
    ...suit('metal', { plate: 'iron', trim: 'steel', sleeve: 'iron', fingers: 'steel', boot: 'iron', pads: 0, wide: 1.06, more(s) {
        s.box(0.40, 0.34, 0.08, { x: -0.06, y: 0.74, both: true, turn: 0.10, z: 0.28, rise: 0.42, edge: 0.12, of: 'iron' });      // broad plates, one over the other
        s.box(0.28, 0.24, 0.06, { x: -0.08, y: 0.80, both: true, turn: 0.10, z: 0.46, rise: 0.40, edge: 0.09, of: 'steel' });
        for (const [x, y] of [[0.14, 0.62], [-0.27, 0.58], [0.10, 1.00], [-0.31, 0.95]]) s.disc(0.045, 0.045, { x, y, both: true, on: true, rise: 0.10, edge: 0.03, of: 'brass' });
        s.box(0.24, 0.32, 0.06, { x: -0.52, z: 0.25, rise: 0.35, edge: 0.08, of: 'iron' });                                        // the engine on the back
        for (const x of [-0.62, -0.50, -0.38]) s.box(0.025, 0.22, 0.02, { x, on: true, rise: -0.12, edge: 0.03, of: 'dark' });
    } }),
    // The gauntlet is a magnet: a horseshoe with bright poles.
    gauntlet: piece('metal gauntlet', 0.72, s => {
        s.bow(0.26, 2.15, 0.15, { x: 0.22, turn: PI, z: 0.3, rise: 0.4, edge: 0.07, of: 'metalHelm' });
        for (const y of [-0.24, 0.24]) s.box(0.14, 0.075, 0.02, { x: 0.42, y, z: 0.3, rise: 0.4, edge: 0.05, of: 'steel' });
        s.disc(0.25, 0.24, { x: -0.10, z: 0.3, rise: 0.5, edge: 0.18, of: 'iron' });
        s.box(0.07, 0.22, 0.03, { x: -0.18, on: true, rise: 0.12, edge: 0.05, of: 'brass' });
    }),
    scrap: [ // drawn in and thrown out
        piece('scrap nut', 0.3, s => { s.poly(0.20, 6, { z: 0.4, rise: 0.3, edge: 0.05, of: 'steel' }); s.disc(0.09, 0.09, { on: true, rise: -0.4, edge: 0.03, of: 'dark' }); }),
        piece('scrap plate', 0.42, s => { s.poly(0.30, 5, { stretch: 0.7, z: 0.4, rise: 0.25, edge: 0.05, form: 'flat', of: 'iron' }); s.disc(0.04, 0.04, { x: 0.12, on: true, rise: 0.1, edge: 0.03, of: 'brass' }); }),
        piece('scrap bolt', 0.36, s => { s.limb(0.42, 0.05, 0.05, { x: -0.20, z: 0.4, rise: 0.25, edge: 0.04, of: 'steel' }); s.poly(0.11, 6, { x: -0.20, z: 0.4, rise: 0.35, edge: 0.04, of: 'steel' }); }),
    ],
};

export const BLACK = {
    ...suit('black', { plate: 'nightplate', trim: 'blackEdge', sleeve: 'nightplate', fingers: 'obsidian', boot: 'nightplate', pads: 4, more(s) {
        for (const [y, a, l] of [[0.70, 2.35, 0.74], [0.90, 2.0, 0.52]]) s.limb(l, 0.13, 0.004, { x: -0.04, y, turn: a, both: true, z: 0.35, rise: 0.40, edge: 0.10, of: 'obsidian' }); // blades laid back
        s.limb(0.44, 0.03, 0.01, { x: 0.08, y: 0.62, both: true, turn: 2.2, on: true, rise: 0.08, edge: 0.03, of: 'blackEdge' });
    } }),
    cape: cape('black', 'nightcloth', 'nightcloth', 'rift', { clasp: 'blackEdge', tongues: [[-0.56, 0.40], [-0.38, 0.66], [-0.16, 0.44], [0.06, 0.66], [0.28, 0.46], [0.50, 0.56]], thick: 0.12 }),
};

// ── The evil ones: they look like nobody else ───────────────────────────────

export const GOBLIN_LORD = {
    glider: part('goblin glider', { radius: 30, detail: 4, half: 1.9 }, s => { // a bat of steel; he stands on it
        s.limb(1.50, 0.46, 0.04, { x: 0.10, y: 0.14, turn: 1.95, both: true, z: 0.0, rise: 0.22, edge: 0.16, of: 'iron' });
        for (const a of [1.35, 1.70, 2.05]) s.limb(1.42, 0.05, 0.02, { x: 0.12, y: 0.16, turn: a + 0.2, both: true, on: true, rise: 0.10, edge: 0.04, of: 'brass' });
        s.disc(0.78, 0.36, { x: 0.10, z: 0.05, rise: 0.25, edge: 0.2, of: 'iron' });
        s.limb(0.50, 0.14, 0.01, { x: 0.78, y: 0.12, both: true, turn: 0.18, z: 0.05, rise: 0.25, edge: 0.09, of: 'gold' });
        s.disc(0.12, 0.12, { x: -0.72, y: 0.20, both: true, z: 0.1, rise: 0.2, edge: 0.05, of: 'dark' });
    }),
    torso: part('goblin torso', { radius: 30, detail: 5, half: 1.25 }, s => {
        s.disc(0.42, 0.62, { x: -0.06, z: 0.2, rise: 0.4, edge: 0.36, of: 'plantHelm' });
        s.poly(0.34, 6, { x: -0.04, y: 0.62, both: true, turn: 0.4, z: 0.3, rise: 0.42, edge: 0.2, of: 'plantHelm' });
        for (const [x, y, a] of [[0.10, 0.82, 1.1], [-0.10, 0.88, 1.7], [-0.28, 0.76, 2.4]]) s.limb(0.36, 0.09, 0.004, { x, y, turn: a, both: true, z: 0.5, rise: 0.35, edge: 0.07, of: 'gold' }); // spikes
        s.limb(1.06, 0.06, 0.06, { x: -0.30, y: -0.52, turn: 1.25, on: true, rise: 0.08, edge: 0.04, of: 'leather' });               // strap of the satchel
        s.disc(0.26, 0.24, { x: -0.42, y: 0.44, z: 0.45, rise: 0.35, edge: 0.18, of: 'leather' });
        s.disc(0.05, 0.05, { x: -0.30, y: 0.40, on: true, rise: 0.08, edge: 0.03, of: 'gold' });
    }),
    head: part('goblin head', { radius: 30, detail: 6, half: 1.05 }, s => { // the grin points forwards
        s.limb(0.76, 0.19, 0.004, { x: 0.02, y: 0.26, turn: 1.80, both: true, z: 0.4, rise: 0.25, edge: 0.11, of: 'goblin' });        // long ears, laid back
        s.limb(0.50, 0.08, 0.004, { x: 0.00, y: 0.36, turn: 1.80, both: true, on: true, rise: -0.10, edge: 0.05, of: 'toad' });
        s.disc(0.46, 0.40, { x: 0.02, z: 0.45, rise: 0.42, edge: 0.36, of: 'goblin' });
        s.disc(0.20, 0.27, { x: 0.36, z: 0.42, rise: 0.30, edge: 0.18, of: 'goblin', melt: 0.06 });                                      // chin
        s.limb(0.27, 0.10, 0.03, { x: 0.40, z: 0.62, rise: 0.36, edge: 0.08, of: 'goblin', melt: 0.03 });                                // nose
        s.bow(0.27, 1.25, 0.10, { x: 0.18, on: true, rise: -0.20, edge: 0.04, of: 'dark' });                                             // the grin …
        for (const a of [-0.95, -0.55, 0.55, 0.95]) s.poly(0.055, 3, { x: 0.18 + 0.27 * cos(a), y: 0.27 * sin(a), turn: a + PI, on: true, rise: 0.26, edge: 0.04, of: 'bone' }); // … and its teeth
        s.disc(0.10, 0.075, { x: 0.20, y: 0.17, both: true, turn: -0.5, on: true, rise: 0.10, edge: 0.05, of: 'hot' });                // eyes
        s.limb(0.24, 0.05, 0.02, { x: 0.18, y: 0.08, both: true, turn: 1.15, on: true, rise: 0.14, edge: 0.04, of: 'toad' });         // brows
        s.limb(0.50, 0.03, 0.02, { x: 0.14, turn: PI, on: true, rise: -0.10, edge: 0.04 });
    }),
    arm: part('goblin arm', { radius: 30, detail: 4, half: 0.62 }, s => { s.limb(0.56, 0.15, 0.11, { x: -0.28, z: 0.2, rise: 0.3, edge: 0.13, of: 'plantHelm' }); s.box(0.10, 0.14, 0.04, { x: 0.12, on: true, rise: 0.1, edge: 0.05, of: 'gold' }); }),
    hand: part('goblin hand', { radius: 30, detail: 5, half: 0.5 }, s => {
        for (const a of [-0.6, 0, 0.6]) s.limb(0.30, 0.06, 0.005, { x: 0.08, y: a * 0.2, turn: a, z: 0.25, rise: 0.25, edge: 0.05, of: 'horn' });
        s.disc(0.18, 0.16, { z: 0.25, rise: 0.4, edge: 0.15, of: 'goblin' });
    }),
    pumpkin: part('goblin pumpkin', { radius: 30, detail: 6, half: 0.5 }, s => {
        for (const a of [0, 0.7, 1.4, 2.1, 2.8]) s.disc(0.34, 0.15, { turn: a, z: 0.3, rise: 0.4, edge: 0.14, of: 'copper', melt: 0.02 });
        s.limb(0.20, 0.06, 0.03, { turn: 0.5, z: 0.75, rise: 0.25, edge: 0.05, of: 'moss' });
        for (const y of [0.13, -0.13]) s.poly(0.08, 3, { x: 0.18, y, turn: PI, on: true, rise: -0.05, edge: 0.03, of: 'amber' });
    }),
};

export const MASK_LORD = {
    torso: part('makuta torso', { radius: 34, detail: 5, half: 1.45 }, s => {
        s.disc(0.44, 0.64, { x: -0.08, z: 0.1, rise: 0.4, edge: 0.4, of: 'nightplate' });
        s.poly(0.36, 6, { x: -0.06, y: 0.66, both: true, turn: 0.2, z: 0.25, rise: 0.44, edge: 0.22, of: 'nightplate' });
        for (const [x, y, a, l] of [[0.16, 0.80, 1.0, 0.44], [-0.02, 0.90, 1.5, 0.52], [-0.20, 0.86, 2.0, 0.52], [-0.34, 0.68, 2.5, 0.44]]) s.limb(l, 0.10, 0.004, { x, y, turn: a, both: true, z: 0.5, rise: 0.4, edge: 0.08, of: 'horn' }); // spikes
        s.bow(0.42, 0.9, 0.06, { x: -0.06, on: true, rise: 0.10, edge: 0.05, of: 'copper' });
    }),
    head: part('makuta head', { radius: 34, detail: 6, half: 0.95 }, s => { // a skull in a hood
        s.disc(0.50, 0.48, { x: -0.16, z: 0.35, rise: 0.40, edge: 0.4, of: 'umber' });
        s.limb(0.50, 0.24, 0.02, { x: -0.40, turn: PI, z: 0.35, rise: 0.3, edge: 0.16, of: 'umber', melt: 0.06 });
        s.disc(0.31, 0.30, { x: 0.12, on: true, rise: -0.30, edge: 0.12, of: 'dark' });
        s.disc(0.27, 0.24, { x: 0.16, z: 0.45, rise: 0.35, edge: 0.2, of: 'bone' });
        s.box(0.14, 0.12, 0.05, { x: 0.40, z: 0.35, rise: 0.30, edge: 0.07, of: 'bone', melt: 0.03 });
        for (const y of [-0.06, 0, 0.06]) s.limb(0.13, 0.013, 0.013, { x: 0.41, y, on: true, rise: -0.12, edge: 0.02, of: 'dark' });     // teeth
        s.disc(0.105, 0.085, { x: 0.23, y: 0.115, both: true, turn: 0.4, on: true, rise: -0.16, edge: 0.04, of: 'dark' });
        s.disc(0.055, 0.050, { x: 0.24, y: 0.115, both: true, on: true, rise: 0.10, edge: 0.04, of: 'ember' });
        s.poly(0.04, 3, { x: 0.33, turn: PI, on: true, rise: -0.1, edge: 0.02, of: 'dark' });
        s.bow(0.34, 1.5, 0.05, { x: 0.08, z: 0.62, rise: 0.22, edge: 0.05, turn: PI, of: 'copper' });
        s.limb(0.54, 0.05, 0.03, { x: -0.10, turn: PI, on: true, rise: 0.10, edge: 0.06 });
    }),
    arm: part('makuta arm', { radius: 34, detail: 4, half: 0.62 }, s => { s.limb(0.56, 0.18, 0.12, { x: -0.28, z: 0.2, rise: 0.3, edge: 0.15, of: 'umber' }); s.box(0.10, 0.15, 0.04, { x: 0.12, on: true, rise: 0.1, edge: 0.05, of: 'copper' }); }),
    hand: part('makuta hand', { radius: 34, detail: 5, half: 0.6 }, s => {
        for (const a of [-0.55, -0.15, 0.25, 0.65]) s.limb(0.36, 0.05, 0.004, { x: 0.10, y: a * 0.22, turn: a, z: 0.25, rise: 0.25, edge: 0.04, of: 'bone' });
        s.disc(0.18, 0.17, { z: 0.25, rise: 0.4, edge: 0.15, of: 'nightplate' });
    }),
    cape: part('makuta cape', { radius: 34, detail: 4, half: 1.07 }, s => {
        s.limb(1.02, 0.40, 0.56, { x: 0.66, turn: PI, z: 0.03, rise: 0.17, edge: 0.10, of: 'nightcloth' });
        for (const [y, l] of [[-0.54, 0.52], [-0.30, 0.70], [-0.04, 0.56], [0.22, 0.70], [0.48, 0.56]]) s.limb(l, 0.14, 0.004, { x: -0.36, y, turn: PI - y * 0.3, z: 0.03, rise: 0.15, edge: 0.09, of: 'nightcloth', melt: 0.03 });
        for (const y of [-0.34, -0.12, 0.12, 0.34]) s.limb(1.2, 0.05, 0.07, { x: 0.72, y: y * 0.6, turn: PI - y * 0.4, on: true, rise: 0.13, edge: 0.07 });
        for (const y of [-0.42, 0.02, 0.40]) s.limb(0.36, 0.03, 0.01, { x: -0.56, y, turn: PI - y * 0.4, on: true, rise: 0.02, edge: 0.03, of: 'rift' });
    }),
};

// ── DLC ─────────────────────────────────────────────────────────────────────

export const EARTH = {
    ...suit('earth', { plate: 'rockplate', trim: 'boulder', sleeve: 'boulder', fingers: 'boulder', boot: 'boulder', pads: 5, pad: 0.42, more(s) {
        for (const [x, y, r] of [[-0.40, 0.30, 0.20], [-0.46, -0.24, 0.24], [0.20, 0.46, 0.15]]) s.poly(r, 5, { x, y, turn: x * 9, z: 0.4, rise: 0.35, edge: r * 0.45, of: 'boulder' });
        s.poly(0.26, 5, { x: -0.10, y: 0.74, both: true, turn: 1.0, z: 0.5, rise: 0.35, edge: 0.12, of: 'boulder' });
    } }),
    /** Hangs in the air beside the shoulders. */
    slab: piece('earth slab', 0.5, s => { s.poly(0.42, 5, { stretch: 0.62, z: 0.4, rise: 0.4, edge: 0.12, of: 'boulder' }); s.limb(0.40, 0.035, 0.015, { x: -0.20, turn: 0.3, on: true, rise: -0.06, edge: 0.03, of: 'amber' }); }),
    fist: piece('earth fist', 0.55, s => { s.poly(0.34, 6, { z: 0.3, rise: 0.5, edge: 0.18, of: 'boulder' }); for (const y of [-0.17, 0, 0.17]) s.box(0.12, 0.075, 0.03, { x: 0.28, y, z: 0.3, rise: 0.4, edge: 0.05, of: 'rockplate' }); }),
    ball: piece('earth ball', 1.12, s => { // rolled up
        s.disc(1.0, 1.0, { z: 0.1, rise: 0.8, edge: 0.9, of: 'boulder' });
        for (const [x, y, r] of [[0.42, 0.30, 0.36], [-0.40, 0.42, 0.34], [-0.44, -0.36, 0.38], [0.38, -0.44, 0.33], [0, 0, 0.36]]) s.poly(r, 5, { x, y, turn: x * 7 + y, on: true, rise: 0.10, edge: 0.10, of: 'rockplate' });
        s.bow(0.72, 2.6, 0.05, { on: true, rise: -0.06, edge: 0.04, of: 'earthEdge' });
    }),
};

export const LIGHTNING = {
    ...suit('lightning', { plate: 'volt', trim: 'lightningEdge', sleeve: 'volt', fingers: 'lightningHelm', boot: 'volt', pads: 0, wide: 0.86, more(s) { // slim, two bolts on the back
        s.poly(0.28, 3, { x: -0.02, y: 0.60, both: true, turn: 1.9, z: 0.3, rise: 0.40, edge: 0.12, of: 'lightningHelm' });
        s.limb(0.46, 0.12, 0.05, { x: -0.18, y: 0.30, both: true, turn: 2.45, z: 0.3, rise: 0.35, edge: 0.06, form: 'flat', of: 'lightningHelm' });
        s.limb(0.62, 0.13, 0.004, { x: -0.42, y: 0.72, both: true, turn: 2.85, z: 0.3, rise: 0.35, edge: 0.06, form: 'flat', of: 'lightningHelm' });
        s.limb(0.36, 0.06, 0.02, { x: -0.48, y: 0.62, both: true, turn: 1.4, z: 0.3, rise: 0.35, edge: 0.05, form: 'flat', of: 'lightningHelm' });
    } }),
};

export const GRAVITY = {
    ...suit('gravity', { plate: 'nebula', trim: 'gravityEdge', sleeve: 'nebula', fingers: 'nebula', boot: 'nebula', pads: 0, wide: 0.82, more(s) {
        s.disc(0.24, 0.20, { x: -0.04, y: 0.56, both: true, z: 0.2, rise: 0.35, edge: 0.18, of: 'nebula' });
        s.bow(0.36, 0.8, 0.05, { x: -0.30, turn: PI, on: true, rise: 0.10, edge: 0.04, of: 'gravityEdge' });
    } }),
    cape: cape('gravity', 'starcloth', 'nightcloth', 'rift', { clasp: 'gravityEdge', wide: 0.72 }),
    /** Its shoulder plates float. */
    shard: piece('gravity shard', 0.48, s => { s.poly(0.38, 5, { stretch: 0.72, z: 0.4, rise: 0.45, edge: 0.13, of: 'asteroid' }); s.poly(0.18, 5, { stretch: 0.72, on: true, rise: 0.12, edge: 0.05, form: 'flat', of: 'gravityHelm' }); }),
    orb: piece('gravity orb', 0.5, s => { s.disc(0.30, 0.30, { z: 0.4, rise: 0.5, edge: 0.3, of: 'ink' }); s.bow(0.36, PI, 0.035, { z: 0.5, rise: 0.2, edge: 0.03, of: 'rift' }); }),
};

export const VOID = {
    ...suit('void', { plate: 'etched', trim: 'voidEdge', sleeve: 'etched', fingers: 'etched', boot: 'etched', pads: 4, wide: 0.92, more(s) {
        s.limb(0.56, 0.12, 0.004, { x: -0.04, y: 0.78, both: true, turn: 2.0, z: 0.35, rise: 0.35, edge: 0.07, form: 'flat', of: 'etched' });
        s.limb(0.50, 0.018, 0.008, { x: -0.04, y: 0.80, both: true, turn: 2.0, on: true, rise: 0.06, edge: 0.02, of: 'cyan' });
    } }),
    cape: cape('void', 'nightcloth', 'nightcloth', 'cyan', { clasp: null, wide: 0.56, tongues: [[-0.50, 0.44], [0.02, 0.66], [0.48, 0.36]], thick: 0.2 }),
    blade: piece('void blade', 1.25, s => {
        s.limb(1.80, 0.055, 0.02, { x: -0.62, z: 0.4, rise: 0.3, edge: 0.04, form: 'flat', of: 'steel' });
        s.limb(1.70, 0.018, 0.008, { x: -0.56, y: 0.030, on: true, rise: 0.06, edge: 0.02, of: 'cyan' });
        s.box(0.035, 0.13, 0.02, { x: -0.62, z: 0.45, rise: 0.35, edge: 0.03, of: 'voidEdge' });
        s.limb(0.40, 0.05, 0.05, { x: -0.68, turn: PI, z: 0.4, rise: 0.3, edge: 0.04, of: 'ink' });
    }),
};

export const AIR = {
    ...suit('air', { plate: 'zephyr', trim: 'airEdge', sleeve: 'zephyr', fingers: 'zephyr', boot: 'zephyr', pads: 0, wide: 0.88, more(s) {
        s.disc(0.27, 0.24, { x: -0.02, y: 0.58, both: true, z: 0.25, rise: 0.4, edge: 0.2, of: 'airHelm' });
        s.bow(0.18, 1.6, 0.05, { x: -0.04, y: 0.62, both: true, turn: 1.4, on: true, rise: 0.10, edge: 0.04, of: 'airEdge' });
    } }),
    cape: cape('air', 'windcloth', 'windcloth', null, { clasp: null, wide: 0.34, tongues: NARROW }), // a sash
    wing: piece('air wing', 1.4, s => { // the left one: y outwards, feathers backwards
        const feathers = [[1.05, 0.62, 2.05, 0.86], [0.86, 0.46, 2.25, 0.96], [0.62, 0.28, 2.45, 1.00], [0.36, 0.12, 2.65, 0.96], [0.12, 0.02, 2.85, 0.84]];
        for (const [y, x, a, l] of feathers) s.limb(l, 0.17, 0.07, { x: x * 0.7 + 0.22, y: y - 0.72, turn: a, z: 0.2, rise: 0.25, edge: 0.09, of: 'plume' });
        for (const [y, x, a, l] of feathers) s.limb(l * 0.5, 0.15, 0.08, { x: x * 0.7 + 0.26, y: y - 0.72, turn: a, z: 0.36, rise: 0.22, edge: 0.08, of: 'windcloth' });
        s.limb(1.18, 0.12, 0.07, { x: 0.16, y: -0.80, turn: 1.05, z: 0.45, rise: 0.3, edge: 0.09, of: 'airHelm' });               // the bone that leads
    }),
};

export const SPIRIT = {
    ...suit('spirit', { plate: 'ivorycloth', trim: 'spiritEdge', sleeve: 'monk', fingers: 'spiritHelm', boot: 'monk', pads: 0, wide: 0.94, more(s) {
        s.disc(0.32, 0.30, { x: -0.04, y: 0.58, both: true, z: 0.2, rise: 0.35, edge: 0.26, of: 'monk', melt: 0.05 });
        s.limb(1.30, 0.17, 0.15, { x: 0.16, y: -0.60, turn: 1.85, on: true, rise: 0.12, edge: 0.09, of: 'monk' });                   // the sash over one shoulder
        s.limb(1.30, 0.03, 0.03, { x: 0.28, y: -0.56, turn: 1.85, on: true, rise: 0.05, edge: 0.03, of: 'spiritEdge' });
    } }),
    cape: cape('spirit', 'ivorycloth', 'monk', null, { clasp: 'spiritEdge', wide: 0.62, tongues: [[-0.46, 0.44], [-0.16, 0.52], [0.16, 0.52], [0.46, 0.44]], thick: 0.22 }),
    halo: piece('spirit halo', 1.0, s => { s.bow(0.80, PI, 0.06, { z: 0.6, rise: 0.15, edge: 0.05, of: 'amber' }); around(12, a => s.limb(0.13, 0.035, 0.005, { x: cos(a) * 0.84, y: sin(a) * 0.84, turn: a, z: 0.6, rise: 0.15, edge: 0.03, of: 'spiritEdge' })); }),
    bead: piece('spirit bead', 0.2, s => { s.disc(0.13, 0.13, { z: 0.5, rise: 0.4, edge: 0.13, of: 'spiritHelm' }); s.disc(0.05, 0.05, { x: 0.02, on: true, rise: 0.05, edge: 0.04, of: 'spiritEdge' }); }),
};

export const CHANCE = {
    ...suit('chance', { plate: 'croupier', trim: 'gold', sleeve: 'croupier', fingers: 'ivory', boot: 'ink', pads: 6, wide: 0.94, more(s) {
        s.poly(0.17, 4, { x: -0.04, y: 0.70, both: true, on: true, rise: 0.12, edge: 0.05, form: 'flat', of: 'gold' });               // diamonds on the shoulders
        s.limb(0.60, 0.14, 0.03, { x: 0.30, y: 0.14, both: true, turn: 2.75, z: 0.4, rise: 0.25, edge: 0.07, of: 'wine' });          // lapels
    } }),
    cape: cape('chance', 'wine', 'croupier', 'gold', { clasp: 'gold', wide: 0.66, tongues: TAILS, thick: 0.30 }),   // coat tails
    fan: piece('chance fan', 0.8, s => { for (const [i, a] of [-0.72, -0.36, 0, 0.36, 0.72].entries()) { s.box(0.24, 0.14, 0.03, { x: cos(a) * 0.40 - 0.10, y: sin(a) * 0.42, turn: a, z: 0.3 + i * 0.05, rise: 0.12, edge: 0.03, of: 'paper' }); s.poly(0.06, 4, { x: cos(a) * 0.46 - 0.10, y: sin(a) * 0.48, turn: a, on: true, rise: 0.02, edge: 0.02, of: i % 2 ? 'ink' : 'chanceHelm' }); } }),
    die: piece('chance die', 0.32, s => { s.box(0.18, 0.18, 0.05, { z: 0.4, rise: 0.45, edge: 0.05, of: 'ivory' }); for (const [x, y] of [[-0.09, -0.09], [0, 0], [0.09, 0.09], [-0.09, 0.09], [0.09, -0.09]]) s.disc(0.032, 0.032, { x, y, on: true, rise: -0.08, edge: 0.02, of: 'ink' }); }),
};

export const SOUND = {
    ...suit('sound', { plate: 'amplifier', trim: 'soundEdge', sleeve: 'amplifier', fingers: 'soundHelm', boot: 'amplifier', pads: 0, more(s) {
        s.box(0.30, 0.10, 0.04, { x: -0.44, y: 0.18, both: true, z: 0.3, rise: 0.3, edge: 0.05, of: 'iron' });
        for (const x of [-0.60, -0.48, -0.36]) s.box(0.02, 0.22, 0.01, { x, on: true, rise: 0.08, edge: 0.02, of: 'cyan' });                 // level meter on the back
        s.disc(0.44, 0.40, { x: -0.04, y: 0.68, both: true, z: 0.2, rise: 0.35, edge: 0.12, of: 'amplifier' });
    } }),
    cape: cape('sound', 'bluecloth', 'bluecloth', null, { clasp: null, wide: 0.40, tongues: NARROW }), // a sash
    /** The membrane on the shoulder. It moves with the beat. */
    cone: piece('sound cone', 0.45, s => { s.bow(0.32, PI, 0.05, { z: 0.6, rise: 0.15, edge: 0.04, of: 'soundEdge' }); s.disc(0.28, 0.28, { z: 0.5, rise: 0.15, edge: 0.1, form: 'hollow', of: 'ink' }); s.disc(0.11, 0.11, { z: 0.6, rise: 0.25, edge: 0.10, of: 'soundHelm' }); }),
};

export const POISON = {
    ...suit('poison', { plate: 'hazmat', trim: 'poisonEdge', sleeve: 'hazmat', fingers: 'horn', boot: 'hazmat', long: 1.9, pads: 6, more(s) {
        s.limb(0.94, 0.06, 0.06, { x: -0.50, y: -0.47, turn: PI / 2, z: 0.35, rise: 0.25, edge: 0.05, of: 'leather' });               // the belt that holds the flasks
        s.disc(0.12, 0.12, { x: -0.04, y: 0.72, both: true, on: true, rise: 0.10, edge: 0.06, of: 'slime' });
        s.bow(0.20, PI, 0.04, { x: -0.04, y: 0.72, both: true, on: true, rise: 0.08, edge: 0.03, of: 'iron' });
    } }),
    flasks: ['slime', 'rift', 'amber'].map(of => piece(`poison flask ${of}`, 0.4, s => { s.disc(0.20, 0.17, { x: -0.06, z: 0.5, rise: 0.4, edge: 0.15, of: 'bottle' }); s.disc(0.14, 0.11, { x: -0.08, on: true, rise: 0.05, edge: 0.10, of }); s.box(0.08, 0.05, 0.02, { x: 0.18, z: 0.5, rise: 0.35, edge: 0.04, of: 'bottle' }); s.disc(0.05, 0.06, { x: 0.27, z: 0.55, rise: 0.3, edge: 0.04, of: 'wood' }); })),
};

export const TIME = {
    ...suit('time', { plate: 'bronze', trim: 'timeEdge', sleeve: 'umber', fingers: 'bronze', boot: 'umber', pads: 0, helm: cowl('umber', 'timeEdge'), more(s) { // cogs for shoulders
        s.disc(0.28, 0.28, { x: -0.04, y: 0.68, both: true, z: 0.3, rise: 0.35, edge: 0.10, of: 'bronze' });
        for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; s.box(0.07, 0.06, 0.01, { x: -0.04 + cos(a) * 0.31, y: 0.68 + sin(a) * 0.31, turn: a, both: true, z: 0.3, rise: 0.33, edge: 0.03, of: 'bronze' }); }
        s.disc(0.13, 0.13, { x: -0.04, y: 0.68, both: true, on: true, rise: 0.10, edge: 0.05, of: 'timeEdge' });
    } }),
    cape: cape('time', 'umber', 'umber', 'timeEdge', { clasp: 'bronze', wide: 0.80 }),
    /** Turns under his feet. */
    dial: piece('time dial', 1.75, s => { s.bow(1.55, PI, 0.05, { z: 0.02, rise: 0.10, edge: 0.04, of: 'timeEdge' }); around(12, (a, i) => s.box(i % 3 ? 0.06 : 0.13, 0.03, 0.01, { x: cos(a) * 1.36, y: sin(a) * 1.36, turn: a, z: 0.02, rise: 0.10, edge: 0.03, of: 'timeEdge' })); }, { detail: 5 }),
    glass: piece('time glass', 0.5, s => { s.poly(0.22, 3, { x: -0.15, z: 0.5, rise: 0.35, edge: 0.10, of: 'mirror' }); s.poly(0.22, 3, { x: 0.15, turn: PI, z: 0.5, rise: 0.35, edge: 0.10, of: 'mirror' }); s.poly(0.11, 3, { x: -0.18, on: true, rise: 0.05, edge: 0.05, of: 'amber' }); s.disc(0.06, 0.05, { x: 0.22, on: true, rise: 0.05, edge: 0.04, of: 'amber' }); for (const x of [-0.31, 0.31]) s.box(0.045, 0.24, 0.02, { x, z: 0.5, rise: 0.45, edge: 0.04, of: 'bronze' }); }),
};

export const LOVE = {
    ...suit('love', { plate: 'roseplate', trim: 'loveEdge', sleeve: 'roseplate', fingers: 'loveHelm', boot: 'roseplate', pads: 0, wide: 0.94, helm: cowl('pinkcloth', 'loveEdge'), more(s) { // hearts for shoulders
        s.disc(0.23, 0.21, { x: 0.08, y: 0.55, both: true, z: 0.3, rise: 0.4, edge: 0.18, of: 'loveHelm' });
        s.disc(0.23, 0.21, { x: 0.02, y: 0.80, both: true, z: 0.3, rise: 0.4, edge: 0.18, of: 'loveHelm' });
        s.poly(0.34, 3, { x: -0.14, y: 0.74, both: true, turn: PI + 0.2, z: 0.3, rise: 0.36, edge: 0.18, of: 'loveHelm', melt: 0.05 });
    } }),
    cape: cape('love', 'pinkcloth', 'pinkcloth', 'loveEdge', { clasp: 'loveEdge', wide: 0.58, tongues: TAILS, thick: 0.24 }), // ribbon with two ends
    heart: piece('love heart', 0.4, s => { s.disc(0.16, 0.15, { x: 0.07, y: 0.11, both: true, z: 0.6, rise: 0.25, edge: 0.13, of: 'magenta' }); s.poly(0.24, 3, { x: -0.06, turn: PI, z: 0.6, rise: 0.25, edge: 0.12, of: 'magenta' }); }),
};

export const PSYCHO = {
    ...suit('psycho', { plate: 'jade', trim: 'psychoEdge', sleeve: 'jade', fingers: 'splinter', boot: 'jade', pads: 0, wide: 0.92, helm(s) { // a crown of splinters
        for (const [y, a, l] of [[0, PI, 0.52], [0.14, 2.75, 0.56], [0.27, 2.35, 0.50], [0.36, 1.95, 0.42]]) s.limb(l, 0.085, 0.004, { x: -0.36 + y * 0.5, y, turn: a, both: y > 0, z: 0.75, rise: 0.25, edge: 0.06, of: 'splinter' });
    }, more(s) {
        for (const [x, y, a, l] of [[0.02, 0.66, 1.3, 0.50], [-0.14, 0.72, 1.9, 0.60], [-0.26, 0.58, 2.4, 0.50]]) s.limb(l, 0.14, 0.004, { x, y, turn: a, both: true, z: 0.35, rise: 0.35, edge: 0.09, of: 'splinter' });
    } }),
    cape: cape('psycho', 'jade', 'jade', 'psychoEdge', { clasp: null, wide: 0.94 }),
};

export const MIRROR = {
    ...suit('mirror', { plate: 'mirror', trim: 'mirrorEdge', sleeve: 'mirror', fingers: 'mirrorHelm', boot: 'mirror', pads: 4, pad: 0.40, more(s) { // facets
        for (const [x, y, r, a] of [[-0.06, 0.70, 0.24, 0.8], [-0.34, 0.30, 0.18, 0.2], [0.14, 0.42, 0.13, 0.5]]) s.poly(r, 4, { x, y, turn: a, both: true, z: 0.5, rise: 0.35, edge: 0.05, form: 'flat', of: 'mirrorHelm' });
    } }),
    cape: cape('mirror', 'bluecloth', 'robe', 'mirrorEdge', { clasp: 'mirrorEdge', wide: 0.84 }),
    shield: piece('mirror shield', 0.75, s => { // held in the left hand, seen from its upper edge
        s.disc(0.30, 0.62, { z: 0.35, rise: 0.4, edge: 0.10, of: 'steel' });
        s.disc(0.21, 0.52, { x: 0.02, on: true, rise: 0.06, edge: 0.10, form: 'flat', of: 'mirror' });
        s.limb(0.62, 0.05, 0.02, { x: -0.06, y: -0.30, turn: 1.45, on: true, rise: 0.06, edge: 0.03, of: 'mirrorEdge' });
        for (const y of [-0.58, 0.58]) s.disc(0.07, 0.07, { y, z: 0.6, rise: 0.3, edge: 0.05, of: 'mirrorEdge' });
    }),
};

export const SMOKE = {
    ...suit('smoke', { plate: 'ash', trim: 'smokeEdge', sleeve: 'greycloth', fingers: 'ash', boot: 'ash', pads: 0, wide: 0.94, more(s) {
        s.disc(0.36, 0.34, { x: -0.04, y: 0.62, both: true, z: 0.2, rise: 0.35, edge: 0.30, of: 'greycloth', melt: 0.06 });
        s.bow(0.40, 2.7, 0.22, { x: -0.02, turn: PI, z: 0.4, rise: 0.35, edge: 0.10, of: 'greycloth' });                              // the scarf around the neck
        s.bow(0.40, 2.6, 0.03, { x: -0.02, turn: PI, on: true, rise: -0.08, edge: 0.04, of: 'ash' });
    } }),
    cape: cape('smoke', 'greycloth', 'greycloth', null, { clasp: null, wide: 0.42, tongues: [[-0.36, 0.62], [0.04, 0.50], [0.40, 0.66]] }),
    orb: piece('smoke orb', 0.45, s => { s.disc(0.27, 0.27, { z: 0.4, rise: 0.5, edge: 0.27, of: 'veil' }); s.bow(0.16, 1.9, 0.06, { turn: 0.6, on: true, rise: -0.06, edge: 0.05, of: 'ash' }); s.bow(0.10, 1.6, 0.05, { x: 0.04, turn: 3.4, on: true, rise: -0.06, edge: 0.04, of: 'ash' }); }),
};

// Drafts: these three have no title picture. Shown to nobody until they are approved, see poses/heroes.js.

export const LIGHT = {
    ...suit('light', { plate: 'dawn', trim: 'lightEdge', sleeve: 'dawn', fingers: 'lightHelm', boot: 'dawn', pads: 0, wide: 0.94, more(s) { // rays for shoulders
        s.disc(0.27, 0.25, { x: -0.04, y: 0.62, both: true, z: 0.3, rise: 0.4, edge: 0.2, of: 'dawn' });
        for (const a of [0.7, 1.15, 1.6, 2.05, 2.5]) s.limb(0.42, 0.075, 0.004, { x: -0.04 + cos(a) * 0.20, y: 0.62 + sin(a) * 0.20, turn: a, both: true, z: 0.35, rise: 0.35, edge: 0.05, of: 'lightEdge' });
    } }),
    cape: cape('light', 'ivorycloth', 'ivorycloth', 'hot', { clasp: 'lightEdge', wide: 0.76 }),
    ring: piece('light ring', 1.05, s => { s.bow(0.88, 2.2, 0.09, { turn: PI, z: 0.5, rise: 0.15, edge: 0.05, of: 'hot' }); for (const a of [2.2, 2.7, PI, -2.7, -2.2]) s.limb(0.14, 0.04, 0.004, { x: cos(a) * 0.88, y: sin(a) * 0.88, turn: a, z: 0.5, rise: 0.15, edge: 0.03, of: 'hot' }); }),
};

export const THORN = {
    ...suit('thorn', { plate: 'bramble', trim: 'thornEdge', sleeve: 'bramble', fingers: 'thorn', boot: 'bramble', pads: 0, more(s) { // roses for shoulders, thorns around them
        for (const [x, y, a] of [[0.20, 0.82, 0.9], [-0.02, 0.98, 1.5], [-0.26, 0.90, 2.1], [-0.38, 0.64, 2.7]]) s.limb(0.34, 0.075, 0.004, { x, y, turn: a, both: true, z: 0.3, rise: 0.35, edge: 0.06, of: 'thorn' });
        s.disc(0.33, 0.32, { x: -0.06, y: 0.68, both: true, z: 0.35, rise: 0.35, edge: 0.22, of: 'rose' });
        for (const [r, t] of [[0.25, 0.4], [0.17, 2.4], [0.09, 4.4]]) s.bow(r, 1.9, 0.07, { x: -0.06, y: 0.68, turn: t, both: true, on: true, rise: 0.09, edge: 0.05, of: 'rose' });
    } }),
    cape: cape('thorn', 'cloth', 'bramble', 'thornEdge', { clasp: 'thornEdge', wide: 0.70, tongues: [[-0.52, 0.52], [-0.18, 0.62], [0.18, 0.62], [0.52, 0.52]], thick: 0.18 }),
    whip: piece('thorn whip', 1.05, s => { s.limb(1.86, 0.075, 0.055, { x: -0.92, z: 0.3, rise: 0.3, edge: 0.06, of: 'thorn' }); for (let i = 0; i < 8; i++) s.limb(0.17, 0.05, 0.004, { x: -0.82 + i * 0.23, y: i % 2 ? 0.05 : -0.05, turn: i % 2 ? 1.1 : -1.1, z: 0.35, rise: 0.3, edge: 0.03, of: 'horn' }); }),
};

export const DREAM = {
    ...suit('dream', { plate: 'dusk', trim: 'dreamEdge', sleeve: 'starcloth', fingers: 'dusk', boot: 'starcloth', pads: 0, wide: 0.94, more(s) { // crescents for shoulders
        s.disc(0.33, 0.31, { x: -0.04, y: 0.62, both: true, z: 0.2, rise: 0.35, edge: 0.28, of: 'starcloth', melt: 0.05 });
        s.bow(0.24, 1.7, 0.13, { x: -0.04, y: 0.66, both: true, turn: 2.2, z: 0.45, rise: 0.3, edge: 0.06, of: 'dreamEdge' });
    } }),
    cape: part('dream cape', { ...HERO, half: 1.07 }, s => {
        s.limb(1.02, 0.34, 0.56, { x: 0.66, turn: PI, z: 0.03, rise: 0.17, edge: 0.12, of: 'starcloth' });
        s.disc(0.58, 0.60, { x: -0.46, z: 0.03, rise: 0.17, edge: 0.12, of: 'starcloth', melt: 0.03 });
        for (const [y, k] of [[-0.36, 0.30], [0.02, -0.02], [0.37, -0.30]]) s.limb(1.30, 0.045, 0.075, { x: 0.74, y: y * 0.55, turn: PI + k * 0.5, on: true, rise: 0.13, edge: 0.07 });
        for (const [x, y, r] of [[0.30, 0.14, 0.05], [0.02, -0.22, 0.07], [-0.24, 0.20, 0.06], [-0.44, -0.36, 0.05], [-0.56, 0.02, 0.08], [-0.70, 0.40, 0.06], [-0.82, -0.22, 0.05], [-0.10, 0.42, 0.04]]) for (const turn of [0, PI / 2]) s.poly(r * 1.6, 4, { x, y, turn, stretch: 0.3, on: true, rise: 0.02, edge: 0.02, of: 'hot' });
        s.box(0.10, 0.34, 0.08, { x: 0.86, z: 0.1, rise: 0.25, edge: 0.09, of: 'dreamEdge' });
    }),
    star: piece('dream star', 0.4, s => s.limb(0.32, 0.09, 0.004, { around: 5, z: 0.6, rise: 0.2, edge: 0.07, of: 'dreamEdge' })),
};
