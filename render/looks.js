// looks.js — the light and colour mood of every biome.
//
//   ambient    light from everywhere: colour, strength
//   key        the one directional light: colour, strength
//   sun        direction to it [x, y] and height above the ground (0..1)
//   fog        colour, density (0 = none)
//   shafts     colour, strength of light shafts
//   glow       from which brightness on a drawing counts as glowing (0..1).
//              Biomes with a light floor need a high value.
//   rough      how uneven the ground is
//   gloss      how smooth it is: 0 = earth, 1 = polished
//   bloom      strength, tint
//   grade      exposure, contrast, saturation, tint of the shadows and of the lights
//
// A DLC biome can bring its own as `look` on its BIOME_LOGIC entry; missing
// fields come from the neutral look.

import { linearRgb } from './color.js';

const NEUTRAL = {
    ambient: ['#b9c4d6', 1.0],
    key: ['#fff1dc', 0.75],
    sun: [-0.55, -0.7], height: 0.75,
    fog: ['#8a94a8', 0],
    shafts: ['#ffffff', 0],
    glow: 0.8,
    rough: 0.5,
    gloss: 0.15,
    bloom: [0.55, '#ffffff'],
    exposure: 1.15, contrast: 1.06, saturation: 1.05,
    shadows: '#ffffff', lights: '#ffffff',
};

const LOOKS = {
    // Base game
    fire:  { ambient: ['#a89296', 1.0], key: ['#ffdcc4', 0.8], fog: ['#a85a3a', 0.07], rough: 0.8, bloom: [0.8, '#ffd9b8'], shadows: '#ffe6e0', lights: '#fff2e2' },
    water: { gloss: 0.7, ambient: ['#7fa6d6', 1.0], key: ['#c8ecff', 0.8], fog: ['#2f8fd0', 0.07], shafts: ['#9fdcff', 0.050], rough: 0.4, shadows: '#e2ecff', lights: '#f0fbff' },
    ice:   { exposure: 0.90, gloss: 0.8, ambient: ['#9fbbe0', 1.05], key: ['#eaf6ff', 0.85], fog: ['#cfe6ff', 0.06], glow: 0.95, rough: 0.35, bloom: [0.6, '#e2f1ff'], shadows: '#e0eaff', lights: '#f6fbff' },
    plant: { ambient: ['#8fb596', 1.0], key: ['#fff0b8', 0.9], fog: ['#7fc060', 0.05], shafts: ['#fff3b0', 0.060], rough: 0.7, shadows: '#e6f2e4', lights: '#fffbe8' },
    metal: { gloss: 0.55, ambient: ['#a9b2c2', 1.0], key: ['#ffe2b8', 0.8], fog: ['#8f8a80', 0.04], rough: 0.25, contrast: 1.1, saturation: 0.98 },
    black: { gloss: 0.45, ambient: ['#7a74a0', 2.2], key: ['#b9b0ff', 0.9], fog: ['#4a3a7a', 0.10], rough: 0.5, bloom: [0.75, '#e6dcff'], shadows: '#e4e0ff' },

    // DLC
    earth:     { ambient: ['#b8a894', 1.0], key: ['#ffe0b4', 0.95], fog: ['#b8894f', 0.06], shafts: ['#ffdca0', 0.030], rough: 1, shadows: '#f4ece0' },
    lightning: { gloss: 0.4, ambient: ['#8088c0', 0.95], key: ['#cfd8ff', 0.7], fog: ['#5a66b0', 0.11], rough: 0.4, bloom: [0.75, '#dfe6ff'], shadows: '#e2e4ff' },
    gravity:   { gloss: 0.4, ambient: ['#a48cb4', 1.9], key: ['#f0ccf4', 0.85], fog: ['#8a3a8a', 0.07], bloom: [0.75, '#f0dcff'], shadows: '#ece0ff' },
    void:      { gloss: 0.5, ambient: ['#6f94a8', 1.6], key: ['#a8f0ff', 0.75], fog: ['#0f6f7a', 0.08], bloom: [0.75, '#d8fbff'], shadows: '#e0f0f6' },
    air:       { ambient: ['#c4d8f0', 0.95], key: ['#fff6dc', 0.75], fog: ['#ffffff', 0.06], shafts: ['#fff6d8', 0.025], glow: 0.97, rough: 0.2, exposure: 1.0, bloom: [0.3, '#ffffff'] },
    spirit:    { gloss: 0.35, ambient: ['#b8a27a', 0.95], key: ['#ffe29a', 0.9], fog: ['#c79a3a', 0.05], shafts: ['#ffe08a', 0.060], bloom: [0.7, '#fff0c8'], shadows: '#f6ecd8' },
    chance:    { gloss: 0.6, ambient: ['#a880b8', 0.95], key: ['#ffc0f0', 0.65], fog: ['#a02a90', 0.06], bloom: [0.85, '#ffdcf8'], saturation: 1.1 },
    sound:     { ambient: ['#c6d6e6', 0.95], key: ['#fff4e4', 0.75], glow: 0.97, rough: 0.2, exposure: 1.0, bloom: [0.3, '#ffffff'] },
    poison:    { gloss: 0.4, ambient: ['#bcb89c', 0.95], key: ['#fff8d0', 0.7], fog: ['#8c9440', 0.09], glow: 0.97, exposure: 1.0, bloom: [0.3, '#f4ffdc'] },
    time:      { gloss: 0.35, ambient: ['#b09c88', 0.95], key: ['#ffe0ac', 0.8], fog: ['#a88a5a', 0.05], bloom: [0.7, '#fff0d4'] },
    love:      { ambient: ['#bca0ac', 0.95], key: ['#ffe0e0', 0.8], fog: ['#d05a80', 0.05], bloom: [0.75, '#ffe0ea'] },
    psycho:    { ambient: ['#b4a89c', 1.05], key: ['#fff0dc', 0.8], fog: ['#6a4a7a', 0.04], bloom: [0.5, '#f8ecff'] },
    smoke:     { ambient: ['#a09c90', 0.9], key: ['#ffd8a0', 0.75], fog: ['#7a766a', 0.16], shafts: ['#ffd8a0', 0.025], saturation: 0.95 },
    mirror:    { gloss: 0.9, ambient: ['#8fb0d0', 0.95], key: ['#e6f6ff', 0.85], rough: 0.1, bloom: [0.75, '#e4f4ff'], contrast: 1.1 },
    light:     { gloss: 0.5, ambient: ['#c4b490', 0.95], key: ['#fff0c0', 0.9], fog: ['#d8b860', 0.04], shafts: ['#ffeeb0', 0.070], bloom: [0.7, '#fff4d4'] },
    thorn:     { ambient: ['#a89c98', 0.95], key: ['#ffe4d6', 0.8], fog: ['#5a4448', 0.05], rough: 0.7, bloom: [0.7, '#ffe0dc'] },
    dream:     { ambient: ['#a094d0', 1.0], key: ['#f0dcff', 0.75], fog: ['#8a7ae0', 0.08], shafts: ['#d8c8ff', 0.040], bloom: [0.85, '#ece0ff'] },
};
const SAME = { rock: 'earth', cloud: 'lightning', heart: 'love', eternity: 'time', POISON_SWAMP: 'poison', SOUND_PLAINS: 'sound' };

// Weather on top of the biome: [darkens the light by, fog colour, added density].
const WEATHER = {
    BLIZZARD:     [0.05, '#dcecff', 0.12],
    HEATWAVE:     [0, '#ff9a4a', 0.08],
    THUNDERSTORM: [0.22, '#6a7690', 0.10],
    SANDSTORM:    [0.10, '#c8964a', 0.20],
    ACIDIC_FOG:   [0.05, '#6ac04a', 0.20],
    GALE:         [0, '#dce8f4', 0.06],
    PETAL_STORM:  [0, '#e87aa0', 0.07],
    TEMPORAL_RIFT: [0.16, '#7a5ad0', 0.12],
};
const FADE = 120; // simulation steps, as long as the weather's particles take

const scaled = ([color, strength]) => linearRgb(color).map(v => v * strength);
// Drawings carry their biome's colour already: tint them only partly.
const tinted = ([color, strength]) => {
    const c = linearRgb(color), grey = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
    return c.map(v => (grey + (v - grey) * 0.6) * strength);
};
// Tints shift the hue and keep the brightness.
const hue = color => {
    const c = linearRgb(color), grey = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
    return c.map(v => v / grey);
};
const known = new Map();

/** The recipe of a biome as shader values. */
export function lookOf(biome) {
    const own = globalThis.BIOME_LOGIC?.[biome]?.look;
    const key = own || biome;
    let look = known.get(key);
    if (look) return look;
    const r = { ...NEUTRAL, ...(own || LOOKS[SAME[biome] || biome]) };
    const flat = Math.sqrt(1 - r.height * r.height), length = Math.hypot(...r.sun);
    look = {
        ambient: tinted(r.ambient), key: tinted(r.key),
        sun: [r.sun[0] / length * flat, r.sun[1] / length * flat, r.height],
        fog: [...linearRgb(r.fog[0]), r.fog[1]],
        shafts: scaled(r.shafts),
        glow: r.glow, rough: r.rough, gloss: r.gloss,
        bloom: scaled([r.bloom[1], r.bloom[0]]),
        exposure: r.exposure, contrast: r.contrast, saturation: r.saturation,
        shadows: hue(r.shadows), lights: hue(r.lights),
    };
    known.set(key, look);
    return look;
}

/** The look right now: biome, and weather fading in and out. `power`: how far it has come up, see weather.js. */
export function currentLook(rs, power) {
    const base = lookOf(rs.currentBiomeType), weather = rs.currentWeather;
    const change = weather && WEATHER[weather.id];
    if (!change) return base;
    const k = power ?? Math.max(0, Math.min(1, (weather.duration - rs.weatherDuration) / FADE, rs.weatherDuration / FADE));
    const flash = 1 + 1.6 * (rs._weatherFlash || 0);                        // lightning
    const [dark, color, density] = change, dim = v => v * (1 - dark * k);
    const mix = base.fog[3] + density * k, own = mix > 0 ? density * k / mix : 0, tint = linearRgb(color);
    return {
        ...base,
        ambient: base.ambient.map(v => dim(v) * flash), key: base.key.map(v => dim(v) * flash),
        fog: [0, 1, 2].map(i => base.fog[i] * (1 - own) + tint[i] * own).concat(mix),
    };
}
