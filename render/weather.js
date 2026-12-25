// weather.js — weather in the new look: what comes down, and what it leaves on
// the ground. Snow settles, rain makes stone shine, sand drifts against walls;
// afterwards it goes away again.
//
// Reads which weather there is and changes nothing. The rules are in
// core/updateGameplayPre.js, the colour of the light in looks.js.

import { viewNow } from '../core/viewClock.js';
import { KIND } from './particles.js';

const STEP = 1000 / 60, FADE = 120;                        // steps until a weather is there or gone
const VIEW = 1280 * 800;                                   // the rates below are for a view of this size
const { random, min, max } = Math;
const spread = v => (random() - 0.5) * 2 * v;

const SNOW = [0.66, 0.74, 0.82], RAIN = [0.42, 0.52, 0.64], GRAIN = [0.60, 0.42, 0.20], VEIL = [0.30, 0.21, 0.11], WIND = [0.55, 0.62, 0.68];
const EMBER = [1, 0.145, 0.009], ACID = [0.10, 0.26, 0.07], SLIME = [0.30, 0.95, 0.16], LEAF = [0.24, 0.17, 0.06];
const PETAL = [0.85, 0.30, 0.42], ECHO = [0.42, 0.26, 0.95];

// leaves: how much of it lies there in the end, for snow, water and sand.
// fall(add, power): add(rate per step, kind, make) where make() returns [vx, vy, life, size, colour, strength].
const WEATHERS = {
    BLIZZARD: { leaves: [1, 0, 0], fall(add) {
        add(3.2, KIND.flake, () => [2.6 + random() * 1.8, 1.3 + random() * 1.4, 120 + random() * 90, 1.4 + random() * random() * 3.4, SNOW]);
        add(0.8, KIND.sand, () => [9 + random() * 5, 3.4 + spread(0.8), 40 + random() * 30, 1.6 + random() * 1.2, SNOW, 0.8]);
    } },
    THUNDERSTORM: { leaves: [0, 1, 0], fall(add) { add(7.5, KIND.rain, () => [5.5 + random() * 1.5, 13 + random() * 4, 26 + random() * 12, 1.7 + random() * 0.8, RAIN]); } },
    SANDSTORM: { leaves: [0, 0, 1], fall(add) {
        add(5.5, KIND.sand, () => [10 + random() * 7, spread(0.8), 46 + random() * 40, 1.3 + random() * 1.1, GRAIN]);
        add(0.10, KIND.smoke, () => [3.4 + random() * 1.6, 0.35 + spread(0.2), 150 + random() * 70, 60 + random() * 60, VEIL]);
    } },
    GALE: { leaves: [0, 0, 0], fall(add) {
        add(0.55, KIND.sand, () => [15 + random() * 7, spread(0.6), 50 + random() * 30, 2.0 + random() * 1.2, WIND, 0.7]);
        add(0.22, KIND.flake, () => [6 + random() * 4, spread(1.2), 90 + random() * 60, 2.4 + random() * 1.4, LEAF]);
    } },
    HEATWAVE: { leaves: [0, 0, 0], fall(add) { add(0.9, KIND.ember, () => [spread(0.5), -0.5 - random() * 0.8, 100 + random() * 120, 1.5 + random() * 1.8, EMBER, 3 + random() * 4]); } },
    ACIDIC_FOG: { leaves: [0, 0.35, 0], fall(add) {
        add(0.16, KIND.smoke, () => [0.35 + spread(0.3), 0.25 + spread(0.2), 200 + random() * 40, 70 + random() * 70, ACID]);
        add(0.30, KIND.mote, () => [spread(0.2), spread(0.2), 160 + random() * 80, 1.8 + random() * 2, SLIME, 0.9]);
    } },
    PETAL_STORM: { leaves: [0, 0, 0], fall(add) { add(1.1, KIND.flake, () => [1.6 + random() * 1.6, 1.0 + random(), 160 + random() * 80, 2.6 + random() * 2.4, PETAL]); } },
    TEMPORAL_RIFT: { leaves: [0, 0, 0], fall(add) {
        add(0.35, KIND.bubble, () => [spread(0.2), -0.35 - random() * 0.3, 110 + random() * 80, 7 + random() * 13, ECHO]);
        add(0.5, KIND.mote, () => [spread(0.3), spread(0.3), 160 + random() * 80, 1.8 + random() * 2, ECHO, 1.6]);
    } },
};
const COME = 9 * 60, GO = 14 * 60; // steps until it lies there, or is gone again

export function createWeather(particles) {
    const lies = [0, 0, 0, 0]; // snow, water, sand, –: uWeather in the shaders
    let power = 0, now = viewNow(), last = null, place = null;

    return {
        lies,
        /** 0 … 1: how far the weather has come up. */
        get power() { return power; },

        /** One picture. `layout`: another one = another arena, nothing lies there yet. */
        step(rs, visible, layout) {
            const t = viewNow(), dt = max(0, min(6, (t - now) / STEP));
            now = t;
            if (place !== layout) { place = layout; lies.fill(0); }
            const weather = rs?.currentWeather;
            if (weather !== last) { last = weather; power = 0; }
            const target = weather ? min(1, rs.weatherDuration / FADE) : 0;
            power = power < target ? min(target, power + dt / FADE) : target;

            const leaves = [0, 0, 0];
            for (const [w, k] of [[weather, power], [rs?.currentWeather2, 0.45]]) {
                const own = w && WEATHERS[w.id];
                if (!own) continue;
                own.leaves.forEach((v, i) => { leaves[i] = max(leaves[i], v * k); });
                const { left, top, right, bottom } = visible, reach = 140, size = (right - left + 2 * reach) * (bottom - top + 2 * reach) / VIEW;
                own.fall((rate, kind, make) => {
                    for (let n = rate * size * k * dt + random(); n >= 1; n--) {
                        const [vx, vy, life, r, color, strength] = make();
                        // Started upwind, so that it crosses the view.
                        particles.add(kind, left - reach + random() * (right - left + 2 * reach) - vx * life * 0.4, top - reach + random() * (bottom - top + 2 * reach) - vy * life * 0.4 * (kind === KIND.rain ? 0 : 1), vx, vy, life, r, color, strength);
                    }
                }, k);
            }
            const melting = lies[0] > 0.02 && leaves[0] < lies[0] ? 0.6 * lies[0] : 0;
            leaves[1] = max(leaves[1], melting);
            for (let i = 0; i < 3; i++) lies[i] += max(-dt / GO, min(dt / COME, leaves[i] - lies[i]));
        },
    };
}
