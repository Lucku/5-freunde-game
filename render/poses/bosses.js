// bosses.js — how the bosses of the base game move. The others: dlcBosses.js.
//
// body(s, put, fx, b)     the boss itself; also drawn for its echoes and decoys
// around(s, put, fx, b)   before it: what it leaves on the ground, bombs, rings
// floats   it does not come down from above, it opens up out of nothing
// cape     length of its cloth, see render/rigs.js
//
// `s` as for the enemies, and `phase` (1 to 4), `rage` (0 or 1: is it past the
// first), `slam` (0..1, telegraph). `b` is the boss, online its ghost: read only
// what core/systems/bossView.js or the snapshot carries.

import { SIEGE } from '../parts/tank.js';
import { BEAST, BLADES, MASTER, PRANKSTER, SERPENT, STAR, THRONE } from '../parts/bosses.js';
import { PI, SIDES, abs, clamp, cos, max, min, mix, sin, turned } from './math.js';

const TURN = 2 * PI;
export const ring = (n, f) => { for (let i = 0; i < n; i++) f(i * TURN / n, i); };

export const BASE_BOSSES = {
    // The hull follows the tracks, the mask follows its target.
    TANK: { debris: '#6a6470', body(s, put, fx) {
        const slam = s.slam, up = slam > 0 ? sin(min(slam / 0.85, 1) * PI * 0.5) * (slam > 0.93 ? (1 - slam) / 0.07 : 1) : 0;
        s.turn += (0.004 + s.wind * 0.09) * s.dt;      // spins up before it fires
        const size = 1 + up * 0.13 - s.shot * 0.02, shake = s.rage * 0.008 * sin(s.time * 1.7);
        const way = turned(s.face, s.way);
        put(s.rage ? SIEGE.broken : SIEGE.hull, shake, shake, way, size, size, 62 + up * 60);
        for (const side of SIDES) {
            const x = cos(way) * -0.80 - sin(way) * side * 0.46, y = sin(way) * -0.80 + cos(way) * side * 0.46;
            put(SIEGE.stack, x * size, y * size, 0, size, size, 80 + up * 60);
            fx.smoke(s, x * size, y * size, 0.05 + s.rage * 0.08);
        }
        const kick = 1 + s.shot * 0.10;
        put(SIEGE.turret, 0, 0, s.turn - s.face, size * kick, size * kick, 84 + up * 60);
        put(SIEGE.mask, 0.24, 0, 0, size, size, 92 + up * 60);
        fx.glow(s, 0, 0, 0.45, s.rage ? '#ff5020' : '#ff8a30', 0.35 + s.shot * 3 + s.wind * 1.4 + up * 1.6 + s.rage * 0.25);
    } },

    // Gallops on four blades, and never stops throwing.
    SPEEDSTER: { size: 1.2, debris: '#9a7038', body(s, put, fx) {
        const step = s.walk * 0.9, run = s.run, slash = 0.5 + 0.5 * sin(s.time * 0.5), near = s.close, bob = 0.03 * sin(step * 2) * run;
        for (const [x, a, k] of [[0.18, 0.80, 0], [-0.50, 2.20, PI]]) for (const side of SIDES) {
            const t = side * (a + 0.34 * run * sin(step + k + (side > 0 ? 0 : 2.4))), size = 0.70;
            put(BLADES.leg, x + cos(t) * 0.44, side * 0.18 + sin(t) * 0.44, t, size, size * side, 26);
        }
        put(s.rage ? BLADES.broken : BLADES.body, bob, 0, -0.05 * sin(step) * run, 0.92, 0.92, 46);
        for (const side of SIDES) { // the arms: one up, one down
            const cut = near * (side > 0 ? slash : 1 - slash), a = side * (0.62 - cut * 0.9 + s.rage * 0.15);
            put(BLADES.scythe, 0.28 + cos(a) * 0.38, side * 0.42 + sin(a) * 0.38, a, 0.72, 0.72 * side, 70);
        }
        put(BLADES.chest, 0.28 + bob, 0, 0.06 * sin(step) * run - s.shot * 0.05, 0.92, 0.92, 78);
        put(BLADES.head, 0.52 + s.shot * 0.05 + bob, 0, 0, 0.90, 0.90, 88);
        fx.glow(s, 0.86, 0, 0.24, '#ffc040', 0.5 + s.shot * 1.6);
        if (s.rage) { fx.glow(s, -0.55, 0, 0.5, '#ffb030', 0.7 + 0.3 * sin(s.time * 0.3)); fx.sparkle(s, -0.55, 0, 0.25, '#ffc860'); }
    } },

    // The throne floats. Its lord lifts his hands, and somebody comes.
    SUMMONER: { floats: true, debris: '#3a4668', body(s, put, fx, b) {
        const call = s.wind, lift = 0.02 * sin(s.time * 0.05), up = 1 + lift, held = b.immune ? 1 : 0;
        s.turn += (0.006 + call * 0.05 + held * 0.03) * s.dt;
        put(s.rage ? THRONE.broken : THRONE.dais, 0, 0, s.turn - s.face, up, up, 24);
        fx.glow(s, 0, 0, 1.2, s.rage ? '#8a50ff' : '#3a80ff', 0.25 + call * 0.7 + s.rage * 0.2);
        put(THRONE.seat, -0.06, 0, 0, up * 0.92, up * 0.92, 62);
        put(THRONE.figure, 0.02, 0, 0.02 * sin(s.time * 0.04), up * 0.92, up * 0.92, 70);
        for (const side of SIDES) put(THRONE.hand, 0.36 + call * 0.18, side * (0.55 + call * 0.10 * sin(s.time * 0.4)), side * (0.05 - call * 0.5), 0.9 + call * 0.15, side * (0.9 + call * 0.15), 78 + call * 14);
        put(THRONE.head, 0.06 + call * 0.03, 0, 0.06 * sin(s.time * 0.03), 0.95, 0.95, 90);
        const far = 1.02 - call * 0.20 + s.shot * 0.25;
        ring(4, a => {
            const t = a - s.turn * 1.6 - s.face, x = cos(t) * far, y = sin(t) * far;
            put(THRONE.seal, x, y, t, 0.85, 0.85, 96);
            fx.glow(s, x, y, 0.30 + call * 0.25, '#4aa0ff', 0.35 + call * 1.6 + held * 0.5);
        });
        if (call > 0) for (const side of SIDES) fx.glow(s, 0.70, side * 0.5, 0.35 + call * 0.3, '#4aa0ff', call * 2.2);
    } },

    // Turns without a rest, and its shots leave in three arms.
    NOVA: { floats: true, debris: '#6a4a90', body(s, put, fx) {
        const beat = 0.5 + 0.5 * sin(s.time * 0.10), loose = s.rage, t = s.time * 0.1;
        put(STAR.rays, 0, 0, s.time * 0.012 - s.face, 0.86 + beat * 0.03 + loose * 0.05, 0.86 + beat * 0.03 + loose * 0.05, 30);
        put(STAR.small, 0, 0, -s.time * 0.02 - s.face, 0.95, 0.95, 24);
        put(STAR.core, 0, 0, s.time * 0.03 - s.face, 0.98 + beat * 0.05 + loose * 0.10, 0.98 + beat * 0.05 + loose * 0.10, 60);
        ring(3, a => { const u = a + t - s.face, out = loose * (0.14 + 0.05 * sin(s.time * 0.07 + a)); put(STAR.plate, cos(u) * out, sin(u) * out, u, 1, 1, 78); });
        fx.glow(s, 0, 0, 1.5 + loose * 0.5, '#b060ff', 0.18 + beat * 0.12 + loose * 0.45);
        ring(3, a => { const u = a + t - s.face; fx.glow(s, cos(u) * 0.95, sin(u) * 0.95, 0.28, '#e0a0ff', 0.4 + s.shot * 1.0); });
        if (loose) fx.sparkle(s, cos(s.time) * 0.8, sin(s.time) * 0.8, 0.4, '#d8a0ff');
    } },

    // Paws the ground, charges, catches its breath.
    RHINO: { debris: '#7a7470', body(s, put, fx, b) {
        const charge = b.state === 1, tired = b.state === 2, aim = b.state ? 0 : s.wind;
        s.sway = mix(s.sway, charge ? 1 : 0, min(1, 0.2 * s.dt));
        const go = s.sway, step = sin(s.walk * 1.1), paw = aim * max(0, sin(s.time * 0.45)), pant = tired ? 0.5 + 0.5 * sin(s.time * 0.16) : 0;
        for (const [x, k] of [[0.34, 1], [-0.56, -1]]) for (const side of SIDES) put(BEAST.foot, x + side * k * step * 0.24 * s.run - (k > 0 && side > 0 ? paw * 0.28 : 0), side * 0.52, side * 0.1, 1, 1, 12);
        const back = -aim * 0.08 + go * 0.06;
        put(s.rage ? BEAST.broken : BEAST.body, back, 0, step * 0.05 * s.run, 0.94 + go * 0.05 + pant * 0.02, 0.94 - go * 0.04 + pant * 0.02, 56);
        put(BEAST.head, 0.62 + back - aim * 0.05 + go * 0.05 - pant * 0.04, tired ? 0.05 * sin(s.time * 0.05) : 0, (tired ? 0.14 * sin(s.time * 0.05) : -step * 0.05 * s.run) + paw * 0.05, 0.86, 0.86, 62 - go * 10);
        for (const side of SIDES) if (aim > 0.2 || tired) fx.smoke(s, ...s.at(1.02, side * 0.14), 0.06 + aim * 0.10);
        if (go > 0.3) { fx.dirt(s, 0.9 * go); fx.glow(s, 0.9, 0, 0.7, '#ff8a40', go * 0.8); }
        if (s.rage) fx.glow(s, -0.3, 0, 0.8, '#ff6a28', 0.35 + 0.2 * sin(s.time * 0.2));
        if (aim > 0.05) fx.lane(s, 420, aim);
    } },

    // Each head looks for itself; when they spit, all three snap forwards.
    HYDRA: { size: 1.12, debris: '#3a7a50', body(s, put, fx) {
        const squirm = sin(s.walk * 0.9), up = s.wind;
        put(SERPENT.tail, -0.78, 0.14 * squirm, 0.35 * squirm * (0.3 + s.run), 0.75, 0.75, 14);
        put(SERPENT.body, 0, 0, -0.06 * squirm, 1 + 0.015 * sin(s.time * 0.07), 1, 44);
        for (const i of [-1, 1, 0]) {
            const t = s.time * 0.045 + i * 2.1, look = i * (0.86 - s.shot * 0.42) + 0.12 * sin(t), far = 0.88 - up * 0.24 + s.shot * 0.12 + 0.03 * sin(t * 1.7), high = 60 + (i ? 0 : 8);
            const hx = 0.06 + cos(look) * far, hy = sin(look) * far, x0 = 0.10, y0 = i * 0.24, wave = 0.10 * sin(t * 1.3) + up * 0.14 * (i || 1);
            let px = x0, py = y0;
            for (let k = 1; k <= 3; k++) { // three links, bent sideways in the middle
                const u = k / 3, bend = sin(u * PI) * wave, qx = mix(x0, hx, u) - sin(look) * bend, qy = mix(y0, hy, u) + cos(look) * bend;
                s.link(SERPENT.neck, px, py, qx, qy, 0.26, high + k * 3);
                px = qx; py = qy;
            }
            const nod = i * (0.30 - s.shot * 0.02) * (0.4 + s.shot * 0.6) + 0.10 * sin(t * 1.9);
            if (s.rage) put(SERPENT.frill, hx - cos(nod) * 0.10, hy - sin(nod) * 0.10, nod, 0.62 + 0.03 * sin(t * 3), 0.62 + 0.05 * sin(t * 2), high + 12);
            put(SERPENT.head, hx, hy, nod, 0.72, 0.72, high + 16);
            const [mx, my] = [hx + cos(nod) * 0.34, hy + sin(nod) * 0.34];
            fx.glow(s, mx, my, 0.18 + up * 0.22 + s.shot * 0.2, '#70f060', up * 1.8 + s.shot * 1.8 + s.rage * 0.4);
            if (s.rage) fx.sparkle(s, mx, my, 0.05, '#a0ff70');
        }
    } },

    // Three phases: a lord in his cloak; then it cracks; then the shadow has wings.
    MAKUTA: { debris: '#3a2c4c', cape: 0.14, body(s, put, fx, b) {
        const { phase, time } = s, state = b.mkState || 'IDLE', go = (key, to, rate) => (s[key] = mix(s[key] || 0, to, min(1, rate * s.dt)));
        const charge = go('charge', state === 'CHANNEL' ? 1 : 0, 0.05), burst = go('burst', state === 'BARRAGE' ? 1 : 0, 0.15), wide = go('wide', state === 'SWEEP' ? 1 : 0, 0.15);
        const breath = sin(time * 0.05), size = 0.94 + breath * 0.012;
        ring(6, (a, i) => { const t = a + 0.25 * sin(time * 0.02 + i), far = 0.86 + 0.14 * sin(time * 0.04 + i * 1.7); s.veil(0.35); s.tint([20, 8, 36], 0.9); put(MASTER.hand, cos(t) * far, sin(t) * far, t, 1.0, 0.7, 5); }); // shadow that creeps
        s.tint(null); s.veil(1);
        if (phase >= 3) for (const side of SIDES) { const beat = sin(time * 0.10) * 0.14; put(MASTER.wing, -0.08, side * 0.24, side * beat, 1.0, side * (1.0 + beat * 0.4), 40); }
        s.cloth?.(MASTER.cape, 0.95, 20);
        const punch = side => burst * max(0, sin(time * 0.5 + (side > 0 ? 0 : PI)));
        for (const side of SIDES) {
            const x = 0.52 + charge * 0.14 + punch(side) * 0.30 - wide * 0.45, y = side * (0.52 - charge * 0.30 + wide * 0.44);
            s.link(MASTER.arm, -0.04, side * 0.56, x, y, 0.56, 60);
            put(MASTER.hand, x, y, side * (charge * 0.5 + wide * 1.2 - 0.1), 1.15, 1.15 * side, 68);
            fx.glow(s, x + 0.12, y, 0.26 + charge * 0.2, '#a040ff', 0.8 + charge * 2 + punch(side) * 2.4 + wide * 1.2);
        }
        put(MASTER.torso, 0, 0, 0.04 * sin(time * 0.03), size * 0.88, size * 0.88, 80);
        if (phase >= 2) { put(MASTER.rifts, 0, 0, 0, size, size, 88); fx.glow(s, 0, 0, 1.1, '#9040ff', 0.35 + 0.2 * sin(time * 0.13)); }
        for (const [a, y] of [[1.25, 0.30], [2.05, 0.36]]) for (const side of SIDES) { const t = side * (a + 0.05 * sin(time * 0.02 + a)); put(MASTER.horn, 0.02 + cos(t) * 0.52, sin(t) * (0.24 + y), t, 0.72, 0.72 * side, 96); }
        put(MASTER.head, 0.10 + charge * 0.04, 0, 0.05 * sin(time * 0.024), 1.12, 1.12, 104);
        const eyes = 1.2 + 0.4 * sin(time * 0.15) + s.shot * 2 + charge * 2 + (phase - 1) * 0.6;
        for (const side of SIDES) fx.glow(s, 0.37, side * 0.13, 0.13 + (phase - 1) * 0.03, phase >= 3 ? '#ff3a18' : '#ff5a20', eyes);
        ring(3, a => { const t = a + time * (0.022 + 0.01 * (phase - 1)), far = 1.12 - charge * 0.45; put(MASTER.orb, cos(t) * far, sin(t) * far, t * 2, 1, 1, 70); fx.glow(s, cos(t) * far, sin(t) * far, 0.26, '#a050ff', 0.8); });
        fx.mist(s, -0.6, 0, 0.12 + 0.08 * phase, '#241236');
        if (phase >= 3) fx.mist(s, sin(time * 0.9), cos(time * 1.3), 0.4, '#30164a');
        if (charge > 0.02) { fx.glow(s, 0.80, 0, 0.3 + charge * 0.5, '#c060ff', charge * 3.5); fx.gather(s, charge, '#c080ff'); }
    }, around(s, put, fx, b) {
        if (b.mkState === 'SWEEP') for (const turn of [0, PI]) fx.aimAt(s, (b.mkSweepAngle || 0) + turn, 1.0, 420, 0.9);
    } },

    // On his glider: throws, dives, laughs.
    GREEN_GOBLIN: { size: 1.15, floats: true, debris: '#4a8a30', body(s, put, fx, b) {
        const { phase, time } = s, state = b.goblinState || 'HOVER', ready = state === 'DIVE_WINDUP', dive = state === 'DIVE';
        s.sway += (turned(s.face, s.way) * s.run - s.sway) * min(1, 0.12 * s.dt);
        s.charge = mix(s.charge || 0, ready ? 1 : dive ? 0.6 : 0, min(1, 0.12 * s.dt));
        const lean = s.charge, mad = phase - 1, shake = mad * 0.012 * sin(time * 1.3), back = ready ? -0.14 * lean : 0, laugh = 0.03 * max(0, sin(time * 0.08)) * sin(time * 0.9);
        if (phase >= 2) for (const side of SIDES) for (const [x, y, a] of [[0.30, 0.92, 0.35], [0.05, 1.02, 0.75]]) put(PRANKSTER.blade, x + back, side * y, side * (a - lean * 0.3), 0.62, 0.62 * side, 8);
        put(PRANKSTER.glider, 0.02 + back, 0, s.sway * 0.10, 0.78, 0.78 * (1 - 0.14 * abs(s.sway) - lean * 0.10), 14);
        for (const side of SIDES) fx.glow(s, -0.60 + back, side * 0.16, 0.26 + s.run * 0.2 + lean * 0.35 + mad * 0.08, '#ff9030', 1.0 + s.run + lean * 2.4 + mad * 0.6);
        const throwing = s.wind, rx = 0.46 - throwing * 0.55 + s.shot * 0.40 + back, ry = 0.52 + throwing * 0.14, lx = 0.42 + back + lean * 0.10, ly = -0.52;
        s.link(PRANKSTER.arm, back, 0.50, rx, ry, 0.56, 34); s.link(PRANKSTER.arm, back, -0.50, lx, ly, 0.56, 34);
        put(PRANKSTER.hand, rx, ry, -0.2, 1.05, 1.05, 40); put(PRANKSTER.hand, lx, ly, 0.2, 1.05, -1.05, 40);
        const lit = state === 'HOVER' ? 1 : 0;
        put(PRANKSTER.pumpkin, rx + 0.18, ry, 0.3, 0.9 * lit, 0.9 * lit, 48); fx.glow(s, rx + 0.22, ry, 0.34, '#ff9a30', (0.9 + throwing * 1.6) * lit); fx.sparkle(s, rx + 0.2, ry, 0.12 * lit, '#ffc060');
        put(PRANKSTER.torso, back + shake, 0, 0.05 * sin(time * 0.05), 0.84, 0.84, 54);
        put(PRANKSTER.head, 0.12 + back + lean * 0.10 + shake, shake, 0.10 * sin(time * 0.045) + laugh, 1.0 + laugh, 1.0 + laugh, 64);
        for (const side of SIDES) fx.glow(s, 0.34 + back + lean * 0.1, side * 0.17, 0.12 + mad * 0.04, phase >= 3 ? '#ff4020' : '#ffd040', 0.9 + mad * 0.9 + lean);
        if (ready) fx.lane(s, s.radius * 6, clamp(1 - (b.diveWindupTimer ?? 24) / 48));
        if (dive) for (const y of [-0.5, 0, 0.5]) fx.mist(s, -0.9, y, 0.5, '#5a7a50');
        if (phase >= 3) { fx.sparkle(s, -0.2 + sin(time) * 0.8, cos(time * 1.3) * 0.8, 0.4, '#ff9a40'); fx.smoke(s, ...s.at(-0.8, 0), 0.2); }
    }, around(s, put, fx, b) {
        for (const k of b.pendingBombs || []) { // on their way, or about to go off
            const t = clamp(1 - k.timer / k.maxTimer), way = min(1, t * 1.6), [x, y] = s.within(k.x, k.y), high = sin(way * PI);
            fx.warn(k.x, k.y, k.radius, max(0.03, t));
            const px = mix(0.5, x, way), py = mix(0.5, y, way), size = 0.85 + high * 0.5;
            put(PRANKSTER.pumpkin, px, py, s.time * 0.2 * (1 - way) + k.x, size, size, 20 + high * 60);
            fx.glow(s, px, py, 0.36 + t * 0.2, '#ff9a30', 1.0 + t * 2.4 * (0.6 + 0.4 * sin(s.time * (0.3 + t))));
        }
        if (b.magnetTimer > 0 && s.phase >= 2) for (const p of s.all) { const [x, y] = s.within(p.x, p.y); if (sin(s.time * 0.9 + p.x) > -0.4) fx.arc(s, 0.3, 0, x, y, '#b070ff', 0.45); }
    } },
};

