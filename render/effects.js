// effects.js — what shines: shots, blades, danger marks, glows and particles.
// They are drawn into the lit picture, so they are light and not paint.
//
// Reads the game state and changes nothing. The simulation may ask for a blast
// with `globalThis.gameEffects?.blast(…)`; that does not exist on the server.

import { viewNow } from '../core/viewClock.js';
import { getProjectileColor, getProjectileType, PROJ_FLAG } from '../core/systems/projectileSystem.js';
import { particleColor } from '../core/systems/particleSystem.js';
import { createList } from './list.js';
import { KIND } from './particles.js';
import { SPIKES_COME, SPIKES_WARN } from './ground.js';
import { linearRgb } from './color.js';

export const EFFECT = { glow: 0, orb: 1, comet: 2, blade: 3, circle: 4, box: 5, ring: 6, burst: 7, shield: 8, beam: 9, boulder: 10, aim: 11, arc: 12, aura: 13, brackets: 14, reach: 15 }; // effect.frag
const STEP = 1000 / 60;
const DANGER = [2.1, 0.20, 0.06];        // the one colour of danger, as light
const LASER_REACH = 200;                 // Arena._applyTrapToPlayer
const ROCK_FALLS = 120;                  // steps of warning, RockBiome.update
const FLAME = [1, 0.145, 0.009];           // orange; paint would be red, but fire is not
const CRIT = [1, 0.62, 0.05], BOLT = [0.55, 0.75, 1.6];
const SHIELD = [0.10, 0.42, 1.1], BLANK = [0.85, 0.95, 1.2];
const SNOW = [0.62, 0.70, 0.78], FOAM = [0.45, 0.72, 0.78], FIREFLY = [0.55, 0.85, 0.10], POLLEN = [0.55, 0.52, 0.30], WELD = [1, 0.42, 0.10], STEAM = [0.10, 0.10, 0.105], SHADE = [0.34, 0.14, 0.85];
const TOXIN = [0.12, 0.75, 0.10], LEAF = [0.08, 0.30, 0.04];
const SOOT = [0.03, 0.026, 0.026], ROCK = [0.10, 0.075, 0.065], DUST = [0.16, 0.12, 0.10];

// What drifts over the worlds of the DLCs
const CLAY = [0.30, 0.19, 0.10], RUBBLE = [0.24, 0.15, 0.085], MIST = [0.10, 0.12, 0.19], SPARKLE = [0.55, 0.75, 1.5], VIOLET = [0.62, 0.30, 1.2], DEBRIS = [0.20, 0.15, 0.27];
const CYAN = [0.05, 0.75, 0.95], MAGENTA = [0.95, 0.10, 0.60], CLOUD = [0.46, 0.52, 0.60], FEATHER = [0.62, 0.62, 0.60], GOLD = [0.95, 0.52, 0.10], INCENSE = [0.13, 0.10, 0.075];
const LIME = [0.42, 0.95, 0.06], SLIME = [0.16, 0.30, 0.05], GRAINS = [0.50, 0.34, 0.16], ROSE = [0.72, 0.24, 0.36], PAPER = [0.42, 0.41, 0.37], INK = [0.02, 0.05, 0.05], TEAL = [0.06, 0.70, 0.52];
const SILVER = [0.75, 0.90, 1.15], SMOG = [0.085, 0.078, 0.062], CRIMSON = [0.26, 0.025, 0.035], WITHERED = [0.13, 0.10, 0.035], LAVENDER = [0.62, 0.48, 1.15], BLUSH = [1.0, 0.45, 0.80];

const { sin, cos, atan2, hypot, random, PI, min, max } = Math;
const spread = v => (random() - 0.5) * 2 * v;

const nothing = () => {};

export function createEffects({ particles, lights, wave, decal, flare }) {
    const list = createList(768, 12);
    const struck = new WeakSet(); // bolts that have already hit
    const short = [];      // bursts and rings with a lifetime
    const rocks = new Map(); // that are falling: place → { x, y, radius, timer }
    let now = viewNow(), dt = 0, area = null, run = null, lookedUp = 0;

    const seen = (x, y, far = 120) => !area || (x > area.left - far && x < area.right + far && y > area.top - far && y < area.bottom + far);
    const add = (kind, x, y, w, h, angle, progress, dice, color, k = 1, more = 0) =>
        list.add(x, y, w, h, angle, kind, progress, dice, color[0] * k, color[1] * k, color[2] * k, more);
    /** True about `rate` times per step. */
    const chance = rate => random() < rate * dt;

    /** Is somebody who plays standing there? */
    const onHero = (x, y) => [run?.player, run?.player2, ...(globalThis.additionalPlayers ?? [])].some(p => p && !p.isDead && hypot(p.x - x, p.y - y) < p.radius + 12);

    function burst(kind, x, y, size, color, k, life) {
        if (short.length > 80) short.shift();
        short.push({ kind, x, y, size, color: linearRgb(color), k, life, born: now, dice: random() });
    }

    const fx = {
        seen,

        // For poses: places are in the character's own space (rigs.js).
        glow(s, px, py, size, color, strength) { const [x, y] = s.at(px, py); add(EFFECT.glow, x, y, size * s.radius, size * s.radius, 0, 0, 0, linearRgb(color), strength); },
        sparkle(s, px, py, rate, color) {
            if (!chance(rate)) return;
            const [x, y] = s.at(px, py);
            particles.add(KIND.spark, x, y, spread(1.1), spread(1.1) - 0.4, 14 + random() * 14, 1.6 + random(), linearRgb(color), 5);
        },
        smoke(s, x, y, rate) { if (chance(rate)) particles.add(KIND.smoke, x, y, spread(0.15), -0.25, 80 + random() * 50, 9 + random() * 7, SOOT); },
        /** Haze of its own colour, from a place on the body. */
        mist(s, px, py, rate, color) { if (chance(rate)) { const [x, y] = s.at(px, py); particles.add(KIND.smoke, x, y, spread(0.2), spread(0.2), 50 + random() * 30, s.radius * (0.35 + random() * 0.3), linearRgb(color), 0.6); } },
        /** Something digs its way along under the ground. */
        dirt(s, rate) {
            if (!chance(rate)) return;
            const a = random() * 2 * PI, x = s.x + cos(a) * s.radius * 0.7, y = s.y + sin(a) * s.radius * 0.7;
            particles.add(KIND.chip, x, y, cos(a) * 0.9 + spread(0.4), sin(a) * 0.9 + spread(0.4), 20 + random() * 18, 1.4 + random() * 2, CLAY);
            if (random() < 0.3) particles.add(KIND.smoke, x, y, spread(0.3), spread(0.3), 40 + random() * 30, 7 + random() * 6, CLAY, 0.8);
        },
        /** Where a shot will go: a thin line, `length` units long. */
        aim(s, px, py, length, strength) { const [x, y] = s.at(px, py), a = s.face; add(EFFECT.aim, x + cos(a) * length / 2, y + sin(a) * length / 2, length / 2, 5, a, 0, 0, DANGER, strength); },
        /** The same from its middle, `far` radii out, in any direction of the world. */
        aimAt(s, a, far, length, strength) { const d = far * s.radius + length / 2; add(EFFECT.aim, s.x + cos(a) * d, s.y + sin(a) * d, length / 2, 7, a, 0, 0, DANGER, strength); },
        /** The way it will take when it charges, `a`: where to (as it looks). */
        lane(s, length, progress, a = s.face) { const l = length / 2, d = s.radius * 0.6 + l; if (progress > 0.02) add(EFFECT.box, s.x + cos(a) * d, s.y + sin(a) * d, l + 3, s.radius * 0.9 + 3, a, progress, 0, DANGER, 0.6); },
        /** Light that is drawn in from all around. */
        gather(s, much, color) {
            if (!chance(much * 1.4)) return;
            const a = random() * 2 * PI, d = s.radius * (1.6 + random() * 1.2), v = d / 26;
            particles.add(KIND.spark, s.x + cos(a) * d, s.y + sin(a) * d, -cos(a) * v, -sin(a) * v, 22, 1.8, linearRgb(color), 4);
        },
        /** A shock that runs over the ground and hurts where it is: world units, `left` 1..0. */
        shock(x, y, radius, left) {
            if (left <= 0) return;
            add(EFFECT.reach, x, y, radius + 26, radius + 26, 0, 0, 0, DANGER, 0.35 + left);
            for (let i = 0; i < 3; i++) if (chance(0.8 * left)) { const a = random() * 2 * PI; particles.add(KIND.chip, x + cos(a) * radius, y + sin(a) * radius, cos(a) * 1.2, sin(a) * 1.2, 16 + random() * 14, 1.6 + random() * 2, ROCK); }
        },
        /** Lightning out of the sky, `left` 1..0. */
        strike(x, y, left, color) {
            const c = linearRgb(color), high = 210;
            add(EFFECT.arc, x, y - high / 2, high / 2 + 1, 26, PI / 2, 0, (x * 0.013 + y * 0.007) % 1, c, 2.4 * left);
            add(EFFECT.glow, x, y, 74, 74, 0, 0, 0, c, 1.6 * left);
            if (chance(1.4 * left)) particles.add(KIND.spark, x, y, spread(4), spread(4), 12 + random() * 14, 1.6, c, 4);
        },
        /** A beam that hurts, from a place of the world. */
        laser: (x, y, a, reach) => beam(x, y, a, reach),
        /** One tile of the ground that goes white: progress as for all dangers, then `flash` 1..0. */
        tile(x, y, half, progress, flash) {
            if (flash > 0) add(EFFECT.box, x, y, half, half, 0, 1, 0, BLANK, flash * 1.2);
            else fx.warnBox(x, y, half - 3, half - 3, progress);
        },

        /** Lightning between two places on the body. */
        arc(s, x0, y0, x1, y1, color, strength) {
            const [ax, ay] = s.at(x0, y0), [bx, by] = s.at(x1, y1), long = hypot(bx - ax, by - ay);
            add(EFFECT.arc, (ax + bx) / 2, (ay + by) / 2, long / 2 + 1, max(5, long * 0.28), atan2(by - ay, bx - ax), 0, random(), linearRgb(color), strength);
        },
        /** How far the influence of this one reaches. */
        aura(s, radius, color) { add(EFFECT.aura, s.x, s.y, radius + 3, radius + 3, 0, 0, 0, linearRgb(color), 0.55); },
        /** Marked: four corners around it. */
        brackets(s, color) { const r = s.radius * 1.28 + 5; add(EFFECT.brackets, s.x, s.y, r, r, s.time * 0.012, 0, 0, linearRgb(color), 0.7); },
        burning(s) {
            const r = s.radius;
            add(EFFECT.glow, s.x, s.y, r * 2.1, r * 2.1, 0, 0, 0, FLAME, 0.3);
            if (chance(0.45)) { const a = random() * 2 * PI, d = random() * r * 0.8; particles.add(KIND.fire, s.x + cos(a) * d, s.y + sin(a) * d, spread(0.3), -0.7 - random() * 0.5, 18 + random() * 12, r * (0.35 + 0.35 * random()), FLAME, 0.8); }
            if (chance(0.20)) particles.add(KIND.ember, s.x + spread(r), s.y + spread(r), spread(0.3), -0.9, 30 + random() * 26, 1.4 + random(), FLAME, 4);
        },
        /** `much`: 0 to 1, more bubbles the stronger the poison is. */
        poisoned(s, much) {
            const r = s.radius;
            if (chance(0.05 + much * 0.18)) particles.add(KIND.bubble, s.x + spread(r * 0.8), s.y + spread(r * 0.8), spread(0.1), -0.35 - random() * 0.3, 30 + random() * 26, 2.5 + random() * 3.5, TOXIN, 1.6);
            if (chance(0.03 + much * 0.06)) particles.add(KIND.smoke, s.x + spread(r * 0.6), s.y + spread(r * 0.6), spread(0.2), -0.2, 46 + random() * 30, r * 0.6, TOXIN, 0.35);
        },
        cape(s, x, y, angle, run) {
            if (chance(0.16 + run * 0.35)) {
                const a = angle + PI / 2, side = spread(s.radius * 0.6);
                particles.add(KIND.ember, x + cos(a) * side, y + sin(a) * side, cos(angle) * 0.3 + spread(0.2), sin(angle) * 0.3 + spread(0.2), 28 + random() * 40, 1.7 + random() * 1.5, linearRgb('#ff7a22'), 4);
            }
        },

        /** The ultimate form of fire: flames all around, and the ground glows. The body stays clear. */
        ablaze(s) {
            const r = s.radius, beat = 0.9 + 0.1 * sin(s.time * 0.3);
            add(EFFECT.glow, s.x, s.y, r * 5.2 * beat, r * 5.2 * beat, 0, 0, 0, FLAME, 0.5);
            if (chance(1.1)) { const a = random() * 2 * PI; particles.add(KIND.fire, s.x + cos(a) * r * 1.35, s.y + sin(a) * r * 1.35, cos(a) * 0.9, sin(a) * 0.9 - 0.3, 20 + random() * 14, r * (0.4 + 0.35 * random()), FLAME, 0.9); }
            if (chance(0.9)) { const a = random() * 2 * PI; particles.add(KIND.ember, s.x + cos(a) * r, s.y + sin(a) * r, cos(a) * 0.9, sin(a) * 0.9, 34 + random() * 40, 1.8 + random() * 1.6, FLAME, 5); }
        },

        /** The ultimate form of any hero: light of its colour that rises from the ground around it. */
        rage(s, color) {
            const r = s.radius, c = linearRgb(color), beat = 0.92 + 0.08 * sin(s.time * 0.2);
            add(EFFECT.glow, s.x, s.y, r * 4.6 * beat, r * 4.6 * beat, 0, 0, 0, c, 0.42);
            if (chance(1.0)) { const a = random() * 2 * PI, d = r * (1.1 + random() * 0.7); particles.add(KIND.ember, s.x + cos(a) * d, s.y + sin(a) * d, cos(a) * 0.3, sin(a) * 0.3 - 0.8, 30 + random() * 34, 1.6 + random() * 1.8, c, 4); }
        },
        /** Water that runs off, from a place on the body. */
        drops(s, px, py, rate, color) {
            if (!chance(rate)) return;
            const [x, y] = s.at(px + spread(0.5), py + spread(0.9));
            particles.add(KIND.bubble, x, y, spread(0.5), 0.2 + random() * 0.4, 18 + random() * 20, 1.6 + random() * 2.4, linearRgb(color), 0.9);
        },
        leaves(s, rate) {
            if (chance(rate)) particles.add(KIND.chip, s.x + spread(s.radius), s.y + spread(s.radius), spread(0.7), spread(0.7), 50 + random() * 40, 1.4 + random() * 1.4, LEAF);
        },

        /** Nothing gets through to this one. */
        shield(s) { add(EFFECT.shield, s.x, s.y, s.radius * 1.32, s.radius * 1.32, 0, 0, 0, SHIELD); },

        /** The flash of guns all around. */
        muzzles(s, radius) {
            for (let i = 0; i < 12; i++) {
                const a = s.turn + i * PI / 6, x = s.x + cos(a) * radius, y = s.y + sin(a) * radius;
                particles.add(KIND.smoke, x, y, cos(a) * 1.4, sin(a) * 1.4, 30 + random() * 20, 12, DUST);
                particles.add(KIND.fire, x, y, cos(a) * 2, sin(a) * 2, 12 + random() * 5, 11, FLAME, 1.4);
            }
        },

        /** Somebody has fallen apart. */
        fallen(s, color) {
            if (!seen(s.x, s.y)) return;
            const n = Math.round(6 + s.radius * 0.3), dust = color ? linearRgb(color) : ROCK;
            for (let i = 0; i < n; i++) { const a = random() * 2 * PI, v = 0.8 + random() * 2.6; particles.add(KIND.chip, s.x, s.y, cos(a) * v, sin(a) * v, 34 + random() * 26, 2 + random() * s.radius * 0.11, dust); }
            for (let i = 0; i < 4; i++) particles.add(KIND.smoke, s.x + spread(8), s.y + spread(8), spread(0.8), spread(0.8), 40 + random() * 30, s.radius * (0.5 + random() * 0.4), color ? dust : DUST, color ? 0.5 : 1);
            decal(s.x, s.y, s.radius * 1.5, 0.45);
        },

        /** A boss has opened up out of nothing. */
        landed(s) { burst(EFFECT.ring, s.x, s.y, s.radius * 3, '#c0a0ff', 2, 24); wave({ x: s.x, y: s.y, radius: s.radius * 4, strength: 1, ttl: 520 }); },

        /** The boss has come down on the ground. */
        slam(s) {
            for (let i = 0; i < 46; i++) {
                const a = random() * 2 * PI, v = 3 + random() * 6;
                particles.add(KIND.chip, s.x + cos(a) * s.radius, s.y + sin(a) * s.radius, cos(a) * v, sin(a) * v, 40 + random() * 40, 2.5 + random() * 5, ROCK);
                if (i % 2) particles.add(KIND.smoke, s.x + cos(a) * s.radius, s.y + sin(a) * s.radius, cos(a) * v * 0.9, sin(a) * v * 0.9, 46 + random() * 30, 16 + random() * 14, DUST);
            }
            burst(EFFECT.ring, s.x, s.y, s.radius * 3.6, '#ff8040', 3.5, 26);
            wave({ x: s.x, y: s.y, radius: s.radius * 5, strength: 1.4, ttl: 520 });
            flare(s.x, s.y);
            decal(s.x, s.y, s.radius * 2.6, 1);
        },

        /**
         * An explosion or a hit: `size` as in createExplosion, 10 = one hit.
         * The sparks themselves come through the particle table.
         */
        blast({ x, y, color, size }) {
            if (!seen(x, y, 300)) return;
            const big = min(size, 60) / 10, c = linearRgb(color);
            // Many heroes blast the ground they stand on. There it opens in the
            // middle, because a player always has to see where they are.
            const hole = onHero(x, y) ? 34 : 0;
            const throwOut = (kind, reach, speed, life, r, tint, k) => {
                const a = random() * 2 * PI, d = hole + random() * reach;
                particles.add(kind, x + cos(a) * d, y + sin(a) * d, cos(a) * speed, sin(a) * speed, life, r, tint, k);
            };
            lights.add({ x, y, color, radius: 110 + min(size, 40) * 5, intensity: 2.5, ttl: 280 });
            burst(hole ? EFFECT.ring : EFFECT.burst, x, y, 26 + big * 14, color, 1.1, 9 + big * 2);
            for (let i = 0; i < 5 * big; i++) throwOut(KIND.spark, 0, 1.5 + random() * 4.5, 12 + random() * 18, 1.3 + random() * 1.2, c, 4);
            if (size < 20) return;
            wave({ x, y, radius: 120 + min(size, 60) * 3 });
            for (let i = 0; i < 4 + big * 2; i++) throwOut(KIND.fire, big * 5, hole ? 1.8 + random() : random() * 1.6, 24 + random() * 16, 16 + big * 7 * random(), c, 1.6);
            for (let i = 0; i < 3 + big; i++) throwOut(KIND.smoke, big * 6, hole ? 0.9 : random() * 0.7, 70 + random() * 50, 18 + big * 5 * random(), SOOT);
            decal(x, y, 34 + big * 10, 0.9);
        },

        particles, list,

        /** Take over what the simulation spawned in this step. */
        take(rs) {
            run = rs;
            for (let i = 0; i < rs.particleCount; i++) {
                if (!seen(rs.particleX[i], rs.particleY[i], 60)) continue;
                const c = linearRgb(particleColor(rs, i)), fade = rs.particleLife[i];
                particles.add(KIND.spark, rs.particleX[i], rs.particleY[i], rs.particleVX[i], rs.particleVY[i], fade > 0 ? rs.particleAlpha[i] / fade * 1.15 : 60, 1.9, c, 2.6 + 1.2 * max(c[0], c[1], c[2]));
            }
            rs.particleCount = 0;
        },

        /** Start a frame, before anybody is posed. */
        begin(visible) {
            const t = viewNow();
            dt = max(0, min(6, (t - now) / STEP));
            if (t < now) { short.length = 0; }
            now = t; area = visible; list.count = 0;
        },

        /** What drifts over the ground all over the picture. `mood`: see floors.js. `calm`: no lightning. */
        air(kind, mood, calm = false) { if (kind) AIR[kind]?.(area.left + random() * (area.right - area.left), area.top + random() * (area.bottom - area.top) * 1.15, mood, calm); },

        /** Rocks that come down on the ground: a danger mark, dust that trickles, the rock, the crash. */
        rockfall(list) {
            if (now - lookedUp > 500) rocks.clear();
            lookedUp = now;
            const there = new Set();
            for (const h of list) {
                const key = `${Math.round(h.x)},${Math.round(h.y)}`, { x, y, radius: r, timer: left } = h;
                there.add(key); rocks.set(key, { x, y, radius: r, timer: left });
                if (!seen(x, y, 700)) continue;
                fx.warn(x, y, r, 1 - left / ROCK_FALLS);
                if (chance(0.35)) particles.add(KIND.smoke, x + spread(r * 0.6), y + spread(r * 0.6), 0, 0.1, 36 + random() * 20, 5 + random() * 5, CLAY);
                if (chance(0.30)) particles.add(KIND.chip, x + spread(r * 0.6), y + spread(r * 0.6), spread(0.5), spread(0.5), 26 + random() * 16, 1.4 + random() * 1.6, RUBBLE);
                if (left < 24) add(EFFECT.boulder, x, y - left * 24, r * (0.72 + left * 0.012), r * (0.72 + left * 0.012), (x + y) % 6.28 + left * 0.03, 0, (x * 0.013) % 1, RUBBLE);
            }
            for (const [key, h] of rocks) {
                if (there.has(key)) continue;
                rocks.delete(key);
                if (h.timer < 20 && seen(h.x, h.y, 200)) crash(h);
            }
        },

        /** Is this shot drawn here, and not on the canvas? */
        shows: (rs, i) => looks(rs, i) !== null,

        collect(rs, { traps, camera }) {
            danger(rs.bossInstances, traps);
            fly(rs);
            lightning(rs, camera);
            for (const m of rs.meleeAttacks || []) {
                const progress = 1 - m.life / m.maxLife, c = m.isCrit ? CRIT : paint((m.owner || rs.player)?.type, m.color);
                add(EFFECT.blade, m.x, m.y, m.radius * 1.06, m.radius * 1.06, m.angle, progress, (m.angle * 7) % 1, c, 1.5 + (m.isCrit ? 1 : 0), m.radius);
                if (chance(1.6) && progress < 0.6) {
                    const a = m.angle - PI / 3 + progress / 0.55 * 2 * PI / 3, far = m.radius * (0.6 + 0.4 * random());
                    particles.add(KIND.spark, m.x + cos(a) * far, m.y + sin(a) * far, cos(a + PI / 2) * 3.4, sin(a + PI / 2) * 3.4, 12 + random() * 12, 1.7, c, 4);
                }
            }
            for (let i = short.length - 1; i >= 0; i--) {
                const b = short[i], t = (now - b.born) / STEP / b.life;
                if (t >= 1 || t < 0) { short.splice(i, 1); continue; }
                add(b.kind, b.x, b.y, b.size, b.size, 0, t, b.dice, b.color, b.k);
            }
        },
    };

    function crash({ x, y, radius: r }) {
        for (let i = 0; i < 26; i++) {
            const a = random() * 2 * PI, v = 1.5 + random() * 4.5;
            particles.add(KIND.chip, x + cos(a) * r * 0.3, y + sin(a) * r * 0.3, cos(a) * v, sin(a) * v, 34 + random() * 36, 2 + random() * 6, RUBBLE);
            if (i % 3 === 0) particles.add(KIND.smoke, x + cos(a) * r * 0.5, y + sin(a) * r * 0.5, cos(a) * v * 0.5, sin(a) * v * 0.5, 50 + random() * 40, 16 + random() * 12, CLAY);
        }
        wave({ x, y, radius: r * 3 });
        decal(x, y, r * 1.1, 0.5);
    }

    // Called once in every picture, with a place somewhere in it.
    const AIR = {
        embers(x, y) { if (chance(0.45)) particles.add(KIND.ember, x, y, spread(0.25), -0.2 - random() * 0.5, 120 + random() * 120, 1.5 + random() * 1.6, FLAME, 3 + random() * 4); },
        flakes(x, y) { if (chance(0.55)) particles.add(KIND.flake, x, y, 0.5 + random() * 0.5, 0.35 + random() * 0.4, 160 + random() * 80, 1.3 + random() * random() * 3.2, SNOW); },
        bubbles(x, y) { // a few together, from one spot
            if (chance(0.022)) for (let i = 2 + random() * 5; i > 0; i--) particles.add(KIND.bubble, x + spread(16), y + spread(16), spread(0.10), -0.12 - random() * 0.14, 110 + random() * 120, 2 + random() * random() * 6, FOAM);
            if (chance(0.10)) particles.add(KIND.mote, x, y, spread(0.1), spread(0.1), 240, 1.3 + random(), FOAM, 0.5);
        },
        fireflies(x, y) {
            if (chance(0.13)) particles.add(KIND.mote, x, y, spread(0.25), spread(0.25), 180 + random() * 60, 3 + random() * 2.5, FIREFLY, 2.4);
            if (chance(0.10)) particles.add(KIND.flake, x, y, 0.25 + spread(0.2), 0.2 + random() * 0.2, 240, 1.1 + random() * 0.8, POLLEN);
        },
        sparks(x, y) { // a loose contact somewhere
            if (chance(0.012)) {
                add(EFFECT.glow, x, y, 70, 70, 0, 0, 0, WELD, 0.5);
                lights.add({ x, y, color: '#ffb060', radius: 170, intensity: 1.6, ttl: 160 });
                for (let i = 7 + random() * 9; i > 0; i--) { const a = random() * 2 * PI, v = 1 + random() * 3.4; particles.add(KIND.spark, x, y, cos(a) * v, sin(a) * v, 16 + random() * 26, 1.3 + random() * 0.7, WELD, 6); }
            }
            if (chance(0.05)) particles.add(KIND.smoke, x, y, spread(0.2), -0.1, 150 + random() * 60, 18 + random() * 16, STEAM);
        },
        motes(x, y) { if (chance(0.16)) particles.add(KIND.mote, x, y, spread(0.2), spread(0.2), 200 + random() * 40, 1.6 + random() * 2.4, SHADE, 1.8); },

        // DLC
        dust(x, y) {
            if (chance(0.40)) particles.add(KIND.sand, x, y, 1.2 + random() * 1.6, spread(0.3), 130 + random() * 90, 0.9 + random() * 0.6, CLAY, 0.8);
            if (chance(0.03)) particles.add(KIND.smoke, x, y, 0.6 + random() * 0.5, 0.2, 190 + random() * 40, 34 + random() * 30, CLAY, 0.45);
        },
        storm(x, y, _mood, calm) { // mist, and lightning far away
            if (chance(0.06)) particles.add(KIND.smoke, x, y, 0.8, 0.3, 190 + random() * 40, 50 + random() * 50, MIST);
            if (chance(0.10)) particles.add(KIND.mote, x, y, spread(0.4), spread(0.4), 140 + random() * 60, 1.4 + random() * 1.4, SPARKLE, 1.6);
            if (!calm && chance(0.005)) lights.add({ x, y, color: '#a8c0ff', radius: 620, intensity: 0.9, ttl: 420 });
        },
        debris(x, y, mood) { // falls the way gravity points
            const gx = mood[2] * 1.5, gy = mood[3] * 1.5;
            if (chance(0.30)) particles.add(KIND.flake, x, y, gx + spread(0.12), gy + spread(0.12), 200 + random() * 40, 1.4 + random() * 2.6, DEBRIS);
            if (chance(0.16)) particles.add(KIND.mote, x, y, gx * 0.7, gy * 0.7, 200 + random() * 40, 1.6 + random() * 2, VIOLET, 1.8);
        },
        bits(x, y) { // data that rains down
            if (chance(0.28)) particles.add(KIND.sand, x, y, 0, 2.2 + random() * 3, 90 + random() * 70, 0.9 + random() * 0.6, CYAN, 1.5);
            if (chance(0.05)) particles.add(KIND.mote, x, y, 0, 0.5, 120 + random() * 60, 2, random() < 0.2 ? MAGENTA : CYAN, 1.4);
        },
        wisps(x, y) {
            if (chance(0.07)) particles.add(KIND.smoke, x, y, 1.0 + random() * 0.6, 0.15, 200 + random() * 40, 46 + random() * 60, CLOUD, 0.75);
            if (chance(0.05)) particles.add(KIND.flake, x, y, 0.8 + random() * 0.6, 0.3 + spread(0.2), 230, 2.4 + random() * 1.8, FEATHER);
        },
        incense(x, y) {
            if (chance(0.14)) particles.add(KIND.mote, x, y, spread(0.15), -0.15 - random() * 0.2, 210, 2 + random() * 1.8, GOLD, 1.5);
            if (chance(0.04)) particles.add(KIND.smoke, x, y, spread(0.15), -0.2, 190 + random() * 40, 26 + random() * 24, INCENSE);
        },
        glitter(x, y) { if (chance(0.26)) particles.add(KIND.flake, x, y, spread(0.4), 0.4 + random() * 0.5, 200 + random() * 40, 1.6 + random() * 1.4, [GOLD, MAGENTA, CYAN][Math.floor(random() * 3)], 0.6); },
        notes(x, y, mood) { // more of them on the beat
            if (chance(0.06 + 0.9 * mood[2] ** 3)) particles.add(KIND.bubble, x, y, spread(0.2), -0.3 - random() * 0.3, 60 + random() * 60, 4 + random() * 8, random() < 0.35 ? MAGENTA : CYAN, 0.8);
            if (chance(0.08)) particles.add(KIND.mote, x, y, spread(0.3), -0.2, 160 + random() * 60, 1.8 + random() * 1.4, random() < 0.35 ? MAGENTA : CYAN, 1.2);
        },
        spores(x, y) {
            if (chance(0.22)) particles.add(KIND.mote, x, y, spread(0.2), -0.1 - random() * 0.2, 180 + random() * 60, 1.8 + random() * 2.2, LIME, 1.3);
            if (chance(0.05)) particles.add(KIND.smoke, x, y, spread(0.2), -0.05, 200 + random() * 40, 34 + random() * 40, SLIME, 0.5);
        },
        sands(x, y) {
            if (chance(0.26)) particles.add(KIND.flake, x, y, 0.1 + spread(0.15), -0.12 - random() * 0.25, 200 + random() * 40, 0.9 + random(), GRAINS);
            if (chance(0.06)) particles.add(KIND.mote, x, y, spread(0.15), spread(0.15), 220, 1.8 + random() * 1.6, VIOLET, 1.3);
        },
        petals(x, y) {
            if (chance(0.22)) particles.add(KIND.flake, x, y, 0.35 + spread(0.4), 0.4 + random() * 0.4, 210 + random() * 30, 2.4 + random() * 2.4, ROSE);
            if (chance(0.06)) particles.add(KIND.mote, x, y, spread(0.2), -0.1, 200, 1.8 + random() * 1.6, BLUSH, 1.0);
        },
        scraps(x, y) {
            if (chance(0.16)) particles.add(KIND.flake, x, y, spread(0.5), spread(0.5), 200 + random() * 40, 1.6 + random() * 2.6, random() < 0.5 ? PAPER : INK);
            if (chance(0.06)) particles.add(KIND.mote, x, y, spread(0.3), spread(0.3), 180, 1.8 + random() * 1.4, TEAL, 1.4);
        },
        glints(x, y) { if (chance(0.24)) particles.add(KIND.mote, x, y, 0, 0, 60 + random() * 60, 1.4 + random() * 2.4, SILVER, 2.0); },
        soot(x, y) {
            if (chance(0.09)) particles.add(KIND.smoke, x, y, 0.5 + random() * 0.4, 0.1, 200 + random() * 40, 50 + random() * 60, SMOG);
            if (chance(0.05)) particles.add(KIND.ember, x, y, spread(0.3), -0.3, 110 + random() * 80, 1.2 + random() * 0.8, WELD, 2.4);
            if (chance(0.12)) particles.add(KIND.flake, x, y, 0.4, 0.3 + random() * 0.3, 220, 1 + random(), SOOT);
        },
        golddust(x, y) { if (chance(0.30)) particles.add(KIND.mote, x, y, spread(0.12), 0.08 + random() * 0.14, 200 + random() * 40, 1.2 + random() * 1.6, GOLD, 1.3); },
        roses(x, y) {
            if (chance(0.16)) particles.add(KIND.flake, x, y, 0.2 + spread(0.4), 0.3 + random() * 0.4, 220, 2.4 + random() * 2.4, CRIMSON);
            if (chance(0.08)) particles.add(KIND.flake, x, y, spread(0.5), 0.3 + random() * 0.3, 220, 2.2 + random() * 2, WITHERED);
        },
        dreams(x, y) {
            if (chance(0.18)) particles.add(KIND.mote, x, y, spread(0.25), spread(0.25), 210, 1.8 + random() * 2.6, random() < 0.3 ? BLUSH : LAVENDER, 1.4);
            if (chance(0.03)) particles.add(KIND.bubble, x, y, spread(0.1), -0.2 - random() * 0.2, 180 + random() * 50, 5 + random() * 11, LAVENDER, 0.5);
        },
    };

    // Fire is orange, whatever colour its hero has.
    const paint = (element, color) => (element === 'fire' ? FLAME : linearRgb(color));

    function looks(rs, i) {
        const enemy = (rs.projectileFlags[i] & PROJ_FLAG.IS_ENEMY) !== 0, type = getProjectileType(rs, i);
        const moves = hypot(rs.projectileVX[i], rs.projectileVY[i]) > 0.5;
        if (enemy) return type === 'enemy' && moves ? EFFECT.orb : null;
        return type === 'fire' && moves ? EFFECT.comet : null;
    }

    function fly(rs) {
        const { projectiles } = globalThis;
        for (let i = 0; i < rs.projectileCount; i++) {
            const kind = looks(rs, i), p = projectiles[i];
            if (kind === null || p._netHidden || p._netTwin) continue;
            const x = rs.projectileX[i], y = rs.projectileY[i], vx = rs.projectileVX[i], vy = rs.projectileVY[i], r = rs.projectileRadius[i];
            if (!seen(x, y)) continue;
            const c = paint(getProjectileType(rs, i), getProjectileColor(rs, i)), angle = atan2(vy, vx), dice = (i * 0.37) % 1;
            if (kind === EFFECT.orb) {
                add(EFFECT.orb, x, y, r * 2.9, r * 2.9, angle, 0, dice, DANGER);
                if (chance(0.35)) particles.add(KIND.spark, x, y, -vx * 0.15 + spread(0.4), -vy * 0.15 + spread(0.4), 12 + random() * 10, 1.4, DANGER, 1.2);
                continue;
            }
            const size = max(r * 2.4, 13), long = size * 2.5;
            add(EFFECT.comet, x - cos(angle) * long * 0.55, y - sin(angle) * long * 0.55, long, size * 1.15, angle, 0, dice, c, 1.9);
            if (chance(0.6)) particles.add(KIND.ember, x + spread(r), y + spread(r), -vx * 0.06 + spread(0.5), -vy * 0.06 + spread(0.5), 20 + random() * 26, 1.6 + random() * 1.4, c, 5);
            if (chance(0.10)) particles.add(KIND.smoke, x, y, -vx * 0.05, -vy * 0.05, 40 + random() * 20, 7 + r * 0.4, SOOT);
        }
    }

    // One language for every danger: the shape is what it hits, the filling
    // reaches the edge when it strikes.
    function danger(bosses, traps) {
        for (const t of traps) {
            const x = t.x + t.w / 2, y = t.y + t.h / 2;
            if (t.type === 'SPIKE' && !t.active && t.timer > SPIKES_WARN) fx.warnBox(x, y, t.w / 2, t.h / 2, (t.timer - SPIKES_WARN) / (SPIKES_COME - SPIKES_WARN));
            else if (t.type === 'LASER_BEAM' && seen(x, y, 260)) beam(x, y, t.angle, LASER_REACH);
        }
        for (const b of bosses) {
            const t = b.telegraphData;
            if (b.telegraphTimer > 0 && t?.type === 'CIRCLE') add(EFFECT.circle, t.x, t.y, t.radius + 3, t.radius + 3, 0, max(0.02, 1 - b.telegraphTimer / 60), 0, DANGER);
        }
    }
    /** Bolts of a thunderstorm. The rules know only where they hit, on the screen; core/weatherVisuals.js gives them a shape. */
    function lightning(rs, camera) {
        for (const b of rs._weatherBolts) {
            if (!b.segs) continue;
            const { x, y } = camera;
            const k = b.life / b.maxLife, end = b.segs[b.segs.length - 1];
            for (let i = 1; i < b.segs.length; i++) {
                const p = b.segs[i - 1], q = b.segs[i], long = hypot(q.x - p.x, q.y - p.y);
                add(EFFECT.beam, x + (p.x + q.x) / 2, y + (p.y + q.y) / 2, long / 2 + 3, 24, atan2(q.y - p.y, q.x - p.x), 0, 0, BOLT, 1.3 * k);
            }
            add(EFFECT.glow, x + end.x, y + end.y, 90, 90, 0, 0, 0, BOLT, 1.4 * k);
            if (struck.has(b)) continue;
            struck.add(b);
            lights.add({ x: x + end.x, y: y + end.y, color: '#b8ccff', radius: 520, intensity: 4, ttl: 260 });
            decal(x + end.x, y + end.y, 46, 0.8);
            for (let i = 0; i < 18; i++) { const a = random() * 2 * PI, v = 2 + random() * 5; particles.add(KIND.spark, x + end.x, y + end.y, cos(a) * v, sin(a) * v, 14 + random() * 18, 1.5, BOLT, 4); }
        }
    }
    /** The beam of a trap. Its core is as wide as what hurts. */
    function beam(x, y, angle, reach) {
        const ex = x + cos(angle) * reach, ey = y + sin(angle) * reach;
        add(EFFECT.beam, (x + ex) / 2, (y + ey) / 2, reach / 2, 26, angle, 0, 0, DANGER, 1.1);
        add(EFFECT.glow, ex, ey, 34, 34, 0, 0, 0, DANGER, 0.9);
        if (chance(0.7)) { const a = random() * 2 * PI, v = 0.8 + random() * 2.2; particles.add(KIND.spark, ex, ey, cos(a) * v, sin(a) * v, 12 + random() * 16, 1.3, DANGER, 3); }
        if (chance(0.10)) particles.add(KIND.smoke, ex, ey, spread(0.2), -0.2, 50 + random() * 30, 8 + random() * 5, SOOT);
    }
    /** A round danger zone, for poses: progress 0..1. */
    fx.warn = (x, y, radius, progress) => { if (progress > 0.02) add(EFFECT.circle, x, y, radius + 3, radius + 3, 0, progress, 0, DANGER, 0.8); };
    fx.warnBox = (x, y, w, h, progress) => { if (progress > 0.02) add(EFFECT.box, x, y, w + 3, h + 3, 0, progress, 0, DANGER, 0.8); };

    /** For poses that are only measured, or drawn once more as an echo. */
    fx.silent = Object.fromEntries(Object.keys(fx).filter(name => typeof fx[name] === 'function').map(name => [name, nothing]));
    return fx;
}
