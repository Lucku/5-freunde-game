// rigs.js — puts characters together from their parts (render/parts/) and moves
// them. Everything here is looked at, never played with: the simulation knows
// nothing of it, and it reads only what online snapshots carry too, so that a
// partner's screen shows the same.
//
// `pose` functions work in the character's own space: the body's radius is 1,
// x points where it looks. They place parts from the ground upwards.

import { viewNow } from '../core/viewClock.js';
import { BOMB, WINDUP_STEPS, getEnemySubType, windingUp } from '../core/systems/enemySystem.js';
import { PROJ_FLAG } from '../core/systems/projectileSystem.js';
import { EYE, GOLEM, IMP, KEG } from './parts/enemies.js';
import { SIEGE } from './parts/tank.js';
import { FIRE_HERO } from './parts/fire.js';
import { layoutOf } from './ground.js';

const STEP = 1000 / 60;        // rates below are per simulation step
const MAX_REMAINS = 160;       // pieces of the fallen
const FALLEN = 46;             // steps until they are gone

const { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const near = (rate, dt) => 1 - (1 - rate) ** dt; // share of the way in `dt` steps
const turned = (from, to) => atan2(sin(to - from), cos(to - from));

const WHITE = [255, 255, 255], FROST = [150, 205, 255], TOXIC = [57, 211, 83], HOT = [255, 70, 20], SHADE = [18, 8, 8];

const POSES = {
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
        put(EYE.fin, -0.45, 0.55, PI - 0.75 + flap * 0.22, up, -up, 30);
        put(EYE.fin, -0.45, -0.55, PI + 0.75 - flap * 0.22, up, up, 30);
        put(EYE.ball, -back * 0.4, 0, 0, up * (1 - aim * 0.04), up * (1 + aim * 0.05), 46);
        put(EYE.barrel, 0.42 - back, 0, 0, up, up, 52);
        const x = 0.86 - back;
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
        put(KEG.body, 0, 0, wobble, swell, swell, 44);
        put(KEG.fuse, -0.66, 0.06, wobble + 0.2, 1, 1, 50);
        s.tint(null);
        fx.sparkle(s, -0.80, 0.34, 0.10 + s.close * 0.35, '#ffb040');
        fx.glow(s, -0.80, 0.34, 0.30 + 0.25 * s.close * beat, '#ff9030', 1.6 + 3 * s.close * beat);
    },

    // The hull follows the tracks, the mask follows its target.
    TANK(s, put, fx) {
        const slam = s.slam, up = slam > 0 ? sin(min(slam / 0.85, 1) * PI * 0.5) * (slam > 0.93 ? (1 - slam) / 0.07 : 1) : 0;
        s.turn += (0.004 + s.wind * 0.09) * s.dt;      // spins up before it fires
        const size = 1 + up * 0.13 - s.shot * 0.02, shake = s.rage * 0.008 * sin(s.time * 1.7);
        const way = turned(s.face, s.way);
        put(s.rage ? SIEGE.broken : SIEGE.hull, shake, shake, way, size, size, 62 + up * 60);
        for (const side of [1, -1]) {
            const x = cos(way) * -0.80 - sin(way) * side * 0.46, y = sin(way) * -0.80 + cos(way) * side * 0.46;
            put(SIEGE.stack, x * size, y * size, 0, size, size, 80 + up * 60);
            fx.smoke(s, x * size, y * size, 0.05 + s.rage * 0.08);
        }
        const kick = 1 + s.shot * 0.10;
        put(SIEGE.turret, 0, 0, s.turn - s.face, size * kick, size * kick, 84 + up * 60);
        put(SIEGE.mask, 0.24, 0, 0, size, size, 92 + up * 60);
        fx.glow(s, 0, 0, 0.45, s.rage ? '#ff5020' : '#ff8a30', 0.35 + s.shot * 3 + s.wind * 1.4 + up * 1.6 + s.rage * 0.25);
    },
};

// Horned mask, plates of magma, a cape that burns at its hem.
function poseFire(s, p, put, fx) {
    const step = sin(s.walk), along = turned(s.face, s.way), run = s.run;
    for (const side of [1, -1]) put(FIRE_HERO.foot, cos(along) * side * step * 0.36 * run - 0.05, side * 0.30 + sin(along) * side * step * 0.30 * run, along * 0.4 * run, 1, 1, 8);

    const c = s.cape;
    for (let i = c.length - 1; i > 0; i--) s.ribbon(FIRE_HERO.cape, i - 1, c.length - 1, c[i - 1], c[i], 1 + 0.03 * i + 0.04 * sin(s.time * 0.14 - i * 0.7), 14 + (c.length - i) * 1.5);
    const end = c[c.length - 1];
    fx.cape(s, end.x, end.y, atan2(end.y - c[c.length - 2].y, end.x - c[c.length - 2].x), run);

    // Right hand: throws fire, or swings the blade from one side to the other.
    const swing = s.swing, twist = swing >= 0 ? mix(-0.45, 0.45, swing) : -s.shot * 0.22 + step * 0.06 * run;
    let rx = 0.62 + step * 0.16 * run + s.shot * 0.48, ry = 0.60 - s.shot * 0.34;
    if (swing >= 0) { const a = mix(-1.15, 1.15, swing * swing * (3 - 2 * swing)); rx = cos(a) * 0.98; ry = sin(a) * 0.98; }
    const lx = 0.60 - step * 0.16 * run - s.shot * 0.12, ly = -0.60;
    const shoulder = side => [-0.04 * cos(twist) - side * 0.62 * sin(twist), side * 0.62 * cos(twist)];
    s.link(FIRE_HERO.arm, ...shoulder(1), rx, ry, 0.56, 24);
    s.link(FIRE_HERO.arm, ...shoulder(-1), lx, ly, 0.56, 24);
    put(FIRE_HERO.hand, rx, ry, swing >= 0 ? atan2(ry, rx) : -0.2, 1.25, 1.25, 26);
    put(FIRE_HERO.hand, lx, ly, 0.2, 1.25, -1.25, 26);
    put(FIRE_HERO.torso, 0, 0, twist, 1 + 0.015 * sin(s.time * 0.06), 1, 36);
    put(FIRE_HERO.head, 0.16, 0, twist * 0.35, 1.12, 1.12, 46);
    const heat = p.transformActive ? 1 : 0;
    fx.glow(s, rx + 0.14, ry, 0.34 + s.shot * 0.4 + heat * 0.25, '#ff7a20', 0.55 + s.shot * 2.4 + heat * 1.6);
    fx.glow(s, lx + 0.14, ly, 0.30 + heat * 0.25, '#ff7a20', 0.45 + heat * 1.6);
    if (heat) fx.ablaze(s);
}

export function createRigs(forge, fx) {
    const known = new Map();             // entity → how it moves
    const placed = []; let count = 0;          // this frame's parts, in drawing order
    let remains = [];
    let now = viewNow(), dt = 0, frame = 0, layout = null, edge = null, tint = null, amount = 0, opacity = 1;

    function place(part, x, y, angle, sx, sy, height, cell = forge.cell(part)) {
        const p = placed[count++] ||= {};
        p.cell = cell;
        p.x = x; p.y = y; p.angle = angle; p.sx = sx; p.sy = sy; p.height = height;
        p.opacity = opacity; p.tint = tint; p.amount = amount;
        return p;
    }

    function create(x, y) {
        const s = {
            x, y, face: 0, way: 0, walk: Math.random() * 6, run: 0, time: 0, seed: Math.random() * 6, radius: 20,
            close: 0, wind: 0, shot: 0, fuse: 0, hurt: 0, slam: 0, rage: 0, swing: -1, turn: 0, dt: 0, vx: 0, vy: 0, squash: 0,
            cape: null, last: frame, fresh: true, type: '', away: 1e9, wasSlam: 0,
            tint(color, much = 0) { tint = color || s.base; amount = color ? max(much, 0) : s.baseAmount; },
            base: null, baseAmount: 0,
            put(part, px, py, angle = 0, sx = 1, sy = 1, height = 20) {
                const k = s.radius / part.radius, c = cos(s.face), n = sin(s.face), flat = 1 - s.squash * 0.16, wide = 1 + s.squash * 0.12;
                px *= s.radius * flat; py *= s.radius * wide;
                place(part, s.x + px * c - py * n, s.y + px * n + py * c, s.face + angle, sx * k * flat, sy * k * wide, height * k);
            },
            /** Slice `i` of `n` of a long part, between two points of the world. */
            ribbon(part, i, n, a, b, wide, height) {
                const cell = forge.slices(part, n)[i], k = s.radius / part.radius, long = hypot(a.x - b.x, a.y - b.y) / (cell.wide * 2);
                place(part, (a.x + b.x) / 2, (a.y + b.y) / 2, atan2(a.y - b.y, a.x - b.x), long * 1.1, wide * k, height * k, cell);
            },
            /** A limb between two points; `length`: of the part as sculpted. */
            link(part, x0, y0, x1, y1, length, height) { s.put(part, (x0 + x1) / 2, (y0 + y1) / 2, atan2(y1 - y0, x1 - x0), max(0.35, hypot(x1 - x0, y1 - y0) / length), 1, height); },
            /** Own space → world. */
            at(px, py) { const c = cos(s.face) * s.radius, n = sin(s.face) * s.radius; return [s.x + px * c - py * n, s.y + px * n + py * c]; },
        };
        return s;
    }

    /** Follow an entity: how far it went, where it looks. */
    function follow(key, x, y, radius, look, still) {
        let s = known.get(key);
        if (!s) known.set(key, s = create(x, y));
        const dx = x - s.x, dy = y - s.y, moved = hypot(dx, dy), jump = moved > 160 || s.fresh;
        s.radius = radius;
        if (jump) { s.face = look; s.way = look; s.cape = null; s.fresh = false; s.vx = s.vy = 0; } else if (dt > 0) {
            s.vx = dx / dt; s.vy = dy / dt;
            const speed = moved / dt;
            s.run = mix(s.run, clamp(speed / 1.2), near(0.2, dt));
            s.walk += moved / radius * 1.5;
            if (speed > 0.15) s.way += turned(s.way, atan2(dy, dx)) * near(0.18, dt);
            if (!still) s.face += turned(s.face, look) * near(0.3, dt);
        }
        if (!still) s.time += dt;
        s.x = x; s.y = y; s.last = frame; s.dt = dt;
        s.shot = max(0, s.shot - 0.09 * dt);
        s.squash *= 0.82 ** dt;
        return s;
    }

    function nearestPlayer(rs, x, y) {
        const { player: a, player2: b } = rs;
        if (!b || b.isDead) return a;
        return a.isDead || hypot(b.x - x, b.y - y) < hypot(a.x - x, a.y - y) ? b : a;
    }

    function cape(s) {
        const back = s.radius * 0.235, bx = s.x + cos(s.face) * s.radius * 0.10, by = s.y + sin(s.face) * s.radius * 0.10;
        s.cape ||= Array.from({ length: 10 }, (_, i) => ({ x: bx - cos(s.face) * back * i, y: by - sin(s.face) * back * i }));
        s.cape[0].x = bx; s.cape[0].y = by;
        let angle = s.face + PI;
        for (let i = 1; i < s.cape.length; i++) {
            const a = s.cape[i - 1], b = s.cape[i];
            const wave = sin(s.time * 0.11 - i * 0.55) * (0.035 + s.run * 0.075);
            const ex = a.x + cos(angle + wave) * back, ey = a.y + sin(angle + wave) * back, k = near(0.30, s.dt);
            b.x += (ex - b.x) * k; b.y += (ey - b.y) * k;           // stiff enough to hang down the back
            const d = hypot(b.x - a.x, b.y - a.y) || 1;
            b.x = a.x + (b.x - a.x) / d * back; b.y = a.y + (b.y - a.y) / d * back;
            angle = atan2(b.y - a.y, b.x - a.x);
        }
    }

    const range = from => ({ from, to: count });

    function finish(s, pose, from, ...more) {
        pose(s, ...more, s.put, fx);
        tint = null; amount = 0; opacity = 1;
        return range(from);
    }

    // Colour over the whole body: hits, frost, poison.
    function mood(s, hit, frozen, poison) {
        if (hit > s.hurt + 0.3) s.squash = 1;
        s.hurt = hit;
        s.base = null; s.baseAmount = 0;
        if (hit > 0) { s.base = WHITE; s.baseAmount = hit * 0.75; } else if (frozen > 0) { s.base = FROST; s.baseAmount = 0.55; } else if (poison > 0) { s.base = TOXIC; s.baseAmount = 0.25 + min(1, poison / 100) * 0.35; }
        tint = s.base; amount = s.baseAmount;
    }

    /** Has this boss just fired in all directions? Told by the shots around it, so online looks the same. */
    function fires(rs, b) {
        let n = 0;
        for (let i = 0; i < rs.projectileCount; i++) if (rs.projectileFlags[i] & PROJ_FLAG.IS_ENEMY && hypot(rs.projectileX[i] - b.x, rs.projectileY[i] - b.y) < b.radius * 0.7) n++;
        return n > 6;
    }

    // Whoever was there a moment ago and is not any more falls apart.
    function fall(s) {
        if (s.type === 'hero') return;
        const from = count, before = dt, heavy = s.radius > 45;
        dt = 0; s.dt = 0;
        POSES[s.type](s, s.put, fx.silent);
        dt = before;
        for (let i = from; i < count && remains.length < MAX_REMAINS; i++) {
            const p = placed[i], a = atan2(p.y - s.y, p.x - s.x) + (Math.random() - 0.5) * 1.2, push = (0.6 + Math.random() * 2.2) * (heavy ? 2.2 : 1);
            remains.push({ ...p, vx: cos(a) * push + s.vx * 0.5, vy: sin(a) * push + s.vy * 0.5, spin: (Math.random() - 0.5) * 0.3, lift: 0, up: 1.5 + Math.random() * 2, age: heavy ? -90 : 0, tint: null, amount: 0 });
        }
        count = from; tint = null; amount = 0;
        if (heavy) fx.slam(s); else fx.fallen(s);
        if (s.type === 'BOMBER' && s.away < BOMB.trigger + 12) fx.blast({ x: s.x, y: s.y, color: '#ff8a30', size: 50 }); // it was not shot, it went off
    }

    function enemy(rs, key, type, x, y, radius, alpha, frozen, cooldown, hit, poison) {
        const from = count, who = nearestPlayer(rs, x, y), away = hypot(who.x - x, who.y - y);
        const beyond = clamp((max(-x, -y, x - edge.width, y - edge.height) + 12) / 70); // still climbing up the cliff
        const s = follow(key, x, y, radius * (1 - 0.45 * beyond), atan2(who.y - y, who.x - x), frozen > 0);
        s.type = type; s.away = away;
        if (!frozen) {
            const reach = type === 'BOMBER' ? 190 : s.radius + 46;
            s.close = mix(s.close, type === 'BOMBER' ? clamp((reach - away) / 130) : away < reach ? 1 : 0, near(0.15, dt));
            s.fuse += (0.10 + s.close * 0.55) * dt;
            if (type === 'BOMBER') fx.warn(x, y, BOMB.reach, clamp((170 - away) / (170 - BOMB.trigger)));
        }
        if (type === 'SHOOTER') {
            const ready = windingUp(cooldown) && away <= 260 && !frozen;
            if (s.wind > 0.5 && !ready) s.shot = 1;
            s.wind = ready ? mix(s.wind, 1 - cooldown / WINDUP_STEPS, near(0.6, dt)) : max(0, s.wind - 0.2 * dt);
        }
        mood(s, clamp(hit / 6), frozen, poison);
        if (beyond > 0 && !s.base) { s.base = tint = SHADE; s.baseAmount = amount = beyond * 0.7; }
        opacity = alpha;
        return finish(s, POSES[type], from);
    }

    function boss(rs, b) {
        const from = count, who = nearestPlayer(rs, b.x, b.y);
        const s = follow(b, b.x, b.y, b.radius, atan2(who.y - b.y, who.x - b.x), b.frozenTimer > 0);
        s.type = b.type;
        s.rage = b.phase >= 2 ? 1 : 0;
        s.slam = b.telegraphTimer > 0 && b.telegraphData ? clamp(1 - b.telegraphTimer / 60, 0.001, 1) : 0;
        if (s.wasSlam > 0.8 && !s.slam) { s.squash = 1; fx.slam(s); }
        s.wasSlam = s.slam;
        const left = b.attackCooldown, ready = windingUp(left) && !s.slam && !(b.frozenTimer > 0);
        s.wind = ready ? mix(s.wind, 1 - left / WINDUP_STEPS, near(0.6, dt)) : max(0, s.wind - 0.2 * dt);
        if (s.shot < 0.3 && fires(rs, b)) { s.shot = 1; fx.muzzles(s, b.radius); }
        mood(s, clamp((b._hitFlash || b.hitFlashTimer || 0) / 6) * 0.6, b.frozenTimer, b.poisonStacks || 0);
        if (b.immune) fx.shield(s);
        return finish(s, POSES[b.type], from);
    }

    return {
        get placed() { return placed; },
        get count() { return count; },

        /** Start a frame. A new layout is a new world: nobody in it moved here. */
        begin(arena) {
            const t = viewNow();
            dt = clamp((t - now) / STEP, 0, 6);
            if (t < now || t - now > 1000 || layout !== layoutOf(arena)) { known.clear(); remains = []; }
            layout = layoutOf(arena); edge = arena;
            now = t; frame++; count = 0;
        },

        /** Things that lie on the ground: { part, x, y, angle, scale }. */
        things(list) {
            const from = count;
            for (const t of list) {
                if (!fx.seen(t.x, t.y, 60)) continue;
                place(t.part, t.x, t.y, t.angle, t.scale, t.scale, 7 * t.scale);
                if (t.smokes) fx.smoke(null, t.x, t.y, 0.05);
            }
            return placed.slice(from, count);
        },

        /** Has this entity a body made of parts? */
        has: e => !!POSES[e.isBoss ? e.type : e.subType] && !(e.isBoss && e.type !== 'TANK'),

        hasType: type => type !== 'TANK' && !!POSES[type],

        /** An enemy of the entity table. */
        enemy: (rs, i) => enemy(rs, rs.enemyId[i], getEnemySubType(rs, i), rs.enemyX[i], rs.enemyY[i], rs.enemyRadius[i],
            rs.enemyAlpha[i], rs.enemyFrozenTimer[i], rs.enemyShootCooldown[i], rs.enemyHitFlashTimer[i], rs.enemyPoisonStacks[i]),

        /** One of `bossInstances`: a boss, or online any enemy at all, as the snapshot told. */
        body: (rs, b) => (b.isBoss ? boss(rs, b)
            : enemy(rs, b, b.subType, b.x, b.y, b.radius, b.alpha, b.frozenTimer, b.shootCooldown, b._hitFlash || 0, b.poisonStacks || 0)),
        /** True for heroes that have parts. */
        hasHero: p => p.type === 'fire',

        hero(rs, p) {
            const from = count, s = follow(p, p.x, p.y, p.radius || 20, p.aimAngle, false);
            s.type = 'hero';
            if (p._fireAnimTimer > 0) s.shot = max(s.shot, p._fireAnimTimer / 8);
            const blow = (rs.meleeAttacks || []).find(m => (m.owner || rs.player) === p);
            s.swing = blow ? 1 - blow.life / blow.maxLife : -1;
            cape(s);
            tint = s.base = p.isGolden ? [255, 210, 60] : null;
            amount = s.baseAmount = p.isGolden ? 0.55 : 0;
            return finish(s, (state, put, effects) => poseFire(state, p, put, effects), from);
        },

        /** Pieces of the fallen; under the living. */
        remains(rs) {
            const from = count;
            let ids = null;
            for (const [key, s] of known) {
                if (s.last >= frame - 1) continue; // this frame's are asked after this
                known.delete(key);
                if (s.last < frame - 2) continue;
                ids ||= new Set(rs.enemyId.subarray(0, rs.enemyCount));
                if (!ids.has(key) && !rs.bossInstances.includes(key)) fall(s); // the others are only not shown
            }
            remains = remains.filter(r => (r.age += dt) < FALLEN);
            for (const r of remains) {
                r.x += r.vx * dt; r.y += r.vy * dt; r.angle += r.spin * dt;
                r.vx *= 0.92 ** dt; r.vy *= 0.92 ** dt; r.spin *= 0.95 ** dt;
                r.lift = max(0, r.lift + r.up * dt); r.up -= 0.22 * dt;
                if (r.lift === 0) r.up = 0;
                const left = clamp((FALLEN - r.age) / 14), p = placed[count++] ||= {};
                Object.assign(p, r);
                p.height = r.height * 0.5 + r.lift; p.sx = r.sx * mix(0.6, 1, left); p.sy = r.sy * mix(0.6, 1, left); p.opacity = left;
            }
            return range(from);
        },

        /** Sculpt every part now, while nobody waits for it. */
        warmUp() {
            for (const set of [IMP, EYE, GOLEM, KEG, SIEGE, FIRE_HERO]) for (const part of Object.values(set)) forge.cell(part);
        },
    };
}
