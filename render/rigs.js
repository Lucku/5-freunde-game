// rigs.js — puts characters together from their parts (render/parts/) and moves
// them. Everything here is looked at, never played with: the simulation knows
// nothing of it, and it reads only what online snapshots carry too, so that a
// partner's screen shows the same.
//
// The poses themselves: render/poses/.

import { viewNow } from '../core/viewClock.js';
import { BOMB, WINDUP_STEPS, acquireEnemySlot, attackIn, windingUp } from '../core/systems/enemySystem.js';
import { STATUS, poisonShown, statusBits } from '../core/systems/statusEffects.js';
import { PROJ_FLAG } from '../core/systems/projectileSystem.js';
import { FIRE_HERO } from './parts/fire.js';
import * as enemyParts from './parts/enemies.js';
import { rgba } from './color.js';
import { layoutOf } from './ground.js';
import { DEBRIS, ENEMY_POSES } from './poses/enemies.js';
import { BASE_BOSSES } from './poses/bosses.js';
import { DLC_BOSSES } from './poses/dlcBosses.js';
import { hasPose, poseHero } from './poses/heroes.js';
import { crestOf, sufferOver, sufferUnder } from './poses/extras.js';
import { PI, atan2, clamp, cos, hypot, max, min, mix, near, sin, turned } from './poses/math.js';

const STEP = 1000 / 60;        // rates below are per simulation step
const MAX_REMAINS = 160;       // pieces of the fallen
const FALLEN = 46;             // steps until they are gone

const WHITE = [255, 255, 255], GOLDEN = [255, 210, 60], FROST = [150, 205, 255], TOXIC = [57, 211, 83], ROSY = [255, 110, 170], SCORCHED = [255, 120, 40], SHADE = [18, 8, 8];
const RIM = 1.1;               // world units of bright edge around a hero
const COMES = 34;              // steps a boss takes to arrive
const BOSSES = { ...BASE_BOSSES, ...DLC_BOSSES };
const RANGE = { SHOOTER: 260, STORM_ELEMENTAL: 400 }; // further away these do not attack

export function createRigs(forge, fx) {
    const known = new Map();             // entity → how it moves
    const placed = []; let count = 0;          // this frame's parts, in drawing order
    let remains = [];
    let now = viewNow(), dt = 0, frame = 0, layout = null, edge = null, tint = null, amount = 0, opacity = 1;

    function place(part, x, y, angle, sx, sy, height, cell = forge.cell(part)) {
        const p = placed[count++] ||= {};
        p.cell = cell;
        p.x = x; p.y = y; p.angle = angle; p.sx = sx; p.sy = sy; p.height = height;
        p.opacity = opacity; p.tint = tint; p.amount = amount; p.rim = false;
        return p;
    }

    function create(x, y) {
        const s = {
            x, y, face: 0, way: 0, walk: Math.random() * 6, run: 0, time: 0, seed: Math.random() * 6, radius: 20,
            close: 0, wind: 0, shot: 0, fuse: 0, hurt: 0, slam: 0, rage: 0, swing: -1, turn: 0, dt: 0, vx: 0, vy: 0, squash: 0,
            pace: 0, lean: 0, spin: 0, alpha: 1, grow: 1, phase: 1, hem: 0.235, of: null, who: null, all: null, links: null, echoes: null, near: 0, // of bosses
            sway: 0, dash: 0, cast: 0, joy: 0, down: 0, hp: null, special: 1e9, mark: 0, trail: [], // of heroes
            cape: null, last: frame, fresh: true, type: '', pose: null, away: 1e9, wasSlam: 0,
            tint(color, much = 0) { tint = color || s.base; amount = color ? max(much, 0) : s.baseAmount; },
            base: null, baseAmount: 0,
            /** Shown like this, however see-through the rules have made it. */
            solid(much = 1) { opacity = much; },
            /** A share of how visible it is as a whole. */
            veil(much = 1) { opacity = s.alpha * much; },
            put(part, px, py, angle = 0, sx = 1, sy = 1, height = 20) {
                const k = s.radius * s.grow / part.radius, c = cos(s.face), n = sin(s.face), flat = 1 - s.squash * 0.16, wide = 1 + s.squash * 0.12;
                px *= s.radius * s.grow * flat; py *= s.radius * s.grow * wide;
                place(part, s.x + px * c - py * n, s.y + px * n + py * c, s.face + angle, sx * k * flat, sy * k * wide, height * k);
            },
            /** Slice `i` of `n` of a long part, between two points of the world. */
            ribbon(part, i, n, a, b, wide, height) {
                const cell = forge.slices(part, n)[i], k = s.radius / part.radius, long = hypot(a.x - b.x, a.y - b.y) / (cell.wide * 2);
                place(part, (a.x + b.x) / 2, (a.y + b.y) / 2, atan2(a.y - b.y, a.x - b.x), long * 1.1, wide * k, height * k, cell);
            },
            /** A limb between two points; `length`: of the part as sculpted. */
            link(part, x0, y0, x1, y1, length, height) { s.put(part, (x0 + x1) / 2, (y0 + y1) / 2, atan2(y1 - y0, x1 - x0), max(0.35, hypot(x1 - x0, y1 - y0) / length), 1, height); },
            /** World → own space, without its turn. */
            within(wx, wy) { const c = cos(s.face), n = sin(s.face), dx = (wx - s.x) / s.radius, dy = (wy - s.y) / s.radius; return [dx * c + dy * n, dy * c - dx * n]; },
            /** `n` places behind it, `gap` apart, as a snake follows its head: own space, with the direction of each. */
            tail(n, gap) {
                const far = gap * s.radius * s.grow;
                s.links ||= Array.from({ length: n + 1 }, (_, i) => ({ x: s.x - cos(s.face) * far * i, y: s.y - sin(s.face) * far * i }));
                s.links[0].x = s.x; s.links[0].y = s.y;
                return s.links.slice(1).map((b, i) => {
                    const a = s.links[i], d = hypot(b.x - a.x, b.y - a.y) || 1;
                    b.x = a.x + (b.x - a.x) / d * far; b.y = a.y + (b.y - a.y) / d * far;
                    const [x, y] = s.within(b.x, b.y);
                    return { x, y, angle: atan2(a.y - b.y, a.x - b.x) - s.face };
                });
            },
            /** The cloth down its back, once `cape` has moved it. */
            cloth(part, wide, height) { for (let i = s.cape.length - 1; i > 0; i--) s.ribbon(part, i - 1, s.cape.length - 1, s.cape[i - 1], s.cape[i], wide + 0.03 * i, height + (s.cape.length - i) * 1.5); },
            /** Its body once more, somewhere else in the world and see-through: echoes, decoys. `i`: which one. */
            echo(i, x, y, size, much, color, shade = 0.6) {
                const e = (s.echoes ||= [])[i] ||= create(x, y);
                if (s.of._ghost && hypot(x - e.x, y - e.y) < 160) { x = mix(e.x, x, near(0.35, dt)); y = mix(e.y, y, near(0.35, dt)); } // a snapshot comes only every few frames
                move(e, x, y, s.radius * size, atan2(s.who.y - y, s.who.x - x), false);
                Object.assign(e, { type: s.type, of: s.of, who: s.who, all: s.all, phase: s.phase, rage: s.rage, hem: s.hem, base: color, baseAmount: shade, alpha: much });
                const before = [tint, amount, opacity];
                tint = color; amount = shade; opacity = much;
                if (s.cape) cape(e);
                s.pose(e, e.put, fx.silent, s.of);
                [tint, amount, opacity] = before;
            },
            /** Own space → world. */
            at(px, py) { const c = cos(s.face) * s.radius, n = sin(s.face) * s.radius; return [s.x + px * c - py * n, s.y + px * n + py * c]; },
        };
        return s;
    }

    /** Follow an entity: how far it went, where it looks. */
    function follow(key, ...how) {
        let s = known.get(key);
        if (!s) known.set(key, s = create(how[0], how[1]));
        return move(s, ...how);
    }

    function move(s, x, y, radius, look, still) {
        const dx = x - s.x, dy = y - s.y, moved = hypot(dx, dy), jump = moved > 160 || s.fresh;
        s.radius = radius;
        if (jump) { s.face = look; s.way = look; s.cape = null; s.links = null; s.trail.length = 0; s.fresh = false; s.vx = s.vy = s.pace = 0; } else if (dt > 0) {
            s.vx = dx / dt; s.vy = dy / dt;
            const speed = moved / dt;
            s.run = mix(s.run, clamp(speed / 1.2), near(0.2, dt));
            s.pace = mix(s.pace, speed, near(0.25, dt));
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
        const back = s.radius * s.hem, bx = s.x + cos(s.face) * s.radius * 0.10, by = s.y + sin(s.face) * s.radius * 0.10;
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

    // A thin bright edge, so that a hero stands out from the ground of their own
    // colour too: the same parts once more behind them, a little larger and pale.
    function rim(from, color) {
        const n = count - from;
        for (let i = from; i < from + n; i++) {
            const p = placed[i], out = 1 + RIM / (p.cell.half * hypot(p.sx, p.sy) * 0.6);
            Object.assign(placed[i + n] ||= {}, p);
            if (p.cell.wide === p.cell.half) p.sx *= out; // slices of a cape lie end to end
            p.sy *= out; p.tint = color; p.amount = 1; p.opacity *= p.opacity; p.rim = true;
        }
        count += n;
    }

    // Colour over the whole body: hits, frost, fire, poison.
    function mood(s, hit, frozen, poison, bits) {
        if (hit > s.hurt + 0.3) s.squash = 1;
        s.hurt = hit;
        const [color, much] = hit > 0 ? [WHITE, hit * 0.75]
            : bits & STATUS.charmed ? [ROSY, 0.40]
            : frozen ? [FROST, 0.55]
            : bits & STATUS.burning ? [SCORCHED, 0.22 + 0.08 * sin(s.time * 0.4)]
            : poison > 0 ? [TOXIC, 0.12 + min(1, poison / 100) * 0.26] : [null, 0];
        s.base = tint = color; s.baseAmount = amount = much;
    }

    /** How many shots of enemies are right at its body: told by the shots themselves, so online looks the same. */
    function shotsAt(rs, b) {
        let n = 0;
        for (let i = 0; i < rs.projectileCount; i++) if (rs.projectileFlags[i] & PROJ_FLAG.IS_ENEMY && hypot(rs.projectileX[i] - b.x, rs.projectileY[i] - b.y) < b.radius * 0.7) n++;
        return n;
    }

    // Whoever was there a moment ago and is not any more falls apart.
    function fall(s) {
        if (!s.pose) return; // a hero
        const from = count, before = dt, heavy = s.radius > 45;
        dt = 0; s.dt = 0;
        s.alpha = 1;
        s.grow = 1;
        s.pose(s, s.put, fx.silent, s.of);
        dt = before;
        for (let i = from; i < count && remains.length < MAX_REMAINS; i++) {
            const p = placed[i], a = atan2(p.y - s.y, p.x - s.x) + (Math.random() - 0.5) * 1.2, push = (0.6 + Math.random() * 2.2) * (heavy ? 2.2 : 1);
            remains.push({ ...p, vx: cos(a) * push + s.vx * 0.5, vy: sin(a) * push + s.vy * 0.5, spin: (Math.random() - 0.5) * 0.3, lift: 0, up: 1.5 + Math.random() * 2, age: heavy ? -90 : 0, tint: null, amount: 0 });
        }
        count = from; tint = null; amount = 0; opacity = 1;
        if (heavy) { fx.slam(s); fx.fallen(s, BOSSES[s.type]?.debris); } else fx.fallen(s, DEBRIS[s.type]);
        if (s.type === 'BOMBER' && s.away < BOMB.trigger + 12) fx.blast({ x: s.x, y: s.y, color: '#ff8a30', size: 50 }); // it was not shot, it went off
    }

    // `e` is a slot of the entity table, or online the ghost that the snapshot
    // told of. Both are read the same way, so both look the same.
    function enemy(rs, key, e) {
        const { subType: type, x, y, alpha } = e, from = count, who = nearestPlayer(rs, x, y), away = hypot(who.x - x, who.y - y), frozen = e.frozenTimer > 0;
        const beyond = clamp((max(-x, -y, x - edge.width, y - edge.height) + 12) / 70); // still climbing up the cliff
        const s = follow(key, x, y, e.radius * (1 - 0.45 * beyond), atan2(who.y - y, who.x - x), frozen);
        const bits = statusBits(e), poison = poisonShown(e), left = attackIn(e), crest = crestOf(e);
        s.type = type; s.pose = ENEMY_POSES[type]; s.away = away; s.alpha = alpha; 
        s.spin = e._ghost ? s.spin + turned(s.spin, e.shieldAngle || 0) * near(0.4, dt) : e.shieldAngle || 0; // a snapshot comes only every few frames
        if (!frozen) {
            const reach = type === 'BOMBER' ? 190 : s.radius + 46;
            s.close = mix(s.close, type === 'BOMBER' ? clamp((reach - away) / 130) : away < reach ? 1 : 0, near(0.15, dt));
            s.fuse += (0.10 + s.close * 0.55) * dt;
            if (type === 'BOMBER') fx.warn(x, y, BOMB.reach, clamp((170 - away) / (170 - BOMB.trigger)));
        }
        const ready = windingUp(left) && !frozen && away <= (RANGE[type] || Infinity);
        if (s.wind > 0.5 && !ready) s.shot = 1;
        s.wind = ready ? mix(s.wind, 1 - left / WINDUP_STEPS, near(0.6, dt)) : max(0, s.wind - 0.2 * dt);
        mood(s, clamp((e._ghost ? e._hitFlash || 0 : e.hitFlashTimer) / 6), frozen, poison, bits);
        if (beyond > 0 && !s.base) { s.base = tint = SHADE; s.baseAmount = amount = beyond * 0.7; }
        opacity = alpha;
        crest?.under(s, s.put, fx);
        sufferUnder(s, bits, s.put);
        s.pose(s, s.put, fx);
        s.tint(null);
        crest?.over(s, s.put, fx);
        tint = null; amount = 0;
        sufferOver(s, bits, frozen, poison, s.put, fx);
        opacity = 1;
        return range(from);
    }

    function boss(rs, b) {
        const from = count, who = nearestPlayer(rs, b.x, b.y), frozen = b.frozenTimer > 0, kind = BOSSES[b.type];
        // `size`: thin ones are drawn larger, so that they fill the circle that hits.
        const s = follow(b, b.x, b.y, b.radius * (kind.size || 1), atan2(who.y - b.y, who.x - b.x), frozen);
        s.type = b.type; s.pose = kind.body; s.of = b; s.who = who;
        s.all = rs.player2 && !rs.player2.isDead ? [rs.player, rs.player2] : [rs.player];
        s.phase = b.phase || 1; s.rage = b.phase >= 2 ? 1 : 0;
        s.close = mix(s.close, hypot(who.x - b.x, who.y - b.y) < b.radius + 70 ? 1 : 0, near(0.15, dt));

        // It comes down from above, or opens up out of nothing.
        const come = clamp(s.time / COMES), left = 1 - come;
        s.grow = kind.floats ? 1 - 0.85 * left ** 3 : 1 + 0.9 * left * left;
        if (s.come < 1 && come === 1) { s.squash = 1; if (kind.floats) fx.landed(s); else fx.slam(s); }
        s.come = come;

        s.slam = b.telegraphTimer > 0 && b.telegraphData ? clamp(1 - b.telegraphTimer / 60, 0.001, 1) : 0;
        if (s.wasSlam > 0.8 && !s.slam) { s.squash = 1; fx.slam(s); }
        s.wasSlam = s.slam;
        const wait = b.attackCooldown, ready = windingUp(wait) && !s.slam && !frozen;
        s.wind = ready ? mix(s.wind, 1 - wait / WINDUP_STEPS, near(0.6, dt)) : max(0, s.wind - 0.2 * dt);
        const shots = shotsAt(rs, b);
        if (shots > s.near) { if (s.shot < 0.3 && shots > 6 && b.type === 'TANK') fx.muzzles(s, b.radius); s.shot = 1; }
        s.near = shots;

        const bits = statusBits(b), poison = poisonShown(b);
        mood(s, clamp((b._hitFlash || b.hitFlashTimer || 0) / 6) * 0.6, frozen, poison, bits);
        s.alpha = opacity = (b.alpha ?? 1) * min(1, come * 1.6);
        if (kind.cape) { s.hem = kind.cape; cape(s); }
        if (b.immune) fx.shield(s);
        kind.around?.(s, s.put, fx, b);
        sufferUnder(s, bits, s.put);
        s.pose(s, s.put, fx, b);
        tint = null; amount = 0;
        sufferOver(s, bits, false, poison, s.put, fx);
        opacity = 1;
        return range(from);
    }

    return {
        get placed() { return placed; },
        get count() { return count; },

        /** Start a frame. A new layout is a new world: nobody in it moved here. */
        begin(arena) {
            const t = viewNow();
            dt = clamp((t - now) / STEP, 0, 6);
            const fresh = layout !== layoutOf(arena);
            if (t < now || t - now > 1000 || fresh) { known.clear(); remains = []; }
            if (forge.tidy(fresh)) remains = [];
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
        has: e => !!(e.isBoss ? BOSSES[e.type] : ENEMY_POSES[e.subType]),
        hasType: type => !!ENEMY_POSES[type],

        /** An enemy of the entity table. */
        enemy: (rs, i) => enemy(rs, rs.enemyId[i], acquireEnemySlot(rs, i)),

        /** One of `bossInstances`: a boss, or online any enemy at all. */
        body: (rs, b) => (b.isBoss ? boss(rs, b) : enemy(rs, b, b)),
        /** True for heroes that have parts. */
        hasHero: hasPose,

        hero(rs, p) {
            const from = count, s = follow(p, p.x, p.y, p.radius || 20, p.aimAngle, false), down = p.isDead || p.hp <= 0 || rs.isPlayerDying && p === rs.player;
            if (p._fireAnimTimer > 0) s.shot = max(s.shot, p._fireAnimTimer / 8);
            const blow = (rs.meleeAttacks || []).find(m => (m.owner || rs.player) === p);
            s.swing = blow ? 1 - blow.life / blow.maxLife : -1;
            // What it does is read from what it is like now, not told by the simulation.
            const go = (much, to, rate) => mix(much, to, near(rate, dt)), left = p.specialCooldown || 0;
            s.dash = down ? 0 : go(s.dash, clamp((s.pace - 9) / 4), 0.4);
            s.cast = left > s.special + 20 ? 1 : max(0, s.cast - 0.05 * dt);
            s.joy = go(s.joy, rs.bossDeathTimer > 0 && !down ? 1 : 0, 0.08);
            s.down = down ? min(1, s.down + 0.05 * dt) : max(0, s.down - 0.07 * dt);
            if (p.hp < s.hp - 0.5) { s.hurt = min(1, 0.45 + (s.hp - p.hp) / (p.maxHp || 60) * 3); s.squash = 1; } else s.hurt = max(0, s.hurt - 0.12 * dt);
            s.special = left; s.hp = p.hp;
            if (s.time > s.mark + 3 && s.pace > 1) { s.mark = s.time; s.trail.unshift({ x: s.x, y: s.y, face: s.face }); if (s.trail.length > 4) s.trail.pop(); } else if (s.pace <= 1) s.trail.length = 0;
            cape(s);
            [s.base, s.baseAmount] = s.hurt > 0 ? [WHITE, s.hurt * 0.7] : p.isGolden ? [GOLDEN, 0.46] : [null, 0];
            tint = s.base; amount = s.baseAmount;
            finish(s, (state, put, effects) => poseHero(state, p, put, effects), from);
            rim(from, rgba(p.isGolden ? '#fff0b0' : p.stats?.color || '#ffffff').map(v => mix(v, 255, 0.6)));
            return range(from);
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
                Object.assign(p, r); p.rim = false;
                p.height = r.height * 0.5 + r.lift; p.sx = r.sx * mix(0.6, 1, left); p.sy = r.sy * mix(0.6, 1, left); p.opacity = left;
            }
            return range(from);
        },

        /** Sculpt what nearly every run needs, while nobody waits for it. The rest follows at its first use. */
        warmUp() {
            for (const set of [...Object.values(enemyParts), FIRE_HERO]) for (const part of Object.values(set)) forge.cell(part);
        },
    };
}
