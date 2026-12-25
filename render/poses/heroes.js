// heroes.js — how the heroes move. All of them share one way to stand, run, strike,
// dash and fall; `HEROES` says what each one wears and holds, and what surrounds it.
//
// `s` is the body (render/rigs.js), `p` the player. Read only what a partner's
// screen has too: core/systems/netView.js.

import { FIRE_HERO } from '../parts/fire.js';
import * as friends from '../parts/friends.js';
import { PI, SIDES, abs, atan2, clamp, cos, floor, max, min, mix, sin, turned } from './math.js';

const { WATER, ICE, PLANT, METAL, BLACK, GOBLIN_LORD, MASK_LORD, EARTH, LIGHTNING, GRAVITY, VOID, AIR, SPIRIT, CHANCE, SOUND, POISON, TIME, LOVE, PSYCHO, MIRROR, SMOKE, LIGHT, THORN, DREAM } = friends;
const TURN = 2 * PI;
const ring = (n, f) => { for (let i = 0; i < n; i++) f(i * TURN / n, i); };
/** Jumps between fixed values, `rate` times per step. */
const jitter = (s, n, rate) => { const v = sin(floor(s.time * rate + s.seed) * 12.9898 + n * 78.233) * 43758.5453; return v - floor(v) - 0.5; };

/**
 * suit    parts: torso, head, arm, hand, foot, cape (all but the first two may be missing)
 * glow    what shines in the hands
 * stiff   how far the cape swings
 * under, over   (s, p, put, fx, h) before and after the body; `h`: where the hands are
 * hold    (s, p, put, fx, h) between arms and body
 */
export const HEROES = {
    // Red helmet, plates of magma, a cape that burns at its hem.
    fire: {
        suit: FIRE_HERO, glow: '#ff7a20', palms: 1,
        under(s, p, put, fx) { const c = s.cape, end = c[c.length - 1], last = c[c.length - 2]; fx.cape(s, end.x, end.y, atan2(end.y - last.y, end.x - last.x), s.run); },
        form(s, p, put, fx) { fx.ablaze(s); },
    },

    water: {
        suit: WATER, glow: '#40a8ff', palms: 0.8, sheer: 0.85,
        hold(s, p, put, fx, h) { // rings of water run down both arms
            for (const side of SIDES) {
                const x0 = 0, y0 = side * 0.62, [x1, y1] = side > 0 ? [h.rx, h.ry] : [h.lx, h.ly], a = atan2(y1 - y0, x1 - x0);
                for (let i = 0; i < 3; i++) { const t = (s.time * 0.012 + i / 3 + (side > 0 ? 0 : 0.17)) % 1, wide = sin(t * PI); put(WATER.coil, mix(x0, x1, 0.1 + t * 1.05), mix(y0, y1, 0.1 + t * 1.05), a, 0.75, side * (0.35 + 0.75 * wide), 34); }
            }
            fx.drops(s, -0.4, 0, 0.10 + s.run * 0.22, '#7cc8ff');
        },
        form(s, p, put, fx) { ring(6, (a, i) => { const t = a + s.time * 0.07; put(WATER.coil, cos(t) * 1.55, sin(t) * 1.55, t, 1.6, 1.6 * (i % 2 ? 1 : -1), 20); }); fx.drops(s, 0, 0, 0.7, '#9cd8ff'); },
    },

    ice: {
        suit: ICE, glow: '#a8e4ff', palms: 0.5,
        over(s, p, put, fx) { fx.mist(s, -0.3, 0, 0.05 + s.run * 0.06, '#8fb8d8'); fx.sparkle(s, sin(s.time * 0.3) * 0.9, cos(s.time * 0.37) * 0.9, 0.05, '#d8f4ff'); },
        form(s, p, put, fx) { ring(8, a => { const t = a - s.time * 0.02; put(ICE.hand, cos(t) * 1.35, sin(t) * 1.35, t, 0.9, 0.9, 24); }); fx.mist(s, 0, 0, 0.35, '#a8cce8'); },
    },

    plant: {
        suit: PLANT, glow: '#6cf060', palms: 0.6,
        hold(s, p, put, fx, h) { const y0 = 0.62, a = atan2(h.ry - y0, h.rx); put(PLANT.vine, h.rx * 0.55, mix(y0, h.ry, 0.55), a, 0.95, 0.95, 32); },
        over(s, p, put, fx) { put(PLANT.bud, 0.02, -0.72, s.time * 0.004, 0.9 + 0.04 * sin(s.time * 0.05), 0.9, 52); fx.leaves(s, 0.03 + s.run * 0.05); },
        form(s, p, put, fx) { ring(5, a => { const t = a + s.time * 0.018; put(PLANT.bud, cos(t) * 1.5, sin(t) * 1.5, t * 2, 1.3, 1.3, 22); }); fx.leaves(s, 0.3); },
    },

    metal: {
        suit: { ...METAL, hand: METAL.gauntlet }, glow: '#9cc8ff', palms: 0.25, heavy: true,
        under(s, p, put, fx) { // its shell: what hits it now does nothing
            if (!(p.invincibleTimer > 0)) return;
            ring(10, (a, i) => { const t = a + s.time * 0.05, far = 1.45 + 0.08 * sin(s.time * 0.2 + i); put(METAL.scrap[i % 3], cos(t) * far, sin(t) * far, t * 2 + i, 1.35, 1.35, 44); });
            fx.shield(s);
        },
        over(s, p, put, fx, h) { ring(4, (a, i) => { const t = a + s.time * 0.035, far = 0.44 + 0.05 * sin(s.time * 0.08 + i); put(METAL.scrap[i % 3], h.rx + 0.30 + cos(t) * far, h.ry + sin(t) * far, t * 1.5, 0.55, 0.55, 40); }); },
        form(s, p, put, fx) { ring(12, (a, i) => { const t = a - s.time * 0.03, far = 1.6 + 0.2 * sin(s.time * 0.05 + i * 2); put(METAL.scrap[i % 3], cos(t) * far, sin(t) * far, t * 3 + i, 1.1, 1.1, 30); }); fx.arc(s, h2(s, 0), h2(s, 1), h2(s, 2), h2(s, 3), '#b8d8ff', 0.8); },
    },

    black: {
        suit: BLACK, glow: '#9a50ff', palms: 1, reach: 150,
        under(s, p, put, fx) { fx.mist(s, -0.7, 0, 0.16 + s.run * 0.15, '#2a1f40'); fx.mist(s, -0.2, sin(s.time) * 0.8, 0.10, '#1c1430'); },
        form(s, p, put, fx) { fx.mist(s, sin(s.time * 0.9), cos(s.time * 1.3), 0.8, '#3a2260'); },
    },

    // ── Evil Mode ───────────────────────────────────────────────────────────
    green_goblin: {
        suit: GOBLIN_LORD, glow: '#ffb030', palms: 0, floats: true, size: 1,
        under(s, p, put, fx) { const bank = 1 - 0.10 * abs(s.sway); put(GOBLIN_LORD.glider, 0.02, 0, s.sway * 0.10, 1, bank, 6); for (const side of SIDES) fx.glow(s, -0.78, side * 0.20, 0.30 + s.run * 0.30, '#ff9030', 0.9 + s.run * 1.6); },
        hold(s, p, put, fx, h) { put(GOBLIN_LORD.pumpkin, h.rx + 0.24, h.ry, 0.3, 1 - s.shot, 1 - s.shot, 34); fx.glow(s, h.rx + 0.30, h.ry, 0.4, '#ff9a30', 0.9 * (1 - s.shot)); fx.sparkle(s, h.rx + 0.24, h.ry, 0.10, '#ffc060'); },
        form(s, p, put, fx) { ring(5, a => { const t = a + s.time * 0.05; put(GOBLIN_LORD.pumpkin, cos(t) * 1.6, sin(t) * 1.6, t, 0.9, 0.9, 30); fx.glow(s, cos(t) * 1.6, sin(t) * 1.6, 0.5, '#ff9a30', 0.9); }); },
    },
    makuta: {
        suit: MASK_LORD, glow: '#a040ff', palms: 0.8, size: 1, cape: 0.9,
        under(s, p, put, fx) { ring(5, (a, i) => { const t = a + 0.25 * sin(s.time * 0.03 + i), far = 1.05 + 0.18 * sin(s.time * 0.05 + i * 1.7); s.solid(0.4); s.tint([20, 8, 36], 0.9); put(MASK_LORD.hand, cos(t) * far, sin(t) * far, t, 1.1, 0.7, 5); }); s.tint(null); s.solid(1); fx.mist(s, -0.5, 0, 0.25, '#241236'); },
        over(s, p, put, fx) { for (const side of SIDES) fx.glow(s, 0.36, side * 0.13, 0.16, '#ff5a20', 1.4 + 0.5 * sin(s.time * 0.15)); },
        form(s, p, put, fx) { fx.mist(s, sin(s.time * 0.9) * 1.2, cos(s.time * 1.3) * 1.2, 0.9, '#30164a'); },
    },

    // ── DLC ─────────────────────────────────────────────────────────────────
    earth: {
        suit: { ...EARTH, hand: EARTH.fist }, glow: '#ffae3a', palms: 0.15, heavy: true,
        /** Rolled up into a boulder: nothing else is to be seen. */
        instead(s, p, put, fx) {
            if (!p.isRolling) return false;
            s.turn += s.pace / s.radius * 0.35 * s.dt;
            const speed = clamp((p.momentum || 0) / (p.maxMomentum || 100));
            put(EARTH.ball, 0, 0, s.turn + s.way - s.face, 1.02, 1.02, 40);
            fx.dirt(s, 0.15 + speed * 0.7);
            fx.glow(s, 0, 0, 1.5, '#ffae3a', 0.15 + speed * 0.5 + (p.transformActive ? 0.8 : 0));
            return true;
        },
        over(s, p, put, fx) {
            const near = 1 - s.shot * 0.2;
            for (const [i, [x, y, a]] of [[0.02, 1.10, 0.2], [-0.62, 0.72, 1.1]].entries()) for (const side of SIDES) { const lift = 0.05 * sin(s.time * 0.05 + i * 2 + side); put(EARTH.slab, (x + lift) * near, side * (y + lift) * near, side * (a + lift), 0.95, side * 0.95, 48 + i * 4); }
            fx.dirt(s, 0.02 + s.run * 0.06);
        },
        form(s, p, put) { ring(7, a => { const t = a + s.time * 0.025; put(EARTH.slab, cos(t) * 1.65, sin(t) * 1.65, t + 1.5, 1.2, 1.2, 30); }); },
    },

    lightning: {
        suit: LIGHTNING, glow: '#ffe04a', palms: 0.9,
        over(s, p, put, fx, h) {
            const charge = clamp((p.staticCharge || 0) / (p.maxStaticCharge || 100)), wild = 0.35 + charge * 0.5 + s.run * 0.15;
            if (sin(s.time * 0.55 + s.seed) > 0.55 - wild * 0.6) fx.arc(s, h.rx + 0.1, h.ry, h.lx + 0.1, h.ly, '#ffe88a', 0.7 + charge);
            if (sin(s.time * 0.8) > 0.7 - wild * 0.5) { const side = jitter(s, 1, 0.2) > 0 ? 1 : -1; fx.arc(s, -0.3, side * 0.5, -1.05 + jitter(s, 2, 0.2) * 0.4, side * (0.85 + jitter(s, 3, 0.2) * 0.3), '#fff2b0', 0.8 + charge); }
            fx.sparkle(s, -0.6, jitter(s, 4, 0.5) * 1.4, 0.10 + s.run * 0.2 + charge * 0.2, '#ffe04a');
        },
        form(s, p, put, fx) { ring(3, a => { const t = a + s.time * 0.11; fx.arc(s, cos(t) * 0.6, sin(t) * 0.6, cos(t + 0.5) * 1.9, sin(t + 0.5) * 1.9, '#fff0a0', 1.5); }); },
    },

    gravity: {
        suit: GRAVITY, glow: '#b060ff', palms: 0.35, floats: true,
        hold(s, p, put, fx, h) { const pull = 1 + s.shot * 0.35 + 0.04 * sin(s.time * 0.09); put(GRAVITY.orb, h.lx + 0.30, h.ly, s.time * 0.04, pull, pull, 46); fx.glow(s, h.lx + 0.30, h.ly, 0.55, '#a050ff', 0.8 + s.shot * 1.6); },
        over(s, p, put) { for (const [i, [x, y, a, k]] of [[-0.02, 0.88, 0.4, 1], [-0.55, 0.66, 1.4, 0.72], [0.34, 1.02, 0.9, 0.6]].entries()) for (const side of SIDES) { const lift = sin(s.time * 0.035 + i * 1.9 + side) * 0.06; put(GRAVITY.shard, x + lift, side * (y + lift), side * a + s.time * 0.002 * (i + 1), k, side * k, 46 + i * 5); } },
        form(s, p, put) { ring(8, (a, i) => { const t = a - s.time * 0.05, far = 1.5 + 0.25 * sin(i * 2.4); put(GRAVITY.shard, cos(t) * far, sin(t) * far, t * 2, 0.7, 0.7, 26); }); },
    },

    void: {
        suit: VOID, glow: '#30e8ff', palms: 0.2,
        hold(s, p, put, fx, h) { put(VOID.blade, h.rx + 0.40 * cos(h.ra), h.ry + 0.40 * sin(h.ra), h.ra + (s.swing >= 0 ? 0.3 : 0.35), 1, 1, 42); },
        over(s, p, put) { // its picture slips for a moment
            if (jitter(s, 7, 0.10) < 0.34 - s.run * 0.1 && !p.transformActive) return;
            const x = jitter(s, 1, 0.35) * 0.5, y = jitter(s, 2, 0.35) * 0.5;
            s.solid(0.42);
            s.tint([40, 235, 255], 0.75); put(VOID.head, 0.11 + x, y, 0, 1.3, 1.3, 47); put(VOID.torso, x, y, 0, 1, 1, 37);
            s.tint([255, 40, 190], 0.75); put(VOID.head, 0.11 - x, -y, 0, 1.3, 1.3, 47); put(VOID.torso, -x, -y, 0, 1, 1, 37);
            s.tint(null); s.solid(1);
        },
        form(s, p, put, fx) { fx.sparkle(s, jitter(s, 3, 0.5) * 2.6, jitter(s, 4, 0.5) * 2.6, 0.8, '#40f0ff'); },
    },

    air: {
        suit: AIR, glow: '#80ffe8', palms: 0.4, floats: true,
        under(s, p, put, fx) {
            const flap = sin(s.time * (0.07 + s.run * 0.10)), open = 0.92 + 0.10 * flap - s.dash * 0.25;
            for (const side of SIDES) put(AIR.wing, -0.42, side * 0.84 * open, side * (0.12 + 0.10 * flap + s.dash * 0.5), 1, side * open, 20 + flap * 5);
            fx.mist(s, -0.9, sin(s.time * 0.4) * 0.7, s.run * 0.16, '#9cd8d0');
        },
        form(s, p, put, fx) { for (const k of [0, PI]) fx.mist(s, sin(s.time * 0.31 + k) * 2.1, cos(s.time * 0.31 + k) * 2.1, 0.35, '#6cb8b0'); },
    },

    spirit: {
        suit: SPIRIT, glow: '#ffd070', palms: 0.7, floats: true,
        under(s, p, put, fx) { put(SPIRIT.halo, -0.16, 0, s.time * 0.006, 1.12, 1.12, 12); fx.glow(s, -0.16, 0, 1.6, '#ffc850', 0.28); },
        over(s, p, put) { ring(9, a => { const t = a + s.time * 0.018; put(SPIRIT.bead, cos(t) * 1.12, sin(t) * 1.12, 0, 0.9, 0.9, 44); }); },
        form(s, p, put, fx) { put(SPIRIT.halo, 0, 0, -s.time * 0.02, 2.3, 2.3, 8); fx.sparkle(s, sin(s.time) * 1.8, cos(s.time) * 1.8, 0.5, '#ffe08a'); },
    },

    chance: {
        suit: CHANCE, glow: '#ff5ab0', palms: 0.3,
        hold(s, p, put, fx, h) {
            put(CHANCE.fan, h.lx + 0.16, h.ly, 0.1 + 0.06 * sin(s.time * 0.06), 1, 1, 34);
            ring(2, (a, i) => { const t = a + s.time * 0.08, far = 0.30 + s.shot * 0.5, x = h.rx + 0.22 + cos(t) * far, y = h.ry + sin(t) * far; put(CHANCE.die, x, y, s.time * (i ? 0.07 : -0.05), 1, 1, 48); fx.glow(s, x, y, 0.32, '#ff7a30', 0.9); fx.sparkle(s, x, y, 0.06, '#ff9a40'); });
        },
        form(s, p, put, fx) { ring(6, (a, i) => { const t = a + s.time * 0.05; put(CHANCE.die, cos(t) * 1.6, sin(t) * 1.6, s.time * 0.09 + i, 1.7, 1.7, 30); fx.glow(s, cos(t) * 1.6, sin(t) * 1.6, 0.5, '#ff5ab0', 0.7); }); },
    },

    sound: {
        suit: SOUND, glow: '#8ad8ff', palms: 0.35,
        over(s, p, put, fx) { const beat = max(0, sin(s.time * 0.21)) ** 4 + s.shot * 0.8; for (const side of SIDES) { put(SOUND.cone, -0.04, side * 0.68, 0, 1 + beat * 0.16, 1 + beat * 0.16, 50); fx.glow(s, -0.04, side * 0.68, 0.45, '#60d0ff', 0.2 + beat * 0.8); } },
        form(s, p, put, fx) { const t = (s.time * 0.03) % 1; fx.aura(s, s.radius * (1.4 + t * 2.4), '#8ad8ff'); },
    },

    poison: {
        suit: POISON, glow: '#a0ff40', palms: 0.6,
        over(s, p, put, fx) {
            const slosh = s.sway * 0.08;
            for (const [i, y] of [-0.36, 0, 0.36].entries()) { put(POISON.flasks[i], -0.60 - (y ? 0 : 0.06), y, PI + y * 0.9 + slosh, 0.95, 0.95, 40); fx.glow(s, -0.64, y, 0.26, ['#7cff3a', '#b060ff', '#ffb030'][i], 0.55); }
            fx.mist(s, -0.6, 0, 0.05 + s.run * 0.05, '#5a8a1c');
        },
        form(s, p, put, fx) { fx.poisoned(s, 1); fx.mist(s, sin(s.time) * 1.2, cos(s.time * 1.2) * 1.2, 0.8, '#6aa020'); },
    },

    time: {
        suit: TIME, glow: '#ffcf70', palms: 0.4, trail: true,
        under(s, p, put) { s.solid(0.55); put(TIME.dial, 0, 0, s.time * 0.004 - s.face, 0.95, 0.95, 4); s.solid(1); },
        hold(s, p, put, fx, h) { put(TIME.glass, h.lx + 0.26, h.ly, PI / 2 + 0.12 * sin(s.time * 0.05), 0.95, 0.95, 44); fx.glow(s, h.lx + 0.26, h.ly, 0.42, '#ffc050', 0.7); },
        form(s, p, put, fx) { put(TIME.dial, 0, 0, -s.time * 0.05 - s.face, 1.35, 1.35, 5); fx.sparkle(s, sin(s.time) * 1.6, cos(s.time) * 1.6, 0.5, '#ffe08a'); },
    },

    love: {
        suit: LOVE, glow: '#ff6aa8', palms: 0.6,
        over(s, p, put) { const full = clamp((p.affection || 0) / 100); ring(3, (a, i) => { const t = a + s.time * 0.028, beat = (0.72 + full * 0.4) * (1 + 0.14 * sin(s.time * 0.16 + i)); put(LOVE.heart, cos(t) * 1.18, sin(t) * 1.18, t, beat, beat, 52); }); },
        form(s, p, put) { ring(6, a => { const t = a - s.time * 0.04; put(LOVE.heart, cos(t) * 1.8, sin(t) * 1.8, t, 1.3, 1.3, 40); }); },
    },

    psycho: {
        suit: PSYCHO, glow: '#40ffd8', palms: 0.5, floats: true, sheer: 0.8,
        over(s, p, put) { // its outline doubles
            const far = 0.10 + 0.08 * sin(s.time * 0.06) + s.shot * 0.2 + (p.transformActive || p.hysteriaActive ? 0.25 : 0), a = s.time * 0.05;
            s.solid(0.32); s.tint([60, 255, 220], 0.6);
            put(PSYCHO.head, 0.11 + cos(a) * far, sin(a) * far, 0.05, 1.36, 1.36, 45);
            s.tint([255, 80, 220], 0.6);
            put(PSYCHO.head, 0.11 - cos(a) * far, -sin(a) * far, -0.05, 1.36, 1.36, 45);
            s.tint(null); s.solid(1);
        },
        form(s, p, put) { ring(4, a => { const t = a + s.time * 0.04; s.solid(0.4); put(PSYCHO.head, cos(t) * 1.5, sin(t) * 1.5, t, 1.1, 1.1, 30); }); s.solid(1); },
    },

    mirror: {
        suit: MIRROR, glow: '#a8dcff', palms: 0.3,
        hold(s, p, put, fx, h) { const up = p.shieldActive ? 1 : 0, a = -0.25 * (1 - up); put(MIRROR.shield, h.lx + 0.20 + up * 0.10, mix(h.ly, -0.10, up * 0.7), a, 1 + up * 0.25, 1 + up * 0.35, 50); if (up) fx.glow(s, 0.9, 0, 0.9, '#a8dcff', 0.8); },
        over(s, p, put, fx) { fx.sparkle(s, sin(s.time * 0.5) * 0.7, cos(s.time * 0.43) * 0.8, 0.05, '#ffffff'); },
        form(s, p, put) { ring(5, a => { const t = a + s.time * 0.03; put(MIRROR.shield, cos(t) * 1.55, sin(t) * 1.55, t, 0.8, 0.8, 34); }); },
    },

    smoke: {
        suit: SMOKE, glow: '#e0e8f0', palms: 0.2, floats: true, sheer: 0.8,
        under(s, p, put, fx) { fx.mist(s, -0.5, 0, 0.7, '#4a4d54'); fx.mist(s, -0.9, sin(s.time * 0.7) * 0.6, 0.5, '#5c6068'); },
        hold(s, p, put, fx, h) { const swell = 1 + 0.06 * sin(s.time * 0.08) + s.shot * 0.3; put(SMOKE.orb, h.rx + 0.26, h.ry, s.time * 0.03, swell, swell, 46); fx.glow(s, h.rx + 0.26, h.ry, 0.5, '#d8e4f4', 0.6 + s.shot); },
        form(s, p, put, fx) { fx.mist(s, sin(s.time * 0.9) * 1.4, cos(s.time * 1.1) * 1.4, 1, '#6c7078'); },
    },

    // ── Drafts: no title picture shows these three ─────────────────────────
    light: {
        suit: LIGHT, glow: '#fff0b0', palms: 0.8, draft: true,
        under(s, p, put, fx) { put(LIGHT.ring, -0.14, 0, 0, 1.15, 1.15, 14); fx.glow(s, 0, 0, 1.9, '#fff0c0', 0.35); },
        form(s, p, put, fx) { fx.glow(s, 0, 0, 3.2, '#fff4d0', 0.25); },
    },
    thorn: {
        suit: THORN, glow: '#ff4a5a', palms: 0.3, draft: true,
        hold(s, p, put, fx, h) { put(THORN.whip, h.rx + 0.86 * cos(h.ra - 0.25), h.ry + 0.86 * sin(h.ra - 0.25), h.ra - 0.25 + 0.05 * sin(s.time * 0.1), 0.95, 0.95, 32); },
        form(s, p, put) { ring(6, a => { const t = a + s.time * 0.03; put(THORN.whip, cos(t) * 1.4, sin(t) * 1.4, t + 1.3, 0.6, 0.9, 12); }); },
    },
    dream: {
        suit: DREAM, glow: '#c8a8ff', palms: 0.6, floats: true, draft: true,
        over(s, p, put, fx) { ring(3, (a, i) => { const t = a + s.time * 0.022; put(DREAM.star, cos(t) * 1.2, sin(t) * 1.2, s.time * 0.03 + i, 0.8, 0.8, 54); }); fx.sparkle(s, sin(s.time) * 1.1, cos(s.time * 1.3) * 1.1, 0.08, '#e8d8ff'); },
        form(s, p, put, fx) { fx.sparkle(s, sin(s.time) * 2, cos(s.time * 1.3) * 2, 0.7, '#e8d8ff'); },
    },
};

const h2 = (s, i) => jitter(s, 20 + i, 0.25) * 2.4; // somewhere around the body

/** Lies on the ground, head first. `t`: 0 = stands, 1 = lies. */
function lie(s, { suit }, put, t) {
    const roll = 0.35 * t;
    s.tint([18, 14, 20], 0.30 * t);
    if (suit.cape) put(suit.cape, -0.55 - 0.3 * t, 0, PI + PI, 0.9, 1.05, 6);
    if (suit.foot) for (const side of SIDES) put(suit.foot, -0.55 - 0.65 * t, side * (0.26 + 0.12 * t), side * 0.3 * t, 1.25, 1.25, 8);
    for (const side of SIDES) {
        const x = mix(0.6, 0.15 + side * 0.35, t), y = side * mix(0.6, 1.10, t);
        if (suit.arm) s.link(suit.arm, 0, side * 0.62, x, y, 0.56, 12);
        put(suit.hand, x, y, side * (0.4 + t * 0.8), 1.25, 1.25 * side, 13);
    }
    put(suit.torso, 0, 0, roll * 0.4, 1, 1, 24);
    put(suit.head, 0.11 + 0.58 * t, 0.10 * t, roll + 0.5 * t, 1.3, 1.3, 28);
    s.tint(null);
}

/** Any hero. */
export function poseHero(s, p, put, fx) {
    const hero = HEROES[p.type], { suit } = hero;
    s.sway += (turned(s.face, s.way) * s.run - s.sway) * min(1, 0.12 * s.dt);
    if (s.down > 0.02) { lie(s, hero, put, s.down); return; }
    if (hero.instead?.(s, p, put, fx)) return;
    const step = sin(s.walk), along = turned(s.face, s.way), run = s.run, dash = s.dash, size = hero.size ?? 1.3;

    // Where it has been: when it dashes, and always for the one who bends time.
    if (s.trail.length && (dash > 0.1 || hero.trail && run > 0.3)) for (const [i, t] of s.trail.entries()) {
        const [x, y] = s.within(t.x, t.y);
        s.solid(0.34 * (1 - (i + 1) / (s.trail.length + 1)));
        s.tint(hero.trace, 0.7);
        put(suit.torso, x, y, t.face - s.face, 1, 1, 10);
        put(suit.head, x + 0.11, y, t.face - s.face, size, size, 12);
        s.tint(null); s.solid(1);
    }

    if (suit.foot && !hero.floats) for (const side of SIDES) put(suit.foot, cos(along) * side * step * 0.36 * run - 0.05, side * 0.30 + sin(along) * side * step * 0.30 * run, along * 0.4 * run, 1, 1, 8);

    const swing = s.swing, twist = swing >= 0 ? mix(-0.45, 0.45, swing) : -s.shot * 0.22 + step * 0.06 * run;
    let rx = 0.62 + step * 0.16 * run + s.shot * 0.48, ry = 0.60 - s.shot * 0.34, ra = -0.2;
    let lx = 0.60 - step * 0.16 * run - s.shot * 0.12, ly = -0.60;
    if (swing >= 0) { const a = mix(-1.15, 1.15, swing * swing * (3 - 2 * swing)); rx = cos(a) * 0.98; ry = sin(a) * 0.98; ra = atan2(ry, rx); }
    if (dash > 0) { rx = mix(rx, -0.25, dash); lx = mix(lx, -0.25, dash); ry = mix(ry, 0.78, dash); ly = mix(ly, -0.78, dash); ra = mix(ra, 2.6, dash); } // arms back
    if (s.cast > 0) { rx = mix(rx, 0.78, s.cast); lx = mix(lx, 0.78, s.cast); ry = mix(ry, 0.36, s.cast); ly = mix(ly, -0.36, s.cast); }                // both hands forward
    if (s.joy > 0) { const bounce = 0.08 * abs(sin(s.time * 0.12)); rx = mix(rx, 0.10 + bounce, s.joy); lx = mix(lx, 0.10 + bounce, s.joy); ry = mix(ry, 0.98, s.joy); ly = mix(ly, -0.98, s.joy); } // arms up
    const lift = 1.25 * (1 + s.joy * 0.25), h = { rx, ry, lx, ly, ra };

    hero.under?.(s, p, put, fx, h);
    if (suit.cape) {
        const c = s.cape;
        if (hero.sheer) s.solid(hero.sheer);
        for (let i = c.length - 1; i > 0; i--) s.ribbon(suit.cape, i - 1, c.length - 1, c[i - 1], c[i], 1 + 0.03 * i + 0.04 * sin(s.time * 0.14 - i * 0.7), 14 + (c.length - i) * 1.5);
        if (hero.sheer) s.solid(1);
    }
    const shoulder = side => [-0.04 * cos(twist) - side * 0.62 * sin(twist), side * 0.62 * cos(twist)];
    if (suit.arm) { s.link(suit.arm, ...shoulder(1), rx, ry, 0.56, 24); s.link(suit.arm, ...shoulder(-1), lx, ly, 0.56, 24); }
    hero.hold?.(s, p, put, fx, h);
    put(suit.hand, rx, ry, swing >= 0 ? ra : dash > 0.3 ? 2.6 : -0.2, lift, lift, 26 + s.joy * 40);
    put(suit.hand, lx, ly, dash > 0.3 ? -2.6 : 0.2, lift, -lift, 26 + s.joy * 40);
    const breath = 1 + 0.015 * sin(s.time * 0.06), lean = dash * 0.10;
    put(suit.torso, lean, 0, twist, breath + dash * 0.12, 1 - dash * 0.08, 36);
    put(suit.head, 0.11 + lean * 1.6, 0, twist * 0.35, size, size, 46);
    hero.over?.(s, p, put, fx, h);

    const heat = p.transformActive ? 1 : 0, palms = hero.palms, c = hero.glow;
    if (palms) {
        fx.glow(s, rx + 0.14, ry, 0.34 + s.shot * 0.4 + heat * 0.25, c, (0.55 + s.shot * 2.4 + heat * 1.6) * palms);
        fx.glow(s, lx + 0.14, ly, 0.30 + heat * 0.25, c, (0.45 + heat * 1.6) * palms);
    } else if (s.shot > 0) fx.glow(s, rx + 0.14, ry, 0.4, c, s.shot * 2.4);
    if (s.cast > 0) fx.glow(s, 0.95, 0, 0.5 + s.cast * 0.8, c, s.cast * 2.6);
    if (heat) { if (p.type !== 'fire') fx.rage(s, c); hero.form?.(s, p, put, fx, h); }
    if (p.isGolden) { fx.glow(s, 0, 0, 2.3, '#ffc840', 0.22); fx.sparkle(s, sin(s.time * 0.7) * 1.1, cos(s.time * 0.9) * 1.1, 0.16, '#ffe08a'); }
    if (hero.reach) fx.aura(s, hero.reach, c);
}

/** Red, green, blue of a hero's glow, for its shadows. */
for (const hero of Object.values(HEROES)) hero.trace = [1, 3, 5].map(i => parseInt(hero.glow.slice(i, i + 2), 16));
/** Drafts are shown only to whoever asks for them (`p.draft`, npm run visual). */
export const hasPose = p => !!HEROES[p.type] && (!HEROES[p.type].draft || !!p.draft);
