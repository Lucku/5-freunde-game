// enemies.js — how the enemies move. A pose works in the body's own space: its
// radius is 1, x points where it looks. It places parts from the ground upwards.
//
// `s` is what render/rigs.js knows about the body: `walk` (gait), `run` (0..1),
// `pace` (units per step), `close` (0..1, can touch its target), `wind` (0..1, about
// to attack), `shot` (1..0 after it), `alpha`, `time`, `seed`. Only things that an
// online snapshot tells too.

import { BEETLE, CALLER, EYE, GOLEM, IMP, KEG, KNIGHT, RUNNER, SHADE, STALKER, THIEF, TOAD } from '../parts/enemies.js';
import { CLIFF, DIVER, ERROR, HUSK, IDOL, MANTA, MOLE, ROTORS, STORMBAT, TEMPEST, UNMAKER } from '../parts/dlcEnemies.js';
import { PI, SIDES, abs, cos, floor, max, min, mix, sin } from './math.js';

const HOT = [255, 70, 20];
const TURN = 2 * PI;
/** Jumps between fixed values, `rate` times per step: for what is broken. */
const jitter = (s, n, rate = 0.12) => { const v = sin(floor(s.time * rate + s.seed) * 12.9898 + n * 78.233) * 43758.5453; return v - floor(v) - 0.5; };

export const ENEMY_POSES = {
    // Runs on all fours, throws itself forward when it is close enough to bite.
    BASIC(s, put) {
        const step = sin(s.walk), lunge = s.close * (0.5 + 0.5 * sin(s.time * 0.35)), bob = 0.03 * abs(step) * s.run;
        put(IMP.foot, -0.30 + step * 0.34, 0.42, 0, 1, 1, 8);
        put(IMP.foot, -0.30 - step * 0.34, -0.42, 0, 1, 1, 8);
        put(IMP.hand, 0.52 - step * 0.30 * s.run + lunge * 0.30, 0.64 - lunge * 0.22, -0.2 - lunge * 0.4, 1, 1, 14);
        put(IMP.hand, 0.52 + step * 0.30 * s.run + lunge * 0.30, -0.64 + lunge * 0.22, 0.2 + lunge * 0.4, 1, -1, 14);
        put(IMP.body, -0.04 + lunge * 0.06, 0, step * 0.10 * s.run, 1 + bob, 1 - bob, 26);
        put(IMP.head, 0.30 + lunge * 0.16 + 0.015 * sin(s.time * 0.07), 0, -step * 0.07 * s.run + 0.10 * sin(s.time * 0.05 + s.seed), 1, 1, 34);
    },

    // Hovers. The lens narrows and burns while it takes aim.
    SHOOTER(s, put, fx) {
        const flap = sin(s.time * 0.22 + s.seed), aim = s.wind, up = 1 + 0.04 * sin(s.time * 0.08 + s.seed);
        const back = s.shot * 0.22 + aim * 0.10;
        for (const side of SIDES) { // a pair of wide fins, and a small one behind each
            put(EYE.fin, -0.10, side * 0.60, side * (PI - 1.15 + flap * 0.24), up * 1.20, -side * up * 1.35, 30);
            put(EYE.fin, -0.50, side * 0.42, side * (PI - 0.45 + flap * 0.16), up * 0.95, -side * up * 0.95, 28);
        }
        put(EYE.ball, -0.10 - back * 0.4, 0, 0, 0.84 * up * (1 - aim * 0.04), 0.80 * up * (1 + aim * 0.05), 46);
        put(EYE.barrel, 0.42 - back, 0, 0, up * 1.05, up * 0.92, 52);
        const x = 0.88 - back;
        put(EYE.lens, x, 0, 0, 1, 1 - 0.68 * aim, 54);
        fx.glow(s, x + 0.1, 0, 0.30 + aim * 0.55, '#ffb030', 0.7 + aim * 3.2);
    },

    // Heavy: the body swings over the standing foot, the fists come down in turn.
    BRUTE(s, put) {
        const step = sin(s.walk), lift = cos(s.walk), smash = s.close * (0.5 + 0.5 * sin(s.time * 0.16));
        const sway = step * 0.10 * s.run;
        put(GOLEM.foot, -0.28 + step * 0.36, 0.44, 0, 1, 1, 10);
        put(GOLEM.foot, -0.28 - step * 0.36, -0.44, 0, 1, 1, 10);
        for (const side of [1, -1]) {
            const swing = side * step * s.run, up = max(0, side * lift) * s.run, x = 0.56 - swing * 0.38 + smash * 0.26, y = side * (0.86 - smash * 0.32);
            s.link(GOLEM.arm, 0.05, side * 0.70, x, y, 0.62, 30);
            put(GOLEM.fist, x, y, -side * (0.25 + smash * 0.5), 1 + up * 0.12, side * (1 + up * 0.12), 26 + up * 18);
        }
        put(GOLEM.body, -0.02, sway * 0.6, sway, 1, 1, 48);
        put(GOLEM.head, 0.50 + smash * 0.08, sway * 0.4, -sway * 0.8, 1, 1, 50);
    },

    // Waddles. The closer its target, the faster the fuse burns.
    BOMBER(s, put, fx) {
        const step = sin(s.walk * 1.2), beat = 0.5 + 0.5 * sin(s.fuse), swell = 1 + 0.07 * s.close * beat;
        put(KEG.foot, step * 0.34, 0.45, 0.1, 1, 1, 9);
        put(KEG.foot, -step * 0.34, -0.45, -0.1, 1, 1, 9);
        put(KEG.hand, 0.35 - step * 0.25, 0.86, 0.4, 1, 1, 18);
        put(KEG.hand, 0.35 + step * 0.25, -0.86, -0.4, 1, -1, 18);
        if (s.close > 0) s.tint(HOT, s.close * beat * 0.55);
        const wobble = step * 0.13 * s.run;
        put(KEG.knobs, 0, 0, wobble + PI / 6, 0.95 * swell, 0.95 * swell, 40);
        put(KEG.body, 0, 0, wobble, 0.90 * swell, 0.90 * swell, 44);
        put(KEG.fuse, -0.66, 0.06, wobble + 0.2, 1, 1, 50);
        s.tint(null);
        fx.sparkle(s, -0.80, 0.34, 0.10 + s.close * 0.35, '#ffb040');
        fx.glow(s, -0.80, 0.34, 0.30 + 0.25 * s.close * beat, '#ff9030', 1.6 + 3 * s.close * beat);
    },

    // Leans into its run; the sickles trail behind and swing when it is close.
    SPEEDSTER(s, put) {
        const step = sin(s.walk * 0.8), slash = s.close * (0.5 + 0.5 * sin(s.time * 0.55)), lean = s.run * 0.14;
        for (const side of SIDES) put(RUNNER.leg, -0.10 + side * step * 0.42, side * 0.30, side * step * 0.15, 1, side, 6);
        for (const side of SIDES) put(RUNNER.blade, -0.34 + slash * 0.72 - step * side * 0.08, side * (0.72 - slash * 0.10), side * (PI - 0.42 - slash * 2.2), 1, -side, 15);
        put(RUNNER.body, -0.04 + lean * 0.4, 0, step * 0.10 * s.run, 1 + lean, 1 - lean * 0.6, 20);
        put(RUNNER.head, 0.44 + lean, step * 0.03, -step * 0.10 * s.run, 1, 1, 24);
    },

    SWARM(s, put) {
        const step = sin(s.walk * 0.7 + s.seed), wag = step * 0.12;
        put(BEETLE.legs, 0, 0, wag * 1.8, 1 + step * 0.06, 1, 4);
        put(BEETLE.shell, s.close * 0.12 * sin(s.time * 0.5), 0, wag, 1, 1, 12);
    },

    // Glides. Its seals close in and light up while it calls somebody.
    SUMMONER(s, put, fx) {
        const sway = sin(s.time * 0.045 + s.seed), call = s.wind, up = 1 + 0.05 * call + s.shot * 0.08;
        put(CALLER.robe, 0, 0, sway * 0.10, up, up, 30);
        for (const side of SIDES) put(CALLER.hand, 0.52 + call * 0.16, side * (0.62 - call * 0.16) + sway * 0.03, side * (-0.15 + call * 0.45), 1, side, 38);
        put(CALLER.hood, 0.10, 0, -sway * 0.08, 1, 1, 50);
        const far = 1.36 - call * 0.30 + s.shot * 0.5;
        for (let i = 0; i < 3; i++) {
            const a = s.turn + i * TURN / 3, x = cos(a) * far, y = sin(a) * far;
            put(CALLER.seal, x, y, a, 1, 1, 58);
            fx.glow(s, x, y, 0.42 + call * 0.35, '#4aa0ff', 0.35 + call * 2.2);
        }
        s.turn += (0.022 + call * 0.10) * s.dt;
        if (call > 0) fx.glow(s, 0.75, 0, 0.5 + call * 0.4, '#4aa0ff', call * 2.4);
    },

    GHOST(s, put, fx) {
        const wave = sin(s.time * 0.07 + s.seed), reach = s.close * (0.6 + 0.4 * sin(s.time * 0.2));
        put(SHADE.drape, -0.06, 0, wave * 0.12, 1 + 0.06 * sin(s.time * 0.09), 1 + 0.05 * wave, 20);
        for (const side of SIDES) put(SHADE.sleeve, 0.48 + reach * 0.28, side * (0.52 - reach * 0.14), side * (0.18 - reach * 0.35) + wave * 0.10, 1, side, 26);
        s.solid(max(s.alpha, 0.35)); // a face in the dark, while the rest is not to be seen
        put(SHADE.face, 0.14, wave * 0.04, -wave * 0.08, 1, 1, 34);
        fx.glow(s, 0.40, 0, 0.45, '#7fe0ff', 0.5 * max(s.alpha, 0.35));
    },

    // Stands on four legs. The line of its aim is there from the start and burns before the shot.
    SNIPER(s, put, fx) {
        const step = s.walk * 1.1, aim = s.wind, back = s.shot * 0.30 + aim * 0.06;
        for (let i = 0; i < 4; i++) {
            const side = i % 2 ? 1 : -1, front = i < 2 ? 1 : -1, a = side * (front > 0 ? 0.72 : 2.35) + side * front * sin(step + (i === 0 || i === 3 ? 0 : PI)) * 0.26 * s.run;
            put(STALKER.leg, cos(a) * 0.78, sin(a) * 0.78, a, 1, side, 18);
        }
        put(STALKER.body, -0.10 - back * 0.5, 0, 0, 1, 1, 30);
        put(STALKER.scope, 0.36 - back, 0, 0, 1, 1, 38);
        fx.aim(s, 1.10 - back, 0, 400, 0.25 + aim * aim * 1.3);
        fx.glow(s, 1.08 - back, 0, 0.26 + aim * 0.45 + s.shot * 0.6, '#ff7030', 0.6 + aim * 3 + s.shot * 4);
    },

    // Hops: long on the ground, short in the air.
    TOXIC(s, put, fx) {
        const hop = max(0, sin(s.walk * 0.9)) * s.run, breath = 0.5 + 0.5 * sin(s.time * 0.10 + s.seed), up = 1 + hop * 0.10;
        for (const side of SIDES) {
            put(TOAD.leg, -0.46 - hop * 0.34, side * (0.80 - hop * 0.12), side * (1.05 - hop * 1.2), 1.05 + hop * 0.35, side * 1.05, 10);
            put(TOAD.leg, 0.52 + hop * 0.18, side * 0.70, side * 0.60, 0.80, side * 0.80, 10);
        }
        put(TOAD.throat, 0.66 + breath * 0.10, 0, 0, 0.8 + breath * 0.4, 0.8 + breath * 0.35, 16);
        put(TOAD.body, 0, 0, 0, 0.98 * up * (1 + breath * 0.02), 0.80 * up * (1 + breath * 0.05), 30 + hop * 14);
        fx.glow(s, -0.25, 0, 0.8, '#8cff4a', 0.22 + breath * 0.12);
        fx.mist(s, -0.6, 0, 0.08, '#4f9a2a');
    },

    SHIELDER(s, put) {
        const step = sin(s.walk), smash = s.close * (0.5 + 0.5 * sin(s.time * 0.2)), sway = step * 0.07 * s.run;
        put(KNIGHT.cloak, -0.18, 0, -sway * 1.6, 1 + s.run * 0.06, 1, 16);
        for (const side of SIDES) put(KNIGHT.fist, 0.56 + side * step * 0.12 * s.run + smash * 0.22, side * (0.66 - smash * 0.2), 0, 1, side, 26);
        put(KNIGHT.torso, 0, 0, sway, 1, 1, 40);
        put(KNIGHT.helm, 0.10, 0, -sway, 1, 1, 48);
        const a = s.time * 0.1; // as the old picture turned it: once around in a second
        put(KNIGHT.slab, cos(a) * 1.42, sin(a) * 1.42, a, 1, 1, 46);
    },

    GOBLIN(s, put) {
        const step = sin(s.walk * 0.9), stab = s.close * (0.5 + 0.5 * sin(s.time * 0.4));
        for (const side of SIDES) put(THIEF.foot, side * step * 0.40, side * 0.34, 0, 1, 1, 6);
        put(THIEF.sack, -0.40, step * 0.06, step * 0.16, 1, 1, 20);
        put(THIEF.knife, 0.72 + stab * 0.34, 0.52 - stab * 0.2, -0.25 - stab * 0.2, 1, 1, 18);
        put(THIEF.head, 0.18, -step * 0.03, -step * 0.10, 1, 1, 26);
    },

    // ── DLC ──────────────────────────────────────────────────────────────────
    GOLEM(s, put) {
        const step = sin(s.walk), smash = s.close * (0.5 + 0.5 * sin(s.time * 0.15)), sway = step * 0.08 * s.run;
        for (const side of SIDES) put(CLIFF.foot, -0.10 + side * step * 0.34, side * 0.42, 0, 1, side, 8);
        for (const side of SIDES) put(CLIFF.fist, 0.66 - side * step * 0.22 * s.run + smash * 0.24, side * (0.84 - smash * 0.4), side * 0.2, 1, side, 24);
        put(CLIFF.body, 0, 0, sway, 1, 1, 44);
        put(CLIFF.head, 0.60 + smash * 0.08, 0, -sway, 1, 1, 42);
    },

    // Below ground it is see-through for the rules (alpha 0.3) and only a ridge of earth here.
    BURROWER(s, put, fx) {
        if (s.alpha < 0.5) {
            const heave = 0.04 * sin(s.time * 0.5);
            s.solid();
            put(MOLE.mound, 0, 0, s.way - s.face, 1 + heave, 1 - heave, 9);
            fx.dirt(s, 0.5);
            return;
        }
        const dig = sin(s.walk), stab = s.close * (0.5 + 0.5 * sin(s.time * 0.3));
        for (const side of SIDES) { put(MOLE.claw, -0.46 - side * dig * 0.16, side * 0.62, side * 0.5, 0.75, side * 0.75, 8); put(MOLE.claw, 0.52 + side * dig * 0.28 * s.run, side * 0.72, side * (0.25 - dig * side * 0.2), 1, side, 16); }
        put(MOLE.body, 0, 0, dig * 0.06, 1, 1, 30);
        put(MOLE.drill, 0.94 + stab * 0.2, 0, 0, 1, 0.92 + 0.08 * sin(s.time * 1.3), 28);
    },

    CLOUD_BAT(s, put, fx) {
        const flap = sin(s.time * 0.42 + s.seed), fold = 0.80 + 0.22 * flap;
        for (const side of SIDES) put(STORMBAT.wing, -0.10, side * 0.86 * fold, side * (PI / 2 - 0.10 - flap * 0.16), fold, -side, 24 + flap * 8);
        put(STORMBAT.body, 0.02, 0, 0, 1 + 0.04 * flap, 1 - 0.05 * flap, 30);
        fx.sparkle(s, sin(s.time) * 0.8, cos(s.time * 1.7) * 0.9, 0.05, '#b8ccff');
    },

    // The wheels turn faster and the core flares before the bolt.
    STORM_ELEMENTAL(s, put, fx) {
        s.turn += (0.05 + s.wind * 0.22 + s.shot * 0.1) * s.dt;
        const swell = 1 + 0.04 * sin(s.time * 0.09) + s.shot * 0.12 - s.wind * 0.05;
        put(TEMPEST.outer, 0, 0, s.turn - s.face, swell, swell, 24);
        put(TEMPEST.inner, 0, 0, -s.turn * 1.6 - s.face, swell, swell, 38);
        put(TEMPEST.core, 0.06, 0, 0, 1 + s.wind * 0.45, 1 + s.wind * 0.45, 46);
        fx.glow(s, 0.05, 0, 0.6 + s.wind * 0.8 + s.shot * 0.6, '#ffd860', 0.8 + s.wind * 2.6 + s.shot * 3);
        const reach = 0.7 + s.wind * 0.4, a = s.time * 0.21, b = a + 2.2;
        if (sin(s.time * 0.6 + s.seed) > 0.35 - s.wind) fx.arc(s, 0, 0, cos(a) * reach, sin(a) * reach, '#ffe27a', 0.8 + s.wind * 1.5);
        if (s.wind > 0.2) fx.arc(s, 0, 0, cos(b) * reach, sin(b) * reach, '#ffe27a', s.wind * 2);
    },

    ZEUS_BOT(s, put, fx) {
        const step = sin(s.walk), swing = s.close * (0.5 + 0.5 * sin(s.time * 0.2)), sway = step * 0.06 * s.run;
        for (const side of SIDES) put(IDOL.foot, -0.04 + side * step * 0.32, side * 0.34, 0, 1, side, 8);
        const rx = 0.50 + swing * 0.32 - step * 0.12 * s.run, ry = 0.84 - swing * 0.3, lx = 0.50 + step * 0.12 * s.run;
        s.link(IDOL.arm, 0, 0.70, rx, ry, 0.56, 34); s.link(IDOL.arm, 0, -0.70, lx, -0.78, 0.56, 34);
        put(IDOL.bolt, rx + 0.16, ry, -0.30 + swing * 0.5, 1, 1, 42);
        put(IDOL.hand, rx, ry, 0, 1, 1, 46); put(IDOL.hand, lx, -0.78, 0, 1, -1, 44);
        put(IDOL.torso, 0, 0, sway, 1, 1, 60);
        put(IDOL.head, 0.12, 0, -sway, 1, 1, 70);
        const [bx, by] = [rx + 0.16, ry];
        fx.glow(s, bx + 0.5, by - 0.1, 0.45, '#ffd860', 0.9);
        if (sin(s.time * 0.37 + s.seed) > 0.55) fx.arc(s, bx + 0.7, by - 0.2, -0.45, 0.24, '#ffe27a', 0.9);
    },

    // Wings wide while it circles, laid back while it dives. Only its speed tells.
    HARPY(s, put) {
        const dive = min(1, max(0, (s.pace - 3.4) / 2.2)), flap = sin(s.time * 0.26 + s.seed) * (1 - dive);
        s.lean = mix(s.lean, dive, min(1, 0.25 * s.dt));
        const k = s.lean, spread = (1 - k * 0.62) * (0.90 + 0.12 * flap);
        put(DIVER.tail, -0.62 - k * 0.12, 0, flap * 0.08, 1 + k * 0.3, 1 - k * 0.5, 22);
        for (const side of SIDES) put(DIVER.wing, -0.08 - k * 0.46, side * (0.86 * spread + 0.10), side * (PI / 2 + k * 0.85 - flap * 0.10), spread * 0.92 + k * 0.5, -side * (1 - k * 0.3), 28 + flap * 8);
        put(DIVER.body, 0.06, 0, 0, 1 + k * 0.10, 1 - k * 0.12, 34);
    },

    AERO_DRONE(s, put, fx) {
        const burst = min(1, max(0, (s.pace - 1.9) / 1.4));
        s.lean = mix(s.lean, burst, min(1, 0.2 * s.dt));
        s.turn += (0.55 + s.lean * 0.5) * s.dt;
        const tilt = 0.05 * sin(s.time * 0.06 + s.seed);
        put(ROTORS.hull, 0, 0, tilt, 1 - s.lean * 0.10, 1, 30);
        for (const [i, [x, y]] of [[0.74, 0.74], [0.74, -0.74], [-0.74, 0.74], [-0.74, -0.74]].entries()) put(ROTORS.rotor, x * (1 - s.lean * 0.10), y, s.turn * (i % 3 ? -1 : 1) + i, 1, 1, 40);
        put(ROTORS.eye, 0.62, 0, 0, 1, 1, 34);
        fx.glow(s, 0, 0, 0.45 + s.lean * 0.4, '#60e0ff', 0.6 + s.lean * 2);
    },

    CLOUD_MANTA(s, put, fx) {
        const beat = sin(s.time * 0.06 + s.seed), wave = sin(s.time * 0.12);
        for (let i = 2; i >= 0; i--) put(MANTA.tail, -1.22 - i * 0.55, wave * 0.05 * (i + 1) * (i % 2 ? -1 : 1), sin(s.time * 0.12 - i * 0.9) * 0.14 * (i + 1), 0.55, 1 - i * 0.28, 16);
        for (const side of SIDES) put(MANTA.wing, 0, side * (0.62 + 0.03 * beat), side * beat * 0.06, 1, side * (0.94 + 0.12 * beat), 22 + beat * 6);
        put(MANTA.body, 0.06, 0, 0, 1, 1, 30);
        fx.glow(s, 0, 0, 0.9, '#80d8ff', 0.25 * s.alpha);
    },

    // The plates drift apart while nothing can touch it.
    VOID_WALKER(s, put, fx) {
        const gone = s.alpha < 0.5 ? 1 : 0;
        s.lean = mix(s.lean, gone, min(1, 0.12 * s.dt));
        const far = 1 + s.lean * 0.55, sway = sin(s.time * 0.05 + s.seed), step = sin(s.walk) * 0.06 * s.run;
        if (gone) s.solid(0.35);
        put(HUSK.core, -0.06, 0, sway * 0.16, 1 + 0.04 * sway, 1, 18);
        for (const side of SIDES) put(HUSK.shoulder, (-0.02 + side * step) * far, side * 0.64 * far, side * (0.10 + s.lean * 0.6), 1, side, 40);
        put(HUSK.chest, 0.36 * far, 0, sway * 0.05, 1, 1, 38);
        put(HUSK.helm, 0.10 + s.lean * 0.2, 0, -sway * 0.08, 1, 1, 52);
        fx.glow(s, 0.02, 0, 0.75, '#9a50ff', 0.6 + s.lean * 1.4);
        fx.mist(s, -0.5, 0, 0.10, '#3c1a66');
    },

    // Its pieces never agree on where they are.
    GLITCH(s, put, fx) {
        const tear = jitter(s, 9, 0.2) > 0.32 ? 1 : 0;
        put(ERROR.pink, -0.40 + jitter(s, 1) * 0.5, 0.46 + jitter(s, 2) * 0.4, 0, 1, 1 + tear * 0.8, 14);
        put(ERROR.blue, -0.30 + jitter(s, 3) * 0.6, -0.50 + jitter(s, 4) * 0.4, 0, 1 + tear, 1, 14);
        put(ERROR.block, -0.10 + jitter(s, 5) * 0.10, jitter(s, 6) * 0.10, 0, 1.25, 1.25, 24);
        put(ERROR.blue, 0.44 + jitter(s, 7) * 0.4, 0.40 + jitter(s, 8) * 0.5, 0, 0.7, 0.9, 26);
        put(ERROR.pink, 0.52 + jitter(s, 10) * 0.4, -0.38 + jitter(s, 11) * 0.5, 0, 0.6, 0.6, 26);
        put(ERROR.face, 0.24 + tear * 0.22, tear * 0.20 * jitter(s, 12), 0, 1.05, 1.05, 34);
        fx.glow(s, 0, 0, 1.0, tear ? '#30e8ff' : '#ff40c0', 0.35);
    },

    // Three orbs circle where they really hit (ChaosEnemies.js): 30 units off its edge.
    ENTROPY_MAGE(s, put, fx) {
        const sway = sin(s.time * 0.05 + s.seed), cast = s.wind, far = 1 + 30 / s.radius;
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + s.time * 0.012, life = (s.time * 0.011 + i * 0.25) % 1; put(UNMAKER.scrap, cos(a) * (0.85 + life * 0.6), sin(a) * (0.85 + life * 0.6), s.time * 0.05 + i, 1.1 - life, 1.1 - life, 12); }
        put(UNMAKER.robe, 0, 0, s.time * 0.008, 1 + 0.02 * sway, 1 + 0.02 * sway, 32);
        put(UNMAKER.head, 0.12, 0, sway * 0.05, 1 + cast * 0.06, 1 + cast * 0.06, 50);
        for (let i = 0; i < 3; i++) {
            const a = s.spin - s.face + i * TURN / 3, x = cos(a) * far, y = sin(a) * far;
            put(UNMAKER.orb, x, y, s.time * 0.1, 1, 1, 44);
            fx.glow(s, x, y, 0.5, '#b060ff', 1.1);
        }
        fx.glow(s, 0.30, 0, 0.35 + cast * 0.5, '#b060ff', 0.7 + cast * 2.6 + s.shot * 2);
    },
};

/** What is left of them, where it is not stone. */
export const DEBRIS = {
    SPEEDSTER: '#7a3040', SWARM: '#6a3c98', SUMMONER: '#3a6aa8', GHOST: '#a8c4d8', SNIPER: '#3f7f86', TOXIC: '#58b83a', GOBLIN: '#c99a40',
    BURROWER: '#7a5238', CLOUD_BAT: '#6a7ca8', STORM_ELEMENTAL: '#8ea0c4', ZEUS_BOT: '#b08048', HARPY: '#48b6c4', AERO_DRONE: '#7a8894', CLOUD_MANTA: '#a8bcca',
    VOID_WALKER: '#5a3c88', GLITCH: '#e040c0', ENTROPY_MAGE: '#8442ac',
};
