// effects.js — what shines: shots, blades, danger marks, glows and particles.
// They are drawn into the lit picture, so they are light and not paint.
//
// Reads the game state and changes nothing. The simulation may ask for a blast
// with `globalThis.gameEffects?.blast(…)`; that does not exist on the server.

import { viewNow } from '../core/viewClock.js';
import { getProjectileColor, getProjectileType, PROJ_FLAG } from '../core/systems/projectileSystem.js';
import { particleColor } from '../core/systems/particleSystem.js';
import { createList } from './list.js';
import { createParticles, KIND } from './particles.js';
import { linearRgb } from './color.js';

export const EFFECT = { glow: 0, orb: 1, comet: 2, blade: 3, circle: 4, box: 5, ring: 6, burst: 7, shield: 8 }; // effect.frag
const STEP = 1000 / 60;
const DANGER = [2.1, 0.20, 0.06];        // the one colour of danger, as light
const FLAME = [1, 0.145, 0.009];           // orange; paint would be red, but fire is not
const CRIT = [1, 0.62, 0.05];
const SHIELD = [0.10, 0.42, 1.1];
const SPIKES_WARN = 160, SPIKES_COME = 200; // Trap.update
const SOOT = [0.03, 0.026, 0.026], ROCK = [0.10, 0.075, 0.065], DUST = [0.16, 0.12, 0.10];

const { sin, cos, atan2, hypot, random, PI, min, max } = Math;
const spread = v => (random() - 0.5) * 2 * v;

const nothing = () => {};
/** For poses that are only measured, not shown. */
const SILENT = { warn: nothing, glow: nothing, shield: nothing, muzzles: nothing, sparkle: nothing, smoke: nothing, cape: nothing, ablaze: nothing };

export function createEffects(device, { lights, wave, decal, flare }) {
    const list = createList(768, 12), particles = createParticles(device);
    const short = [];      // bursts and rings with a lifetime
    let now = viewNow(), dt = 0, area = null, run = null;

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
        silent: SILENT, seen,

        // For poses: places are in the character's own space (rigs.js).
        glow(s, px, py, size, color, strength) { const [x, y] = s.at(px, py); add(EFFECT.glow, x, y, size * s.radius, size * s.radius, 0, 0, 0, linearRgb(color), strength); },
        sparkle(s, px, py, rate, color) {
            if (!chance(rate)) return;
            const [x, y] = s.at(px, py);
            particles.add(KIND.spark, x, y, spread(1.1), spread(1.1) - 0.4, 14 + random() * 14, 1.6 + random(), linearRgb(color), 5);
        },
        smoke(s, x, y, rate) { if (chance(rate)) particles.add(KIND.smoke, x, y, spread(0.15), -0.25, 80 + random() * 50, 9 + random() * 7, SOOT); },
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
        fallen(s) {
            if (!seen(s.x, s.y)) return;
            const n = Math.round(6 + s.radius * 0.3);
            for (let i = 0; i < n; i++) { const a = random() * 2 * PI, v = 0.8 + random() * 2.6; particles.add(KIND.chip, s.x, s.y, cos(a) * v, sin(a) * v, 34 + random() * 26, 2 + random() * s.radius * 0.11, ROCK); }
            for (let i = 0; i < 4; i++) particles.add(KIND.smoke, s.x + spread(8), s.y + spread(8), spread(0.8), spread(0.8), 40 + random() * 30, s.radius * (0.5 + random() * 0.4), DUST);
            decal(s.x, s.y, s.radius * 1.5, 0.45);
        },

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

        /** Embers that rise from the ground all over the picture. */
        embers() {
            if (chance(0.45)) particles.add(KIND.ember, area.left + random() * (area.right - area.left), area.top + random() * (area.bottom - area.top) * 1.15, spread(0.25), -0.2 - random() * 0.5, 120 + random() * 120, 1.5 + random() * 1.6, FLAME, 3 + random() * 4);
        },

        /** Is this shot drawn here, and not on the canvas? */
        shows: (rs, i) => looks(rs, i) !== null,

        collect(rs, { traps }) {
            danger(rs.bossInstances, traps);
            fly(rs);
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
        for (const t of traps) if (t.type === 'SPIKE' && !t.active && t.timer > SPIKES_WARN) fx.warnBox(t.x + t.w / 2, t.y + t.h / 2, t.w / 2, t.h / 2, (t.timer - SPIKES_WARN) / (SPIKES_COME - SPIKES_WARN));
        for (const b of bosses) {
            const t = b.telegraphData;
            if (b.telegraphTimer > 0 && t?.type === 'CIRCLE') add(EFFECT.circle, t.x, t.y, t.radius + 3, t.radius + 3, 0, max(0.02, 1 - b.telegraphTimer / 60), 0, DANGER);
        }
    }
    /** A round danger zone, for poses: progress 0..1. */
    fx.warn = (x, y, radius, progress) => { if (progress > 0.02) add(EFFECT.circle, x, y, radius + 3, radius + 3, 0, progress, 0, DANGER, 0.8); };
    fx.warnBox = (x, y, w, h, progress) => { if (progress > 0.02) add(EFFECT.box, x, y, w + 3, h + 3, 0, progress, 0, DANGER, 0.8); };

    return fx;
}
