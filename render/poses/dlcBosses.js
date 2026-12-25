// dlcBosses.js — how the bosses of the DLCs move. What the fields of a kind mean
// and what `s`, `put`, `fx` and `b` are: bosses.js.
//
// Most of these leave something in the world that hurts (rings, strikes, tiles, a
// beam): that is drawn in `around`, always in the one colour of danger, from the
// same fields that the rules use. Online they come through core/systems/bossView.js.

import { CLOUDGIANT, COLLAPSE, DYNAMO, EYEWALL, FAULT, HOLLOW, HOURGLASS, LEVIATHAN, MIMIC, OBSIDIAN, OLYMP, REVENANT, RIFT, STORMCROW, TITAN, TRUEMASK, TURBINE, UNDOER, WARDEN } from '../parts/dlcBosses.js';
import { BASE_BOSSES, ring } from './bosses.js';
import { HEROES, poseHero } from './heroes.js';
import { PI, SIDES, abs, atan2, clamp, cos, max, min, mix, near, sin, turned } from './math.js';

/** Slowly towards a value, kept on the body under `key`. */
const ease = (s, key, to, rate) => (s[key] = mix(s[key] || 0, to, near(rate, s.dt)));
const VIOLET = [70, 40, 120], PALE = [190, 230, 240], EMBER = '#ff7a30';

/** A hero as a boss: the shadow of the player, the double out of the wind. */
function double(color, much, eyes, glow) {
    return (s, put, fx, b) => {
        const type = HEROES[b.type === 'AIR_CLONE' ? 'air' : s.who.type] ? (b.type === 'AIR_CLONE' ? 'air' : s.who.type) : 'black';
        s.guise ||= { x: 0, y: 0 };
        Object.assign(s.guise, { type, hp: b.hp, maxHp: b.maxHp, radius: b.radius });
        if (!s.base) { s.base = color; s.baseAmount = much; }
        s.tint(null);
        s.swing = s.close > 0.5 ? s.time * 0.045 % 1 : -1;
        poseHero(s, s.guise, put, fx);
        fx.mist(s, -0.3 + sin(s.time) * 0.5, cos(s.time * 1.3) * 0.5, 0.14 + s.phase * 0.08, '#1c1030');
        if (s.rage) fx.rage(s, glow);
        for (const side of SIDES) fx.glow(s, 0.34, side * 0.13, 0.12 + s.phase * 0.02, eyes, 1.0 + s.shot + s.phase * 0.4);
    };
}

export const DLC_BOSSES = {
    // Rise of the Rock. Sealed; then it cracks; then the stone comes off.
    DARK_GOLEM: { debris: '#2a2630', body(s, put, fx, b) {
        const { phase, time } = s, go = ease(s, 'charge', b._charging ? 1 : 0, 0.15), step = sin(s.walk * 0.8), up = s.slam > 0 ? sin(min(s.slam / 0.85, 1) * PI / 2) : 0, heat = [0.35, 0.8, 1.4][phase - 1] ?? 1.4;
        for (const side of SIDES) put(OBSIDIAN.foot, side * step * 0.24 * s.run - 0.08, side * 0.44, 0, 1, side, 14);
        const lean = go * 0.12;
        put(OBSIDIAN.core, lean, 0, step * 0.05 * s.run, 0.94, 0.94, 46);
        fx.glow(s, lean, 0, 1.0, EMBER, heat * (0.55 + 0.15 * sin(time * 0.09)) + s.shot);
        const beat = 0.012 * phase * sin(time * 0.09);
        put(phase === 1 ? OBSIDIAN.whole : phase === 2 ? OBSIDIAN.half : OBSIDIAN.last, lean, 0, step * 0.05 * s.run, 0.94 + beat, 0.94 + beat, 62);
        for (const side of SIDES) { // the fists hang, swing, and rise together before the blow
            const x = 0.52 + side * step * 0.18 * s.run - up * 0.45 - go * 0.10 + s.shot * 0.14, y = side * (0.74 - up * 0.10 - go * 0.12), high = 40 + up * 70;
            s.link(OBSIDIAN.arm, 0.02, side * 0.66, x, y, 0.62, 44 + up * 40);
            put(OBSIDIAN.fist, x + 0.10, y, side * (0.12 - go * 0.2), 0.92 + up * 0.25, side * (0.92 + up * 0.25), high);
            fx.glow(s, x + 0.12, y, 0.36, EMBER, heat * 0.7 + up * 2);
        }
        put(OBSIDIAN.head, 0.44 + lean + s.shot * 0.03, 0, 0.05 * sin(time * 0.03), 0.86, 0.86, 84);
        for (const side of SIDES) fx.glow(s, 0.60 + lean, side * 0.12, 0.13, '#ffb040', 1.1 + s.shot * 1.6 + heat * 0.5);
        if (phase >= 2) ring(phase >= 3 ? 5 : 3, (a, i) => { const t = a + time * 0.012, far = 1.02 + 0.05 * sin(time * 0.05 + i); put(OBSIDIAN.slab, cos(t) * far, sin(t) * far, time * 0.02 + i * 2, 0.7, 0.7, 60); });
        if (phase >= 3) { fx.sparkle(s, sin(time) * 0.5, cos(time * 1.4) * 0.5, 0.5, '#ffa040'); fx.smoke(s, ...s.at(sin(time * 0.7) * 0.5, cos(time) * 0.5), 0.10); }
        if (go > 0.3) fx.dirt(s, go);
    } },

    // Tournament of Thunder. The father of thunder, on his cloud.
    ZEUS: { floats: true, debris: '#8a90a8', body(s, put, fx) {
        const { phase, time } = s, bob = 0.012 * sin(time * 0.05), ready = s.wind, x = 0.46 - ready * 0.62 + s.shot * 0.40, y = 0.74 + ready * 0.10;
        put(OLYMP.cloud, -0.28, 0, 0.06 * sin(time * 0.012), 0.66 + bob, 0.98 - bob, 20);
        fx.glow(s, -0.05, 0, 1.3, '#5a80ff', 0.22 + phase * 0.10 + s.shot * 0.3);
        s.link(OLYMP.arm, -0.04, 0.60, x, y, 0.58, 50); s.link(OLYMP.arm, -0.04, -0.60, 0.46, -0.66, 0.58, 50);
        put(OLYMP.bolt, x + 0.04, y + 0.02, -0.10 + ready * 0.25, 0.72, 0.72, 90);
        fx.glow(s, x + 0.12, y, 0.8, '#90b0ff', 0.45 + ready * 1.8 + s.shot * 1.6);
        put(OLYMP.hand, x, y, 0, 0.9, 0.9, 94); put(OLYMP.hand, 0.48, -0.66, 0.1, 0.9, -0.9, 60);
        put(OLYMP.torso, -0.02, 0, 0.03 * sin(time * 0.04) - ready * 0.10, 0.92, 0.92, 70);
        put(OLYMP.head, 0.14, 0, 0.05 * sin(time * 0.03), 0.96, 0.96, 88);
        for (const side of SIDES) fx.glow(s, 0.26, side * 0.12, 0.10 + phase * 0.02, '#a8c8ff', 0.4 + phase * 0.5 + s.shot);
        if (phase >= 2) for (const side of SIDES) if (sin(time * 0.8 + side * 2) > 0.3) fx.arc(s, 0.46, side * 0.66, cos(time * 0.7) * 1.0, side * (0.4 + 0.6 * abs(sin(time * 0.5))), '#90b0ff', 0.7);
        if (phase >= 3) { ring(3, a => { const t = a + time * 0.35; fx.arc(s, cos(t) * 0.5, sin(t) * 0.5, cos(t + 0.3) * 1.25, sin(t + 0.3) * 1.25, '#c0d4ff', 0.9); }); fx.sparkle(s, cos(time) * 0.9, sin(time * 1.2) * 0.9, 0.6, '#c0d8ff'); }
    } },

    GENERATOR_GUARDIAN: { debris: '#7a6a5a', body(s, put, fx) {
        const { time } = s, load = max(s.wind, s.shot), hot = s.rage, step = sin(s.walk * 0.9) * s.run;
        s.turn += (0.05 + hot * 0.06 + load * 0.10) * s.dt;
        for (const [x, k] of [[0.52, 1], [-0.52, -1]]) for (const side of SIDES) put(DYNAMO.foot, x + side * k * step * 0.14, side * 0.66, side * (k > 0 ? 0.6 : 2.5), 0.95, 0.95, 8);
        put(DYNAMO.stator, 0, 0, 0.04 * step, 0.95, 0.95, 40);
        fx.glow(s, 0, 0, 0.9, '#ffd840', 0.25 + hot * 0.35 + load * 1.2);
        put(DYNAMO.rotor, 0, 0, s.turn - s.face, 1, 1, 56);
        for (const side of SIDES) {
            const a = side * (0.62 - load * 0.18), x = 0.20 + cos(a) * 0.62, y = side * 0.34 + sin(a) * 0.62;
            put(DYNAMO.pylon, x, y, a, 0.95, side * 0.95, 66); fx.glow(s, x + cos(a) * 0.27, y + sin(a) * 0.27, 0.26, '#ffe060', 0.6 + load * 2.2);
        }
        if (load > 0.25 || sin(time * 0.35) > 0.72) fx.arc(s, 0.92, 0.80 - load * 0.1, 0.92, -0.80 + load * 0.1, '#ffe880', 0.6 + load);
        put(DYNAMO.head, 0.06, 0, 0.05 * sin(time * 0.03), 0.95, 0.95, 80);
        for (const side of SIDES) fx.glow(s, 0.20, side * 0.12, 0.12, '#fff080', 1.0 + s.shot + hot * 0.6);
        if (hot) { ring(2, (a, i) => { if (sin(time * 0.7 + i * 2) > 0.2) { const t = a + time * 0.05; fx.arc(s, cos(t) * 0.35, sin(t) * 0.35, cos(t + 0.4) * 0.95, sin(t + 0.4) * 0.95, '#ffe880', 0.7); } }); fx.smoke(s, ...s.at(-0.5, 0.2), 0.10); }
    } },

    // Waker of Winds
    CLOUD_GOLEM: { debris: '#8a98b0', body(s, put, fx, b) {
        const { time } = s, aim = ease(s, 'aim', b._chargeState === 'telegraph' ? 1 : 0, 0.10), go = ease(s, 'charge', b._chargeState === 'dashing' ? 1 : 0, 0.2), worn = b.hp < b.maxHp * 0.5 ? 1 : 0, step = sin(s.walk * 0.7), call = (b._lightningStrikes || []).length ? 1 : 0;
        const calls = ease(s, 'calls', call, 0.1), breath = 0.02 * sin(time * 0.05);
        put(CLOUDGIANT.puffs, -aim * 0.06, 0, time * 0.004, 0.92 + breath + go * 0.06, 0.92 - breath - go * 0.04, 30);
        fx.glow(s, 0, 0, 1.1, '#70a0ff', 0.20 + worn * 0.35 + calls * 0.6);
        for (const side of SIDES) {
            const x = 0.52 + side * step * 0.16 * s.run - aim * 0.35 + go * 0.22 - calls * 0.10, y = side * (0.72 + calls * 0.12 - go * 0.16);
            put(CLOUDGIANT.fist, x, y, side * 0.1, 0.92 + calls * 0.15, side * (0.92 + calls * 0.15), 56 + calls * 40);
            if (calls > 0.1) fx.glow(s, x, y, 0.5, '#a0c0ff', calls * 1.8);
        }
        put(CLOUDGIANT.crown, -0.02, 0, -time * 0.006, 0.92, 0.92 + breath, 68);
        put(CLOUDGIANT.face, 0.26 + go * 0.06, 0, 0.06 * sin(time * 0.03), 0.90, 0.90, 82);
        for (const side of SIDES) fx.glow(s, 0.56, side * 0.15, 0.17, '#80b0ff', 1.0 + s.shot * 1.4 + aim * 1.4);
        if (worn || calls > 0.5) { if (sin(time * 0.7) > 0.2) fx.arc(s, cos(time * 0.9) * 0.7, sin(time * 0.9) * 0.7, cos(time * 0.9 + 1.2) * 0.8, sin(time * 0.9 + 1.2) * 0.8, '#a0c4ff', 0.7); }
        fx.mist(s, -0.6 + sin(time) * 0.4, cos(time * 1.2) * 0.7, 0.10 + go * 0.4, '#8a98b4');
        if (go > 0.3) fx.dirt(s, go);
    }, around(s, put, fx, b) {
        for (const k of b._lightningStrikes || []) { const left = k.life / (k.maxLife || 60); fx.warn(k.x, k.y, k.radius, 1 - left); if (left < 0.16) fx.strike(k.x, k.y, 0.4 + (0.16 - left) * 4, '#b0ccff'); }
        if (b._chargeState === 'telegraph') fx.lane(s, 420, clamp((s.aim || 0)), atan2(b._chargeVelY || s.who.y - s.y, b._chargeVelX || s.who.x - s.x));
    } },

    STORM_CROW: { floats: true, debris: '#20242e', body(s, put, fx, b) {
        const { time } = s, dive = ease(s, 'dive', b.state === 'DIVE' ? 1 : 0, 0.15), beat = sin(time * (0.13 + s.rage * 0.04)), worn = b.hp < b.maxHp * 0.5 ? 1 : 0;
        s.sway += (turned(s.face, s.way) * s.run - s.sway) * min(1, 0.12 * s.dt);
        const open = mix(0.80 + 0.16 * beat, 0.50, dive), sweep = mix(0.10 * beat, 0.75, dive);
        put(STORMCROW.body, -0.04, 0, -s.sway * 0.10, 0.94 + dive * 0.08, 0.94 - dive * 0.08, 60);
        for (const side of SIDES) {
            put(STORMCROW.claw, 0.10 + dive * 0.42, side * 0.20, 0, 0.8, side * 0.8, 46);
            put(STORMCROW.wing, 0.08, side * 0.14, side * sweep, 0.92 + dive * 0.10, side * (open + s.sway * side * 0.10), 70);
        }
        put(STORMCROW.head, 0.44 + dive * 0.08 + s.shot * 0.05, 0, -s.sway * 0.05, 0.90, 0.90, 78);
        for (const side of SIDES) fx.glow(s, 0.55 + dive * 0.08, side * 0.12, 0.14, '#ffe060', 1.0 + s.shot * 1.5 + dive);
        if (worn || dive > 0.3) for (const side of SIDES) if (sin(time * 0.9 + side) > 0.2) fx.arc(s, 0, side * 0.3, -0.35, side * 0.95 * open, '#90b8ff', 0.6);
        if (dive > 0.3) for (const y of [-0.6, 0.6]) fx.mist(s, -0.6, y, 0.6, '#5a6a88');
    } },

    TORNADO_MACHINA: { debris: '#4a6a70', body(s, put, fx, b) {
        const { time } = s, go = ease(s, 'charge', b._dashing ? 1 : 0, 0.2), worn = b.hp < b.maxHp * 0.5 ? 1 : 0;
        s.turn += (0.07 + worn * 0.05 + go * 0.22) * s.dt;
        put(TURBINE.housing, 0, 0, -s.turn * 0.12 - s.face, 0.96, 0.96, 24);
        put(worn ? TURBINE.hot : TURBINE.rotor, 0, 0, s.turn - s.face, 0.90, 0.90, 50);
        fx.glow(s, 0, 0, 0.8, worn ? EMBER : '#40e0d8', 0.20 + go * 1.4 + s.shot);
        put(TURBINE.face, 0.10, 0, 0, 0.92, 0.92, 70);
        for (const side of SIDES) fx.glow(s, 0.21, side * 0.13, 0.13, worn ? '#ffb050' : '#80fff0', 1.1 + s.shot);
        for (let i = 0; i < 2; i++) { const a = time * 0.30 + i * PI, far = 0.9 + 0.35 * abs(sin(time * 0.1 + i)); fx.mist(s, cos(a) * far, sin(a) * far, 0.14 + go * 0.5, '#7aa0a8'); }
        if (worn) { fx.smoke(s, ...s.at(-0.4, 0.3), 0.12); fx.sparkle(s, cos(time) * 0.7, sin(time) * 0.7, 0.25, '#ffb060'); }
        if (go > 0.3) fx.dirt(s, go);
    } },

    TEMPEST: { floats: true, debris: '#5a6480', body(s, put, fx, b) {
        const { time } = s, wake = ease(s, 'wake', s.rage || b.hp < b.maxHp * 0.5 ? 1 : 0, 0.04), beat = 0.02 * sin(time * 0.06);
        s.turn += (0.020 + wake * 0.022) * s.dt;
        put(EYEWALL.outer, 0, 0, s.turn - s.face, 0.92 + beat, 0.92 + beat, 26);
        fx.glow(s, 0, 0, 1.3, '#5070ff', 0.22 + wake * 0.35 + s.shot * 0.5);
        put(EYEWALL.inner, 0, 0, s.turn * 1.7 - s.face, 0.92, 0.92, 56);
        const wide = 0.30 + wake * 0.70 - 0.25 * max(0, sin(time * 0.027) - 0.96) / 0.04; // now and then it blinks
        put(EYEWALL.eye, 0.03, 0, 0, 1, wide, 76);
        for (const side of SIDES) put(EYEWALL.lid, 0.03, side * (-0.24 + wide * 0.22), 0, 0.95, side * 0.9, 82);
        fx.glow(s, 0.12, 0, 0.36, '#b060ff', 0.5 + wake * 1.4 + s.wind * 1.5 + s.shot * 1.5);
        ring(3 + wake * 2 | 0, (a, i) => { if (sin(time * 0.6 + i * 2.2) > 0.45) { const t = a + time * 0.05; fx.arc(s, cos(t) * 0.42, sin(t) * 0.42, cos(t + 0.7) * 1.0, sin(t + 0.7) * 1.0, '#90b0ff', 0.55 + wake * 0.4); } });
        const u = time * 0.4; fx.mist(s, cos(u), sin(u), 0.20 + wake * 0.15, '#4a5470');
    } },

    AIR_CLONE: { cape: 0.235, debris: '#b0d0d8', body: double(PALE, 0.50, '#d0ffff', '#60e8d8') },

    // Symphony, base story: the player's own shadow.
    SHADOW_CLONE: { cape: 0.235, debris: '#2a1c40', body: double(VIOLET, 0.80, '#c060ff', '#7a38ff') },

    // Faith of Fortune. Shut; then its mouth is open; then it sits on itself.
    MIMIC_KING: { size: 1.2, debris: '#8a5a28', body(s, put, fx) {
        const { phase, time } = s, bite = max(s.wind, s.shot), chew = 0.5 + 0.5 * sin(time * 0.16), step = sin(s.walk * 1.3) * s.run, hop = 0.03 * abs(sin(s.walk * 1.3)) * s.run;
        for (const [x, k] of [[0.30, 1], [-0.46, -1]]) for (const side of SIDES) put(MIMIC.leg, x + side * k * step * 0.16, side * 0.78, side * (0.5 + (k < 0 ? 1.4 : 0) + 0.12 * step * k), 0.8, side * 0.8, 10);
        if (phase < 3) {
            const gape = phase === 2 ? 0.55 + 0.20 * chew + bite * 0.25 : 0.08 + 0.05 * chew + bite * 0.5;
            put(MIMIC.chest, hop, 0, step * 0.03, 0.96, 0.96, 40);
            fx.glow(s, 0, 0, 0.7, '#ffc040', 0.25 + gape * 1.1);
            if (gape > 0.3) put(MIMIC.tongue, 0.42 + 0.10 * gape, 0.10 * sin(time * 0.11), 0.25 * sin(time * 0.11), gape, 0.9, 58);
            put(MIMIC.lid, hop - gape * 0.42, 0, step * 0.03, 0.96 * (1 - gape * 0.34), 0.96, 66);
            put(MIMIC.crown, -0.16 - gape * 0.36, 0, 0.05 * sin(time * 0.05), 0.95, 0.95, 88);
            for (const side of SIDES) fx.glow(s, 0.12 - gape * 0.40, side * 0.25, 0.20, '#ffb030', 0.7 + bite * 1.6);
            if (phase === 2) fx.sparkle(s, sin(time * 1.1) * 0.4, cos(time * 1.7) * 0.4, 0.22, '#ffd860');
        } else {
            put(MIMIC.throne, hop, 0, step * 0.03, 0.94, 0.94, 40);
            fx.glow(s, 0, 0, 0.9, '#ff6040', 0.35 + 0.15 * sin(time * 0.1) + bite);
            for (const side of SIDES) put(MIMIC.hand, 0.46 + bite * 0.34 + 0.05 * sin(time * 0.07 + side), side * (0.62 - bite * 0.1), side * 0.1, 1.15, side * 1.15, 74);
            put(MIMIC.mask, 0.14, 0, 0.08 * sin(time * 0.05), 0.95, 0.95, 82);
            put(MIMIC.crown, -0.14, 0, 0.08 * sin(time * 0.05), 1.0, 1.0, 94);
            for (const side of SIDES) fx.glow(s, 0.25, side * 0.15, 0.14, '#ff5030', 1.2 + bite * 1.6);
            fx.sparkle(s, sin(time) * 0.8, cos(time * 1.3) * 0.8, 0.25, '#ffc850');
        }
    }, around(s, put, fx, b) {
        (b._decoys || []).forEach((d, i) => s.echo(i, d.x, d.y, 0.9, 0.55, [200, 130, 40], 0.25));
        const show = ease(s, 'wheel', b._wheelTelegraph > 0 ? 1 : 0, 0.12);
        if (show < 0.03) return;
        s.solid(show); // the wheel of fate turns around it, and stops at what will happen
        put(MIMIC.wheel, 0, 0, (b._wheelSpinAngle || 0) - s.face, 0.92 * (0.8 + show * 0.2), 0.92 * (0.8 + show * 0.2), 8);
        put(MIMIC.pointer, cos(-PI / 2 - s.face) * 1.92, sin(-PI / 2 - s.face) * 1.92, PI / 2 - s.face, 0.8, 0.8, 30);
        fx.glow(s, cos(-PI / 2 - s.face) * 1.6, sin(-PI / 2 - s.face) * 1.6, 0.4, '#fff0c0', show * 1.2);
        s.veil(1);
    } },

    // Champions of Chaos. A hole with a cloak around it.
    VOID_WALKER_BOSS: { floats: true, debris: '#2c1846', body(s, put, fx) {
        const { phase, time } = s, breath = 0.02 * sin(time * 0.05), reach = s.close;
        ring(4 + phase, (a, i) => { const t = a + 0.35 * sin(time * 0.022 + i * 1.9), far = 0.92 + 0.10 * sin(time * 0.05 + i * 2.3); put(HOLLOW.arm, cos(t) * far, sin(t) * far, t + 0.4 * sin(time * 0.04 + i), 0.75, 0.9, 12); });
        put(HOLLOW.cloak, 0, 0, time * 0.008 - s.face, 0.90 + breath, 0.90 - breath, 34);
        fx.glow(s, 0, 0, 1.2, '#8040ff', 0.30 + phase * 0.12 + s.wind * 0.6);
        const n = 2 + phase; ring(n, (a, i) => { const t = a - time * 0.012 * phase, far = 0.06 + (phase - 1) * 0.08 + 0.03 * sin(time * 0.06 + i); put(HOLLOW.shard, cos(t) * far, sin(t) * far, t, 1.05, 1.05, 62); });
        for (const side of SIDES) {
            const x = 0.50 + reach * 0.26 + s.shot * 0.20, y = side * (0.72 - reach * 0.16);
            s.link(HOLLOW.arm, 0.05, side * 0.55, x, y, 0.8, 56); put(HOLLOW.claw, x + 0.04, y, side * 0.1 * sin(time * 0.1), 1.0, side, 66);
        }
        for (const y of phase >= 3 ? [-0.18, 0.18] : [0]) { put(HOLLOW.eye, 0.12, y, phase >= 3 ? -y * 1.6 : 0, 1, 1 - 0.85 * max(0, sin(time * 0.031) - 0.97) / 0.03, 84); fx.glow(s, 0.12, y, 0.36, phase >= 3 ? '#ff4080' : '#b060ff', 1.1 + s.wind * 1.4 + s.shot * 1.4); }
        fx.mist(s, sin(time) * 0.8, cos(time * 1.3) * 0.8, 0.16 + phase * 0.06, '#1a0c30');
    } },

    GLITCH_BOSS: { size: 1.3, floats: true, debris: '#a020a0', body(s, put, fx) {
        const { phase, time } = s, tick = (n, rate = 0.12) => { const v = sin(Math.floor(time * rate) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
        const loose = tick(1) > 0.5 - phase * 0.13 ? 1 : 0.18, dx = tick(2) * 0.26 * loose, dy = tick(3) * 0.26 * loose;
        const up = -PI / 2 - s.face;                                                        // a sign hangs the right way up
        put(FAULT.trace, dx - 0.05, dy + 0.04, up, 0.92, 0.92, 24);                          // it does not quite cover itself
        put(FAULT.sign, -dx * 0.4, -dy * 0.4, up + (loose === 1 ? tick(4) * 0.2 : 0), 0.92, 0.92, 48);
        fx.glow(s, 0, 0, 1.1, '#ff30e0', 0.18 + s.wind * 0.8 + s.shot * 0.6);
        put(FAULT.mark, -dx * 0.5, dy * 0.5, up, 0.90, 0.90, 72); fx.glow(s, 0, 0, 0.5, '#ff80f0', 0.15 + s.wind + s.shot);
        ring(2 + phase * 2, (a, i) => { const t = a + time * 0.016 * (i % 2 ? 1 : -1.3), far = 0.92 + tick(i + 9) * 0.22; put(FAULT.chip, cos(t) * far, sin(t) * far, t * 2, 0.6 + tick(i + 20) * 0.3, 0.6 + tick(i + 20) * 0.3, 60); });
        for (let i = 0; i < phase; i++) put(FAULT.bar, tick(i + 30, 0.2) * 1.5, tick(i + 40, 0.2) * 0.5, PI / 2 * (tick(i + 50, 0.2) > 0.3 ? 1 : 0), 1, 0.4 + abs(tick(i + 60, 0.2)) * 1.4, 88);
        fx.sparkle(s, tick(7, 1) * 1.8, tick(8, 1) * 1.8, 0.25 * phase, tick(6, 1) > 0 ? '#ff40e8' : '#40f0ff');
    }, around(s, put, fx, b) {
        (b._decoys || []).forEach((d, i) => s.echo(i, d.x, d.y, 0.92, 0.5, i % 2 ? [40, 230, 240] : [240, 50, 220], 0.35));
    } },

    ENTROPY_LORD: { floats: true, debris: '#4a2468', body(s, put, fx, b) {
        const { phase, time } = s, breath = 0.012 * sin(time * 0.05), cast = max(s.wind, s.shot), orbs = 2 + phase, hot = phase >= 3;
        put(UNDOER.robe, -0.04, 0, 0.05 * sin(time * 0.02), 0.94 + breath, 0.94 - breath, 28);
        fx.glow(s, 0, 0, 1.25, hot ? '#ff4040' : '#9040ff', 0.30 + phase * 0.12 + cast * 0.5);
        for (const [i, a, l] of [[0, 0.42, 0.80], [1, 1.35, 0.82]]) for (const side of SIDES) { // four arms, each with its own mind
            const t = side * (a + 0.13 * sin(time * 0.045 + i * 2 + side) - cast * 0.12), x = cos(t) * (l + cast * 0.10), y = sin(t) * (l + cast * 0.04);
            s.link(UNDOER.arm, cos(t) * 0.30, side * 0.22 + sin(t) * 0.24, x, y, 0.70, 44 - i * 8);
            put(UNDOER.hand, x + cos(t) * 0.08, y + sin(t) * 0.08, t, 1.0, side, 52 - i * 8);
            fx.glow(s, x + cos(t) * 0.2, y + sin(t) * 0.2, 0.22, hot ? '#ff5050' : '#c070ff', 0.4 + cast * 2);
        }
        put(UNDOER.runes, 0, 0, time * 0.010 * phase - s.face, 0.92, 0.92, 70); put(UNDOER.ring, 0, 0, -time * 0.016 * phase - s.face, 0.95, 0.95, 78);
        if (hot) { put(UNDOER.cracks, 0, 0, 0, 0.9 + breath * 3, 0.9 + breath * 3, 80); fx.sparkle(s, sin(time) * 0.6, cos(time * 1.3) * 0.6, 0.4, '#ff6040'); }
        put(UNDOER.head, 0.14, 0, 0.06 * sin(time * 0.03), 0.98, 0.98, 88);
        fx.glow(s, 0.28, 0, 0.32, hot ? '#ff3030' : '#d080ff', 0.8 + cast * 1.8 + phase * 0.2);
        const own = b._shieldAngle ?? time * 0.045;                                      // the balls that guard it; touching one hurts
        s.guard = s.guard === undefined || !b._ghost ? own : s.guard + turned(s.guard, own) * near(0.4, s.dt);
        ring(orbs, a => { const t = a + s.guard - s.face, far = 1 + 32 / s.radius; for (let i = 3; i >= 0; i--) { const u = t - i * 0.12; s.veil(1 - i * 0.28); put(UNDOER.orb, cos(u) * far, sin(u) * far, u, 1 - i * 0.16, 1 - i * 0.16, 64 - i); } fx.glow(s, cos(t) * far, sin(t) * far, 0.24, hot ? '#ff4040' : '#c070ff', 1.5); });
        s.veil(1);
    } },

    // Echos of Eternity
    TIME_WRAITH: { size: 1.15, floats: true, debris: '#6a5a88', body(s, put, fx) {
        const { phase, time } = s, breath = 0.02 * sin(time * 0.05), cast = max(s.wind, s.shot), pale = phase >= 3;
        put(HOURGLASS.shroud, -0.04, 0, 0.07 * sin(time * 0.035), 0.94 + breath, 0.92 - breath, 24);
        fx.glow(s, 0, 0, 1.1, pale ? '#ffffff' : '#a080ff', 0.28 + phase * 0.10);
        for (const side of SIDES) { // hands of a clock instead of arms: a long one and a short one
            const a = side > 0 ? time * 0.02 : time * 0.055, t = side * (0.55 + 0.35 * sin(a) - cast * 0.35), l = side > 0 ? 0.92 : 0.70;
            put(HOURGLASS.long, 0.06 + cos(t) * 0.48, side * 0.42 + sin(t) * 0.48, t, l, side * 0.9, 50);
            fx.glow(s, 0.06 + cos(t) * 0.9, side * 0.42 + sin(t) * 0.9, 0.18, '#ffd070', 0.3 + cast * 2);
        }
        put(HOURGLASS.glass, -0.16, 0, PI * (0.5 - 0.5 * cos(PI * clamp((time * 0.006 % 1 - 0.8) * 5))) , 0.88, 0.88, 62); // turned over now and then
        fx.glow(s, -0.16, 0, 0.4, '#ffc050', 0.5 + cast);
        put(HOURGLASS.head, 0.34, 0, 0.08 * sin(time * 0.04), 0.88, 0.88, 78);
        for (const side of SIDES) fx.glow(s, 0.51, side * 0.07, 0.11, pale ? '#ffffff' : '#90ffd8', 1.0 + s.shot + phase * 0.3);
        fx.mist(s, -0.8, sin(time * 0.8) * 0.5, 0.22, '#3a2c58');
        if (phase >= 2) fx.sparkle(s, sin(time) * 0.8, cos(time * 1.3) * 0.8, 0.16 * phase, '#ffd890');
    }, around(s, put, fx, b) {
        (b.clones || []).forEach((c, i) => s.echo(i, c.x, c.y, 0.65, 0.25 + 0.45 * clamp(c.life / (c.maxLife || 1)), [150, 120, 230], 0.35));
    } },

    TEMPORAL_RIFT: { floats: true, debris: '#4a3a70', body(s, put, fx) {
        const { phase, time } = s, beat = 0.03 * sin(time * 0.08), wide = 0.86 + phase * 0.04;
        fx.glow(s, 0, 0, 1.5, '#9050ff', 0.35 + phase * 0.12 + s.wind * 0.8);
        put(RIFT.hole, 0, 0, time * 0.05 - s.face, 1.05 + beat, 1.05 + beat, 16);
        put(RIFT.rim, 0, 0, -time * 0.008 - s.face, wide + beat, wide - beat, 44);
        ring(phase + 1, (a, i) => { if (sin(time * 0.5 + i * 2.4) > 0.3) { const t = a + time * 0.03; fx.arc(s, cos(t) * 0.5, sin(t) * 0.5, cos(t + 1.4) * 0.5, sin(t + 1.4) * 0.5, '#c090ff', 0.7); } });
        fx.glow(s, 0, 0, 0.45, '#ffffff', 0.5 + s.shot * 1.6 + s.wind);
        const a = time * 0.31; fx.sparkle(s, cos(a) * 1.0, sin(a) * 1.0, 0.35, '#c8a0ff');
    }, around(s, put, fx, b) {
        for (const r of b.rifts || []) { const a = r.angle - s.face, far = r.dist / s.radius, x = cos(a) * far, y = sin(a) * far; put(RIFT.portal, x, y, a, 0.95 + 0.06 * sin(s.time * 0.1 + r.angle), 0.95, 30); fx.glow(s, x, y, 0.55, '#a060ff', 0.9 + s.wind); }
        for (const w of b._shockwaves || []) fx.shock(w.x, w.y, w.r, clamp(w.life / 50));
    } },

    ETERNAL_COLLAPSE: { floats: true, debris: '#28285a', body(s, put, fx, b) {
        const { phase, time } = s, draw = ease(s, 'draw', b._absorbing ? 1 : 0, 0.10), beat = 0.015 * sin(time * 0.06), n = 5 + phase * 2, turn = time * 0.015;
        fx.glow(s, 0, 0, 1.9, '#4050ff', 0.30 + phase * 0.08 + draw * 0.6);
        ring(n, (a, i) => { const t = a + time * (0.008 + 0.004 * (i % 3)), far = (1.10 + 0.10 * (i % 2)) - draw * 0.35 * (0.5 + 0.5 * sin(time * 0.12 + i)); put(COLLAPSE.shard, cos(t) * far, sin(t) * far, t * 3, 0.8 + 0.3 * (i % 2), 0.8 + 0.3 * (i % 2), 30 + (i % 3) * 12); });
        put(COLLAPSE.core, 0, 0, time * 0.02 - s.face, 1.0 + beat - draw * 0.06, 1.0 + beat - draw * 0.06, 44);
        ring(3, (a, i) => { const t = a + time * 0.006 * (i % 2 ? -1 : 1) * phase - s.face, out = (phase - 1) * 0.035; put(COLLAPSE.gear, cos(t) * out, sin(t) * out, t, 0.94, 0.94, 66 + i * 4); }); // pieces of the clock it has swallowed
        for (const [k, l] of [[1, 1], [0.083, 0.68]]) put(COLLAPSE.hand, 0, 0, turn * 3 * k - s.face, l, 1, 84);
        fx.glow(s, 0, 0, 0.45, '#a0b0ff', 0.7 + s.shot * 1.6 + draw * 1.6);
        if (draw > 0.05) fx.gather(s, draw, '#8090ff');
        if (phase >= 3) ring(2, a => { if (sin(time * 0.7 + a) > 0.2) { const t = a + time * 0.09; fx.arc(s, cos(t) * 0.6, sin(t) * 0.6, cos(t + 0.8) * 1.05, sin(t + 0.8) * 1.05, '#8098ff', 0.8); } });
        if (phase >= 4) { fx.sparkle(s, sin(time) * 0.8, cos(time * 1.3) * 0.8, 0.6, '#c0c8ff'); fx.glow(s, 0, 0, 0.8, '#ffffff', 0.35 + 0.25 * sin(time * 0.4)); }
    }, around(s, put, fx) { if (s.draw > 0.05) fx.aura(s, s.radius * 1.8, '#6070ff'); } },

    MASK_GUARDIAN: { size: 1.1, floats: true, debris: '#b08a30', body(s, put, fx, b) {
        const { time } = s, open = s.rage, held = ease(s, 'held', b._shielded || b.immune ? 1 : 0, 0.12), go = ease(s, 'charge', b._charging ? 1 : 0, 0.2), bob = 0.012 * sin(time * 0.05);
        s.turn += (0.008 + go * 0.12 + open * 0.008) * s.dt;
        put(TRUEMASK.rays, -0.04, 0, s.turn - s.face, 0.92 - held * 0.10 + bob, 0.92 - held * 0.10 + bob, 26);
        fx.glow(s, 0, 0, 1.3, open ? '#ff8030' : '#ffc850', 0.30 + open * 0.2 + go * 0.8 + held * 0.3);
        for (const side of SIDES) { const x = 0.52 - go * 0.55 + s.shot * 0.30 + held * 0.12, y = side * (0.94 - held * 0.52 + 0.04 * sin(time * 0.06 + side)); put(TRUEMASK.hand, x, y, side * (held * -0.6 + go * 1.4), 1.0, side, 48 + held * 40); fx.glow(s, x, y, 0.3, '#ffd060', 0.4 + s.wind * 1.8 + held); }
        put(open ? TRUEMASK.open : TRUEMASK.face, go * 0.10, 0, 0.04 * sin(time * 0.03), 0.95, 0.95 + bob, 60);
        for (const side of SIDES) fx.glow(s, 0.13 + go * 0.1, side * 0.24, 0.20, open ? '#ff6020' : '#ffc040', 0.8 + s.shot * 1.6 + s.wind * 1.4 + open * 0.8);
        if (open) fx.sparkle(s, sin(time) * 0.6, cos(time * 1.3) * 0.6, 0.3, '#ffb050');
        if (go > 0.3) for (const y of [-0.5, 0.5]) fx.mist(s, -0.8, y, 0.6, '#8a7040');
        if (b._shielded && !b.immune) fx.shield(s);
    } },

    // What is left of Makuta after the end of time.
    MAKUTA_ECHO: { cape: 0.14, debris: '#4a2c70', body(s, put, fx, b) {
        if (!s.base) { s.base = [120, 60, 220]; s.baseAmount = 0.30; }
        s.tint(null);
        BASE_BOSSES.MAKUTA.body(s, put, fx, b);
        const n = 6; ring(n, a => { const t = a + (b._spiralAngle || 0) - s.face; fx.glow(s, cos(t) * 1.15, sin(t) * 1.15, 0.16, '#d080ff', 0.8 + s.shot); });
    }, around(s, put, fx, b) {
        (b._echoes || []).forEach((e, i) => s.echo(i, e.x, e.y, 0.55, 0.25 + 0.40 * clamp(e.life / (e.maxLife || 1)), [150, 70, 240], 0.55));
    } },

    CHROME_LEVIATHAN: { debris: '#8090a0', body(s, put, fx, b) {
        const { time } = s, beam = ease(s, 'beam', b._laserActive ? 1 : 0, 0.15), hot = s.rage, links = s.tail(5, 0.56);
        for (let i = links.length - 1; i >= 0; i--) {
            const { x, y, angle } = links[i], sway = 0.10 * sin(time * 0.05 - i * 0.9), size = 0.94 - i * 0.12;
            if (i === links.length - 1) { put(LEVIATHAN.tail, x, y, angle + sway * 2, 0.8, 0.8, 18); continue; }
            if (i === 0 || i === 2) for (const side of SIDES) { const t = angle + side * (2.0 + 0.28 * sin(time * 0.06 - i)); put(LEVIATHAN.fin, x + cos(t) * 0.46, y + sin(t) * 0.46, t, size * 0.8, side * size * 0.8, 14); }
            put(LEVIATHAN.segment, x - sin(angle) * sway * 0.3, y + cos(angle) * sway * 0.3, angle, size, size, 24 + (4 - i) * 6);
            if (hot) put(LEVIATHAN.glow, x - sin(angle) * sway * 0.3, y + cos(angle) * sway * 0.3, angle, size, size, 26 + (4 - i) * 6);
            fx.glow(s, x, y, 0.4 * size, '#60d8ff', 0.15 + hot * 0.5 + beam * 0.4 * (0.5 + 0.5 * sin(time * 0.5 + i)));
        }
        for (const side of SIDES) { const t = side * (1.95 + 0.20 * sin(time * 0.06)); put(LEVIATHAN.fin, cos(t) * 0.62, sin(t) * 0.62, t, 0.85, side * 0.85, 30); }
        put(LEVIATHAN.head, 0, 0, 0.05 * sin(time * 0.04), 0.90, 0.90 + s.shot * 0.02, 66);
        for (const side of SIDES) fx.glow(s, 0.32, side * 0.32, 0.20, beam > 0.3 ? '#ffffff' : '#60e0ff', 1.0 + s.shot * 1.4 + beam * 2 + hot * 0.5);
        if (hot) fx.sparkle(s, sin(time) * 0.7, cos(time * 1.3) * 0.7, 0.25, '#a0e8ff');
    }, around(s, put, fx, b) {
        for (const w of b._stompRings || []) fx.shock(w.x, w.y, w.r, clamp(w.life / 50));
        if (b._laserActive) { s.ray = b._ghost && s.beam > 0.2 ? s.ray + turned(s.ray, b._laserAngle) * near(0.5, s.dt) : b._laserAngle; fx.laser(s.x, s.y, s.ray, s.radius * 4.5 + 22); }
    } },

    // White knight; the hands of the clock are its swords.
    TEMPORAL_WARDEN: { debris: '#a8b0c0', body(s, put, fx, b) {
        const go = ease(s, 'charge', b._dashing ? 1 : 0, 0.25), step = sin(s.walk * 1.0) * s.run, hot = s.rage;
        for (const side of SIDES) put(WARDEN.foot, side * step * 0.34 - 0.06, side * 0.34, 0, 1.2, 1.2, 8);
        s.turn = b._ghost ? s.turn + turned(s.turn, b._bladeAngle || 0) * near(0.4, s.dt) : b._bladeAngle || 0;
        ring(4, a => { const t = a + s.turn - s.face; put(WARDEN.blade, cos(t) * 0.20, sin(t) * 0.20, t, 0.94, 0.94, 30); fx.glow(s, cos(t) * 1.05, sin(t) * 1.05, 0.18, hot ? '#ff70c0' : '#80c0ff', 0.7 + hot * 0.5 + go); });
        fx.glow(s, 0, 0, 0.8, hot ? '#ff80d0' : '#90c0ff', 0.35 + s.wind * 0.8 + go * 0.6);
        for (const side of SIDES) put(WARDEN.hand, 0.44 - go * 0.5 + s.shot * 0.3, side * 0.68, 0, 1.3, side * 1.3, 48);
        put(WARDEN.torso, go * 0.08, 0, step * 0.08, 1.20 + go * 0.06, 1.20 - go * 0.04, 58);
        put(WARDEN.head, 0.12 + go * 0.12, 0, 0, 1.18, 1.18, 76);
        for (const side of SIDES) fx.glow(s, 0.31 + go * 0.12, side * 0.11, 0.14, hot ? '#ff80d0' : '#a0d8ff', 1.2 + s.shot);
        if (go > 0.3) for (const y of [-0.4, 0.4]) fx.mist(s, -0.8, y, 0.7, '#a0a8c0');
    }, around(s, put, fx, b) { // tiles that are about to be wiped out: they strike at half their time
        for (const t of b._eraseTimers || []) { const gone = 1 - t.life / (t.maxLife || 60); fx.tile(t.x, t.y, (t.size || 64) / 2, clamp(gone * 2, 0.03, 1), gone > 0.5 ? 2 - gone * 2 : 0); }
    } },

    BOSS_THUNDER: { debris: '#6a6890', body(s, put, fx) {
        const { time } = s, step = sin(s.walk * 0.9) * s.run, ready = s.wind, hot = s.rage;
        for (const side of SIDES) put(TITAN.foot, side * step * 0.28 - 0.06, side * 0.38, 0, 1, side, 12);
        for (const side of SIDES) {
            const x = 0.50 + side * step * 0.16 - ready * 0.30 + s.shot * 0.30, y = side * (0.76 + ready * 0.06);
            s.link(TITAN.arm, 0, side * 0.64, x, y, 0.58, 44); put(TITAN.hammer, x + 0.14, y, side * 0.05, 0.88, side * 0.88, 54 + ready * 30);
            fx.glow(s, x + 0.08, y, 0.36, '#ffe060', 0.6 + ready * 2 + s.shot * 1.6 + hot * 0.5);
        }
        put(TITAN.body, 0, 0, step * 0.05, 0.92, 0.92, 62);
        fx.glow(s, 0, 0, 1.0, '#ffd840', 0.12 + hot * 0.25 + ready * 0.5);
        put(TITAN.head, 0.22, 0, 0.05 * sin(time * 0.035), 0.90, 0.90, 82);
        for (const side of SIDES) fx.glow(s, 0.38, side * 0.09, 0.12, '#fff080', 1.2 + s.shot);
        const n = 1 + hot * 2; for (let i = 0; i < n; i++) if (sin(time * 0.7 + i * 2.1) > 0.25) { const side = i % 2 ? 1 : -1; fx.arc(s, -0.06, side * 0.62, 0.62, side * -0.60 * cos(time * 0.4 + i), '#ffe880', 0.75); }
    }, around(s, put, fx, b) {
        for (const k of b._lightningArcs || []) fx.strike(k.x, k.y, clamp(k.life / (k.maxLife || 12)), '#ffe070');
    } },

    BOSS_SPIRIT: { size: 1.2, floats: true, debris: '#3a4a78', body(s, put, fx) {
        const { time } = s, breath = 0.02 * sin(time * 0.05), cast = max(s.wind, s.shot), hot = s.rage;
        put(REVENANT.robe, -0.02, 0, 0.06 * sin(time * 0.03), 0.92 + breath, 0.92 - breath, 26);
        fx.glow(s, 0, 0, 1.2, '#40d8d0', 0.28 + hot * 0.25 + cast * 0.5);
        put(REVENANT.beads, 0, 0, time * 0.012 - s.face, 1.0 + breath, 1.0 + breath, 56);
        for (const side of SIDES) { const x = 0.56 + cast * 0.22, y = side * (0.60 - cast * 0.12 + 0.04 * sin(time * 0.05 + side)); put(REVENANT.hand, x, y, side * -0.1, 1.05, side * 1.05, 62); fx.glow(s, x + 0.12, y, 0.3, '#60ffe8', 0.6 + cast * 2); }
        put(REVENANT.head, 0.16, 0, 0.08 * sin(time * 0.04), 1.0, 1.0, 80);
        for (const side of SIDES) fx.glow(s, 0.31, side * 0.12, 0.13, hot ? '#ff70a0' : '#80fff0', 1.1 + s.shot + hot * 0.6);
        fx.mist(s, -0.7, sin(time * 0.9) * 0.6, 0.20 + hot * 0.12, '#2a5a68');
    }, around(s, put, fx, b) { // souls that circle it and can be shot down
        s.souls ||= [];
        (b._orbs || []).forEach((o, i) => {
            if (!(o.hp > 0)) return;
            const wx = o._wx ?? s.x, wy = o._wy ?? s.y, k = s.souls[i] ||= { x: wx, y: wy }, by = b._ghost && abs(k.x - wx) + abs(k.y - wy) < 160 ? near(0.4, s.dt) : 1;
            k.x = mix(k.x, wx, by); k.y = mix(k.y, wy, by);
            const [x, y] = s.within(k.x, k.y), a = atan2(s.who.y - k.y, s.who.x - k.x) - s.face, worn = 0.7 + 0.3 * o.hp / (o.maxHp || o.hp);
            put(REVENANT.orb, x, y, a, 1.05 * worn, 1.05 * worn, 50); fx.glow(s, x, y, 0.5, '#50f0e0', 0.6 + worn * 0.6); fx.mist(s, x, y, 0.08, '#2a7a80');
        });
    } },

    // The dummy of the tutorial.
    BASIC: { debris: '#6a6470', body: (...how) => BASE_BOSSES.TANK.body(...how) },
};
