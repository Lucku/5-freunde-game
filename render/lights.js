// lights.js — who may shine this frame.
//
// Two sources: `put()` for lights that follow the entity tables and are given
// again every frame (render/scene.js), and `add()` for short flashes. When
// there are more than fit, the less important ones go first.
//
// The simulation may ask for a flash through `globalThis.gameLights?.add(…)`.
// That global does not exist on the server, and nothing reads it back.

import { viewNow } from '../core/viewClock.js';
import { createList } from './list.js';
import { linearRgb } from './color.js';

export const MAX_LIGHTS = 128;
const MAX_FLASHES = 64;

/** Lower = kept longer. Telegraphs come before everything but the player. */
export const PRIORITY = { player: 0, danger: 1, boss: 2, spell: 3, decoration: 4 };

export function createLights() {
    const flashes = []; // from add(), oldest first
    const pool = [];    // this frame's candidates; objects are reused
    let used = 0;
    const chosen = createList(MAX_LIGHTS); // x, y, z, radius, r, g, b, shadow row or -1

    function put(x, y, z, radius, color, intensity, { priority = PRIORITY.decoration, shadow = false, flicker = 0 } = {}) {
        if (!(intensity > 0) || !(radius > 0)) return;
        const light = pool[used] ||= {};
        used++;
        light.x = x; light.y = y; light.z = z; light.radius = radius;
        light.color = linearRgb(color); light.intensity = intensity;
        light.priority = priority; light.shadow = shadow; light.flicker = flicker;
    }

    // Two slow waves that never line up; the position keeps neighbours apart.
    function flickerAt(light, now) {
        const t = now / 1000, p = (light.x * 12.9 + light.y * 78.2) % 6.28;
        return 1 + light.flicker * (0.6 * Math.sin(t * 11 + p) + 0.4 * Math.sin(t * 17.3 + p * 2));
    }

    return {
        chosen, put,

        /**
         * A light with a lifetime: `ttl` in milliseconds, fading out.
         * `z` and `radius` in world units, `color` as in CSS. Returns the light,
         * so that a tool can move it (with `ttl: Infinity`).
         */
        add({ x, y, z = 40, radius = 160, color = '#fff', intensity = 1, flicker = 0, shadow = false, priority = PRIORITY.spell, ttl = 250 }) {
            if (flashes.length === MAX_FLASHES) flashes.shift();
            const flash = { x, y, z, radius, color, intensity, flicker, shadow, priority, ttl, born: viewNow() };
            flashes.push(flash);
            return flash;
        },

        begin() { used = 0; },

        /**
         * Fill `chosen` with the lights that reach into the area, the first
         * `casters` shadow lights with a shadow map row. `calm`: no flicker.
         */
        choose({ left, top, right, bottom }, casters, calm) {
            const now = viewNow();
            for (let i = flashes.length - 1; i >= 0; i--) {
                const f = flashes[i], age = now - f.born;
                if (age >= f.ttl || age < 0) { flashes.splice(i, 1); continue; } // < 0: the clock was set back
                const rest = 1 - age / f.ttl;
                put(f.x, f.y, f.z, f.radius, f.color, f.intensity * rest * rest, f);
            }
            const seen = [];
            for (let i = 0; i < used; i++) {
                const l = pool[i];
                if (l.x + l.radius > left && l.x - l.radius < right && l.y + l.radius > top && l.y - l.radius < bottom) seen.push(l);
            }
            seen.sort((a, b) => a.priority - b.priority || b.intensity * b.radius - a.intensity * a.radius);
            chosen.count = 0;
            let rows = 0;
            for (const l of seen) {
                const k = calm || !l.flicker ? l.intensity : l.intensity * flickerAt(l, now);
                const row = l.shadow && rows < casters ? rows++ : -1;
                if (!chosen.add(l.x, l.y, l.z, l.radius, l.color[0] * k, l.color[1] * k, l.color[2] * k, row)) break;
            }
            return rows;
        },
    };
}
