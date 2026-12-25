// Everybody in the game has a body made of parts, and online the partner's screen
// shows the same one: real fights on the real server, drawn twice, once from the
// boss itself and once from a ghost that knows only what the snapshots said.
import '../RunState.js'; // first, as in game.js: the entity systems import it in a circle
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { openArena } from './support/simArena.js';
import { createEffects } from '../render/effects.js';
import { createRigs } from '../render/rigs.js';
import { hasPose, poseHero, HEROES } from '../render/poses/heroes.js';
import { advanceViewClock, setViewClock } from '../core/viewClock.js';
import { clearCompanions, drawCompanions, initCompanions, spawnCompanion } from '../core/systems/companionSystem.js';
import { BASE_HERO_STATS } from '../Constants.js';

// The packs hang their bosses into this table while the simulation loads, and the
// loader puts back what was there before: this one, so here they fight by their rules.
vi.hoisted(() => { globalThis._DLC_BOSS_REGISTRY = {}; });
const require = createRequire(import.meta.url);
require('../dlc/waker_of_winds/WindBosses.js');
require('../dlc/echos_of_eternity/TimeBosses.js');
const { unpackBoss } = require('../core/systems/bossView.js');
const sources = execSync("git ls-files '*.js'", { encoding: 'utf8' }).trim().split('\n').filter(f => !/^(tests|scripts|render|dist)\//.test(f)).map(f => readFileSync(f, 'utf8')).join('\n');
const DRAFTS = ['light', 'thorn', 'dream'];

const BOSSES = [...new Set([
    'TANK', 'SPEEDSTER', 'SUMMONER', 'NOVA', 'RHINO', 'HYDRA', 'MAKUTA', 'GREEN_GOBLIN', 'ZEUS', 'BASIC', 'SHADOW_CLONE',
    'CLOUD_GOLEM', 'STORM_CROW', 'TORNADO_MACHINA', 'AIR_CLONE', 'TEMPEST',
    ...[...sources.matchAll(/_DLC_BOSS_REGISTRY\['(\w+)'\]\s*=/g)].map(m => m[1]),
    ...[...sources.matchAll(/bossId: ['"](\w+)['"]/g)].map(m => m[1]),
    ...[...sources.matchAll(/new Boss\('(\w+)'\)/g)].map(m => m[1]),
])].filter(t => t !== '_PLAIN');

// What of the drawing tells of a danger, or where somebody is.
const MARKS = ['warn', 'warnBox', 'lane', 'aimAt', 'shock', 'strike', 'laser', 'tile', 'aura', 'shield', 'burning', 'poisoned', 'brackets'];

/** A pair of eyes: rigs that remember which parts they placed and which marks they set. */
function screen() {
    const fx = createEffects({ particles: { add() {} }, lights: { add() {} }, wave() {}, decal() {}, flare() {} }), marks = [];
    for (const name of MARKS) { const was = fx[name]; fx[name] = (...how) => { marks.push([name, ...how.filter(v => typeof v === 'number')]); was(...how); }; }
    const forge = { cell: part => ({ half: 20, wide: 20, unit: 20, name: part.name }), slices: (part, n) => Array(n).fill({ half: 20, wide: 20, unit: 20, name: part.name }), tidy: () => false };
    const rigs = createRigs(forge, fx), arena = { width: 3000, height: 3000 };
    return {
        rigs,
        see(rs, b, slot = -1) {
            marks.length = 0;
            fx.begin({ left: 0, top: 0, right: 3000, bottom: 3000 });
            rigs.begin(arena);
            const { from, to } = slot < 0 ? rigs.body(rs, b) : rigs.enemy(rs, slot);
            return { parts: rigs.placed.slice(from, to).map(p => p.cell.name), at: rigs.placed.slice(from, to).map(p => [p.x, p.y]), marks: marks.map(m => [...m]) };
        },
    };
}

// The colours of effects are read off a canvas; the server's page has none.
const page = globalThis.document;
beforeAll(() => { globalThis.document = { ...page, createElement: () => ({ getContext: () => ({ clearRect() {}, fillRect() {}, getImageData: () => ({ data: Uint8ClampedArray.from([200, 100, 50, 255]) }) }) }) }; });
afterAll(() => { globalThis.document = page; });

let a;
afterEach(() => { a?.close(); a = null; vi.restoreAllMocks(); });

describe('every boss', () => {
    beforeAll(() => expect(BOSSES.length).toBeGreaterThanOrEqual(29));

    it.each(BOSSES)('%s: a body of parts, and the partner sees the same body, marks and echoes', type => {
        a = openArena({ heroes: ['fire', 'water'] });
        setViewClock(1e6);
        const { gs, rs } = a, own = screen(), partner = screen();
        const b = a.within(() => { const it = new globalThis.Boss(type); Object.assign(it, { x: 1500, y: 1250 }); globalThis.enemies.push(it); return it; });
        const ghost = { isBoss: true, _ghost: true, type, state: b.state, pendingBombs: b.pendingBombs && [], mkState: b.mkState && 'IDLE' };
        expect(own.rigs.has(b), `${type} has no pose in render/poses`).toBe(true);
        const kinds = new Set(), bodies = new Set();
        let seen = 0;
        const look = entry => {
            Object.assign(ghost, { x: b.x, y: b.y, alpha: entry.alpha ?? 1, hp: b.hp, maxHp: b.maxHp, radius: b.radius, _fx: entry.fx || 0 });
            unpackBoss(ghost, JSON.parse(JSON.stringify(entry)));
            advanceViewClock(1000 / 60);
            const mine = own.see(rs, b), theirs = partner.see(rs, ghost);
            seen++;
            expect(theirs.parts, `${type} at look ${seen}`).toEqual(mine.parts);
            expect(theirs.marks.map(m => m[0]), `${type} at look ${seen}`).toEqual(mine.marks.map(m => m[0]));
            mine.parts.forEach((_, i) => expect(mine.at[i].every(Number.isFinite), `${type}: ${mine.parts[i]}`).toBe(true));
            theirs.marks.forEach((m, i) => { if (['warn', 'warnBox', 'shock', 'strike', 'tile'].includes(m[0])) for (const k of [1, 2]) expect(Math.abs(m[k] - mine.marks[i][k]), `${type}: ${m[0]}`).toBeLessThan(2); });
            mine.marks.forEach(m => kinds.add(m[0])); bodies.add(mine.parts.join());
        };
        gs._emitSnapshot = (ws, msg) => { if (ws === 'G') { const entry = msg.enemies.find(e => e._id === b._id); if (entry && b.hp > 0) look(entry); } };
        a.each = () => { a.host.hp = a.host.maxHp; a.host.isDead = false; };
        for (const share of [1, 0.55, 0.25]) { b.hp = b.maxHp * share; b.immune = false; a.step(420); }
        expect(seen).toBeGreaterThan(200);
        // What hurts has to be told.
        const tells = { CLOUD_GOLEM: 'strike', TEMPORAL_RIFT: 'shock', CHROME_LEVIATHAN: 'laser', TEMPORAL_WARDEN: 'tile', BOSS_THUNDER: 'strike', GREEN_GOBLIN: 'warn' }[type];
        if (tells) expect([...kinds], type).toContain(tells);
    }, 30000);
});

describe('every enemy', () => {
    // What can be on an enemy, and what it puts on the body.
    const STATES = {
        nothing: [() => {}], burning: [(e, fx) => fx.burn(e, 400), 'burning'], poisoned: [e => { e.poisonStacks = 60; }, 'poisoned'],
        frozen: [(e, fx) => fx.freeze(e, 400), 'ice'], slowed: [(e, fx) => fx.slow(e, 0.5, 400), 'frost'], stunned: [(e, fx) => fx.stun(e, 400), 'star'],
        charmed: [e => { e._loveCharmed = 400; }, 'heart'], revealed: [(e, fx) => fx.reveal(e, 400), 'brackets'], weakened: [(e, fx) => fx.weaken(e, 0.2, 400), 'brackets'],
    };
    const ELITES = { AURA_SPEED: 'pennant', AURA_HEAL: 'cross', EXPLODER: 'shards', TANK: 'plates' };

    /** The ghost game.js makes of an entry, as far as the body goes. */
    const ghostOf = entry => ({ _ghost: true, isBoss: false, subType: entry.subType, radius: entry.radius, isElite: !!entry.el, eliteType: entry.el ? { id: entry.el } : null });
    const fight = (set, look, steps = 40) => {
        a = openArena({ heroes: ['fire', 'water'] });
        setViewClock(1e6);
        const own = screen(), partner = screen(), e = a.dummy(400, 0);
        set(e);
        let ghost, n = 0;
        a.gs._snapStates.clear();
        a.gs._emitSnapshot = (ws, msg) => {
            const entry = ws === 'G' && msg.enemies.find(it => it._id === e._id);
            if (!entry) return;
            ghost ||= ghostOf(entry);
            Object.assign(ghost, { x: e.x, y: e.y, alpha: entry.alpha ?? 1, frozenTimer: entry.frozenTimer || 0, _fx: entry.fx || 0, shootCooldown: entry.wu ?? 120, shieldAngle: entry.sa ?? ghost.shieldAngle });
            advanceViewClock(1000 / 60);
            const slot = a.rs.enemyId.subarray(0, a.rs.enemyCount).indexOf(e._id);
            look(own.see(a.rs, null, slot), partner.see(a.rs, ghost), entry, n++);
        };
        a.step(steps);
        expect(n).toBeGreaterThan(5);
    };

    it.each(Object.keys(STATES))('%s: seen on the body, also by the partner', name => {
        const [set, sign] = STATES[name];
        fight(e => set(e, a.fx), (mine, theirs) => {
            expect(theirs.parts).toEqual(mine.parts);
            expect(theirs.marks.map(m => m[0])).toEqual(mine.marks.map(m => m[0]));
            const shown = [...mine.parts, ...mine.marks.map(m => m[0])];
            if (sign) expect(shown.some(s => s.includes(sign)), `${sign} in ${shown}`).toBe(true);
            else expect(mine.marks).toEqual([]);
        });
    });

    it.each(Object.keys(ELITES))('elite %s: its own shape, also for the partner', id => {
        fight(e => { e.isElite = true; e.eliteType = { id, color: '#f1c40f' }; }, (mine, theirs) => {
            expect(theirs.parts).toEqual(mine.parts);
            expect(mine.parts.some(p => p.includes(ELITES[id])), `${ELITES[id]} in ${mine.parts}`).toBe(true);
        });
    });

    it.each([['SHOOTER', 'shootCooldown'], ['SNIPER', 'shootCooldown'], ['SUMMONER', 'summonCooldown'], ['STORM_ELEMENTAL', 'shootCooldown'], ['ENTROPY_MAGE', 'shootCooldown']])('%s: the partner sees the attack coming, and only its end travels', (type, counter) => {
        const told = [];
        fight(e => { e.subType = type; a.each = () => { e[counter] = 60 - told.length; }; }, (mine, theirs, entry) => { told.push(entry.wu); expect(theirs.parts).toEqual(mine.parts); }, 90);
        expect(told[0]).toBeUndefined();
        expect(told.some(t => t > 0 && t <= 30)).toBe(true);
    });
});

describe('every hero', () => {
    const TYPES = [...new Set([...Object.keys(BASE_HERO_STATS), ...[...sources.matchAll(/BASE_HERO_STATS\['(\w+)'\]\s*=/g)].map(m => m[1]), 'makuta', 'green_goblin'])];

    it('has a suit; those without a picture in the game are drafts and wait for a yes', () => {
        expect(TYPES.length).toBeGreaterThanOrEqual(25);
        for (const type of TYPES) expect(hasPose({ type }), type).toBe(!DRAFTS.includes(type));
        for (const type of DRAFTS) expect(hasPose({ type, draft: true })).toBe(true);
    });

    it('can do everything: stand, run, shoot, strike, cast, dash, be hurt, fall, get up, win, be golden, in its last form', () => {
        for (const type of Object.keys(HEROES)) {
            setViewClock(1e6);
            const { rigs } = screen(), rs = { player: null, enemyId: [], enemyCount: 0, bossInstances: [], meleeAttacks: [], bossDeathTimer: 0 };
            const p = rs.player = { type, draft: true, x: 500, y: 500, radius: 20, aimAngle: 0, hp: 60, maxHp: 60 };
            const look = (n = 1) => { let r, all; for (let i = 0; i < n; i++) { advanceViewClock(1000 / 60); rigs.begin({ width: 3000, height: 3000 }); const { from, to } = rigs.hero(rs, p); all = rigs.placed.slice(from, to); r = all.filter(q => !q.rim).map(q => ({ ...q, name: q.cell.name })); } for (const q of r) expect([q.x, q.y, q.angle, q.sx, q.sy, q.opacity].every(Number.isFinite), `${type}: ${q.name}`).toBe(true);
                expect(all.length, `${type}: an edge around every part`).toBe(r.length * 2);
                return r; };
            const spread = parts => Math.max(...parts.map(q => q.x)) - Math.min(...parts.map(q => q.x));
            const still = look(10);
            expect(still.length, type).toBeGreaterThan(4);
            for (let i = 0; i < 20; i++) { p.x += 4; look(); }
            p._fireAnimTimer = 8; look(); p._fireAnimTimer = 0;
            rs.meleeAttacks = [{ owner: p, life: 8, maxLife: 15 }]; look(); rs.meleeAttacks = [];
            p.specialCooldown = 600; look(3);
            for (let i = 0; i < 12; i++) { p.x += 18; look(); }
            expect(spread(look()), `${type} leaves a trail`).toBeGreaterThan(spread(still) * 0.8);
            p.hp -= 20; expect(look().some(q => q.amount > 0.2), `${type} hurt`).toBe(true);
            look(30);
            p.isDead = true; const down = look(40);
            p.isDead = false; look(40);
            const turned = (l, m) => l.some((q, i) => m[i] && Math.abs(q.angle - m[i].angle) > 0.2);
            expect(turned(down, still), `${type} lies down`).toBe(true);
            rs.bossDeathTimer = 100; look(20); rs.bossDeathTimer = 0;
            p.isGolden = true; look(); p.transformActive = true; look(5);
        }
    });

    it('never draws from what a partner cannot know', () => {
        // The same look, with a stranger that has nothing but the fields every hero shares.
        const s = { ...{ time: 1, seed: 1, run: 0, walk: 0, face: 0, shot: 0, swing: -1, dash: 0, cast: 0, joy: 0, down: 0, hurt: 0, radius: 20, trail: [], x: 0, y: 0, cape: Array(10).fill({ x: 0, y: 0 }) }, put() {}, solid() {}, tint() {}, ribbon() {}, link() {}, at: () => [0, 0], within: () => [0, 0] };
        const fx = createEffects({ particles: { add() {} }, lights: { add() {} }, wave() {}, decal() {}, flare() {} });
        for (const type of Object.keys(HEROES)) for (const transformActive of [false, true]) expect(() => poseHero(s, { type, transformActive, hp: 1, maxHp: 1, radius: 20 }, s.put, fx.silent), type).not.toThrow();
    });
});

describe('the friends that go around the hero', () => {
    const canvas = () => { const calls = [], ctx = new Proxy({}, { get: (_t, k) => (...how) => { calls.push([k, ...how]); }, set: () => true }); return { calls, ctx }; };
    const rs = {};
    initCompanions(rs);
    afterEach(() => clearCompanions(rs));

    it('are small heroes that look where they shoot', () => {
        spawnCompanion(rs, 'ice', { x: 100, y: 100, speed: 4 });
        rs.companionX[0] = 160; rs.companionY[0] = 100;
        const seen = [], gpu = { hero: (_rs, f) => { seen.push({ ...f }); return true; } }, { calls, ctx } = canvas();
        drawCompanions(ctx, rs, gpu);
        expect(seen[0]).toMatchObject({ type: 'ice', x: 160, y: 100, _fireAnimTimer: 0 });
        expect(hasPose(seen[0])).toBe(true);
        rs.companionLastTarget[0] = { x: 160, y: 400 }; rs.companionLastTimer[0] = 8;
        drawCompanions(ctx, rs, gpu);
        expect(seen[1]._fireAnimTimer).toBe(8);
        expect(seen[1].aimAngle).toBeCloseTo(Math.PI / 2);
        expect(calls.some(c => c[0] === 'arc')).toBe(false);
        expect(calls.filter(c => c[0] === 'save').length).toBe(calls.filter(c => c[0] === 'restore').length);
    });

    it('stay the plain ones without the renderer, or when it has no body for them', () => {
        spawnCompanion(rs, 'ice', { x: 100, y: 100, speed: 4 });
        for (const gpu of [undefined, null, { hero: () => false }]) { const { calls, ctx } = canvas(); drawCompanions(ctx, rs, gpu); expect(calls.some(c => c[0] === 'arc')).toBe(true); }
    });
});
