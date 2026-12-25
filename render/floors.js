// floors.js — which material the floor of a biome has. The shaders are in
// shaders/biomes/, the small things lying around in parts/props.js.
//
//   source   GLSL with `ground`, `beyond`, `top` and `wall`, see floor.frag and block.frag
//   first    true = compiled at the start; the others while the main menu is up
//   plate    size of its plates in units, see plates.frag
//   pool     a zone type that belongs to the floor itself; all others lie on it (zone.frag)
//   blocks   kinds of block: the part of an obstacle's biomeType after the hyphen; the shaders get its number
//   props    see scatter() in ground.js
//   air      what drifts over it, see effects.air
//   edge     colour of the front along which it replaces the last arena, see front.frag
//   guest    seconds between two visits of whoever swims below, 0 = nobody
//   dry      true = weather leaves nothing here, because it lies under water
//   mood     fills four numbers that the shaders read as uMood, from the biome's own rules
//   things   adds what the rules put on the floor besides zones: (rules, add)
//   dangers  … and what is about to strike: (rules, arena, effects)
//
// The floor of a DLC biome reads its rules (BIOME_LOGIC) and never changes them.

import { PROPS } from './parts/props.js';
import baseZones from './shaders/zones/base.glsl?raw';
import dlcZones from './shaders/zones/dlc.glsl?raw';
import volcano from './shaders/biomes/volcano.glsl?raw';
import glacier from './shaders/biomes/glacier.glsl?raw';
import ocean from './shaders/biomes/ocean.glsl?raw';
import forest from './shaders/biomes/forest.glsl?raw';
import factory from './shaders/biomes/factory.glsl?raw';
import abyss from './shaders/biomes/abyss.glsl?raw';
import canyon from './shaders/biomes/canyon.glsl?raw';
import thunder from './shaders/biomes/thunder.glsl?raw';
import chasm from './shaders/biomes/chasm.glsl?raw';
import fractured from './shaders/biomes/fractured.glsl?raw';
import palace from './shaders/biomes/palace.glsl?raw';
import temple from './shaders/biomes/temple.glsl?raw';
import casino from './shaders/biomes/casino.glsl?raw';
import harmony from './shaders/biomes/harmony.glsl?raw';
import bog from './shaders/biomes/bog.glsl?raw';
import eternity from './shaders/biomes/eternity.glsl?raw';
import heart from './shaders/biomes/heart.glsl?raw';
import mindscape from './shaders/biomes/mindscape.glsl?raw';
import mirrors from './shaders/biomes/mirrors.glsl?raw';
import smog from './shaders/biomes/smog.glsl?raw';
import reliquary from './shaders/biomes/reliquary.glsl?raw';
import greenhouse from './shaders/biomes/greenhouse.glsl?raw';
import dreamspace from './shaders/biomes/dreamspace.glsl?raw';

/** GLSL with `zoneOf`, for each set of zones. */
export const ZONE_KINDS = { base: baseZones, dlc: dlcZones };

/** Something drifts in the direction (x, y): the first two numbers are how far it has come. */
const drift = (mood, x, y, dt, speed) => { mood[0] += x * speed * dt; mood[1] += y * speed * dt; };
/** Follow a value softly, so that a change of the rules is a movement. */
const follow = (mood, i, to, dt, speed) => { mood[i] += (to - mood[i]) * Math.min(1, speed * dt); };

export const FLOORS = {
    volcano: { first: true, source: volcano, plate: 138, pool: 'LAVA', props: PROPS.volcano, air: 'embers', edge: [1.0, 0.38, 0.08] },
    glacier: { first: true, source: glacier, plate: 230, props: PROPS.glacier, air: 'flakes', edge: [0.55, 0.85, 1.0] },
    ocean:   { first: true, source: ocean,   plate: 170, props: PROPS.ocean,   air: 'bubbles', guest: 22, dry: true, edge: [0.20, 0.75, 0.90] },
    forest:  { first: true, source: forest,  plate: 250, props: PROPS.forest,  air: 'fireflies', edge: [0.55, 0.90, 0.20] },
    factory: { first: true, source: factory, plate: 170, props: PROPS.factory, air: 'sparks', edge: [1.0, 0.70, 0.30] },
    abyss:   { first: true, source: abyss,   plate: 210, props: PROPS.abyss,   air: 'motes', edge: [0.60, 0.30, 1.0] },

    // DLC
    canyon:  { source: canyon, plate: 120, props: PROPS.canyon, air: 'dust', edge: [1.0, 0.66, 0.28],
        dangers: (_rules, { hazards }, fx) => fx.rockfall(hazards ?? []) },
    thunder: { source: thunder, plate: 190, props: PROPS.thunder, air: 'storm', edge: [0.55, 0.70, 1.0],
        mood: (m, { windDirection: w }, dt) => drift(m, w?.x ?? 0.5, w?.y ?? 0, dt, 2.2) },
    // The third and fourth number: which way things fall.
    chasm:   { source: chasm, plate: 175, pool: 'VOID', props: PROPS.chasm, air: 'debris', edge: [0.72, 0.35, 1.0],
        mood(m, { gravityDir: g }, dt) { drift(m, m[2], m[3], dt, 1.6); follow(m, 2, g?.x ?? 0, dt, 0.03); follow(m, 3, g?.y ?? 0, dt, 0.03); } },
    fractured: { source: fractured, plate: 200, props: PROPS.fractured, air: 'bits', edge: [0.10, 0.90, 1.0] },
    palace:  { source: palace, plate: 240, props: PROPS.palace, air: 'wisps', edge: [0.95, 0.90, 0.70] },
    temple:  { source: temple, plate: 200, props: PROPS.temple, air: 'incense', edge: [1.0, 0.78, 0.30],
        things: ({ sanctuaries }, add) => { for (const s of sanctuaries ?? []) add(s.x + s.r, s.y + s.r, s.r + 24, s.r + 24, 12, s.r, Math.min(1, s.life / 60, (600 - s.life) / 30), 0); } },
    casino:  { source: casino, plate: 150, props: PROPS.casino, air: 'glitter', edge: [1.0, 0.25, 0.85],
        // 1 = it is falling, 2 = nothing is left there; then how far it has fallen.
        things({ tiles, tileSize: size }, add) {
            for (const t of tiles ?? []) if (t.state === 'FALLING' || t.state === 'VOID') add(t.x + size / 2, t.y + size / 2, size / 2, size / 2, 13, t.state === 'VOID' ? 2 : 1, t.state === 'VOID' ? 1 : 1 - t.timer / 60, (t.c * 0.37 + t.r * 0.61) % 1);
        },
        dangers({ tiles, tileSize: size }, _arena, fx) { for (const t of tiles ?? []) if (t.state === 'WARNING') fx.warnBox(t.x + size / 2, t.y + size / 2, size / 2, size / 2, 1 - t.timer / 180); } },
    harmony: { source: harmony, plate: 200, props: PROPS.harmony, air: 'notes', edge: [0.45, 0.90, 1.0],
        mood: (m, { beatPhase }) => { m[2] = beatPhase ?? 0; } },
    bog:     { source: bog, plate: 210, pool: 'SLUDGE', props: PROPS.bog, air: 'spores', edge: [0.60, 1.0, 0.15] },
    eternity: { source: eternity, plate: 220, props: PROPS.eternity, air: 'sands', edge: [0.95, 0.75, 0.40] },
    heart:   { source: heart, plate: 220, props: PROPS.heart, air: 'petals', edge: [1.0, 0.45, 0.65] },
    mindscape: { source: mindscape, plate: 230, pool: 'FRACTURE', props: PROPS.mindscape, air: 'scraps', edge: [0.15, 0.85, 0.70] },
    mirrors: { source: mirrors, plate: 240, props: PROPS.mirrors, air: 'glints', edge: [0.75, 0.90, 1.0] },
    smog:    { source: smog, plate: 200, props: PROPS.smog, air: 'soot', edge: [0.95, 0.75, 0.40] },
    reliquary: { source: reliquary, plate: 200, props: PROPS.reliquary, air: 'golddust', edge: [1.0, 0.85, 0.45] },
    greenhouse: { source: greenhouse, plate: 180, blocks: ['planter', 'hedge'], props: PROPS.greenhouse, air: 'roses', edge: [0.95, 0.20, 0.25],
        things: ({ motherRose: r }, add) => { if (r) add(r.x, r.y, r.baseRadius * 1.5, r.baseRadius * 1.5, 14, r.baseRadius * 1.3, 0, 0); } },
    dreamspace: { source: dreamspace, plate: 230, blocks: ['rect', 'circle'], props: PROPS.dreamspace, air: 'dreams', edge: [0.75, 0.65, 1.0],
        mood(m, _rules, _dt, hero) { if (hero) { m[0] = hero.x; m[1] = hero.y; } } }, // the water ripples around who stands in it
};

const OF = {
    fire: 'volcano', ice: 'glacier', water: 'ocean', plant: 'forest', metal: 'factory', black: 'abyss',
    earth: 'canyon', rock: 'canyon', lightning: 'thunder', cloud: 'thunder', gravity: 'chasm', void: 'fractured', air: 'palace',
    spirit: 'temple', chance: 'casino', sound: 'harmony', SOUND_PLAINS: 'harmony', poison: 'bog', POISON_SWAMP: 'bog',
    time: 'eternity', eternity: 'eternity', love: 'heart', heart: 'heart', psycho: 'mindscape', mirror: 'mirrors', smoke: 'smog',
    light: 'reliquary', thorn: 'greenhouse', dream: 'dreamspace',
};

/** Name of the floor of a biome, or undefined. Obstacles may name a kind of block after the biome: 'thorn-hedge'. */
export const floorOf = biome => OF[biome] ?? OF[String(biome).split('-')[0]];

/**
 * Zones that lie on the floor: the set of shaders, their number in it. Round
 * ones: the list in the rules of their biome that says where they work (a zone
 * is only the box around it), and a value from there.
 */
export const ZONES = {
    LAVA: ['base', 0], ICE: ['base', 1], MUD: ['base', 2], WATER: ['base', 3], MAGNET: ['base', 4], DARK_ENERGY: ['base', 5],
    RUBBLE: ['dlc', 0], QUICKSAND: ['dlc', 1], STORM: ['dlc', 2], GLITCH: ['dlc', 3], UPDRAFT: ['dlc', 4], SAFE_ZONE: ['dlc', 5],
    TIME_RIFT: ['dlc', 6], HEART_NEXUS: ['dlc', 7], SMOG_POCKET: ['dlc', 8],
    LIGHT_SHAFT: ['dlc', 9, 'shafts', s => (s.brightness ?? 0.5) - 0.5],
    BLOOM_PATCH: ['dlc', 10, 'blooms', b => (b.radius > (b.baseRadius ?? b.radius) ? 1 : 0)],
    DREAM_POCKET: ['dlc', 11, 'pockets', p => Math.min(1, (p.blinkTimer ?? 60) / 40)],
}; // 12 to 14 in the DLC set: `things` above

/** Traps: their number in trap.frag, and how far they reach from their middle. */
export const TRAPS = { SLOW: [0, 50], CONVEYOR: [1, 50], SPIKE: [2, 50], TURRET: [3, 50], LASER_BEAM: [4, 212], TELEPORTER: [5, 50] };
