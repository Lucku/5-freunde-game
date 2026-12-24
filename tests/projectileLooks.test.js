// Shots and fields look online the way they do in singleplayer
// (core/systems/projectileLooks.js). Each hero uses its abilities on the real
// server; copies made only from the snapshots have to make the same canvas
// calls, while they grow, turn and fade.
import { createRequire } from 'node:module';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { openArena } from './support/simArena.js';

const require = createRequire(import.meta.url);
const { adoptLook, applyLook, lookOf, tickLook } = require('../core/systems/projectileLooks.js');

let a;
afterEach(() => { a?.close(); a = null; vi.unstubAllGlobals(); });

/** What drawing `p` puts on a canvas: calls and numbers, colours and texts. */
function drawingOf(p, foes) {
    const log = [];
    const ctx = new Proxy({}, {
        get: (t, k) => (...args) => {
            log.push([k, ...args]);
            if (/^create/.test(k)) return { addColorStop: (...stop) => log.push(['stop', ...stop]) };
        },
        set: (t, k, v) => { if (typeof v !== 'object') log.push([`=${k}`, v]); return true; },
    });
    vi.stubGlobal('ctx', ctx);
    const random = Math.random, enemies = globalThis.enemies;
    Math.random = () => 0.2;
    if (foes) globalThis.enemies = foes;
    try { a.within(() => lookOf(p.type).draw(p, ctx)); } finally { Math.random = random; globalThis.enemies = enemies; }
    return log;
}

const numbers = (v) => (typeof v === 'string' ? (v.match(/-?\d+(\.\d+)?(e-?\d+)?/g) || []).map(Number) : [v]);
function expectSame(seen, real, when) {
    const shape = (log) => log.map(([k, ...args]) => [k, ...args.map(v => (typeof v === 'string' ? v.replace(/-?\d+(\.\d+)?(e-?\d+)?/g, '#') : typeof v))]);
    expect(shape(seen), when).toEqual(shape(real));
    seen.forEach((call, i) => call.slice(1).forEach((v, j) => numbers(v).forEach((n, k) => {
        const want = numbers(real[i][j + 1])[k];
        // Opacities to a few percent, places to a pixel; a die may lie a little differently.
        const near = typeof v === 'string' && want <= 1 || call[0] === '=globalAlpha' ? 0.05 : call[0] === 'rotate' ? 1.5 : 1;
        if (typeof n === 'number' && Math.abs(n - want) > near) throw new Error(`${when}: ${call} instead of ${real[i]}`);
    })));
}

/** Everything that is looked at, on the partner's client. */
function clientOf() {
    const copies = new Map(), foes = new Map();
    a.gs._snapStates.clear();
    a.gs._emitSnapshot = (ws, msg) => {
        if (ws !== 'G') return;
        const { projectiles, enemies } = JSON.parse(JSON.stringify(msg));
        const here = new Set();
        for (const pd of projectiles) {
            here.add(pd._id);
            const velocity = { x: pd.vx, y: pd.vy };
            if (copies.has(pd._id)) { copies.get(pd._id).velocity = velocity; continue; }
            const p = { type: pd.type, color: pd.color, radius: pd.radius, velocity };
            if (pd.look) applyLook(p, pd.look);
            copies.set(pd._id, p);
        }
        for (const id of copies.keys()) if (!here.has(id)) copies.delete(id);
        for (const e of enemies) foes.set(e._id, { ...foes.get(e._id), _id: e._id, _ghost: true, _fx: e.fx || 0, hp: 1 });
    };
    const tick = a.gs._tick.bind(a.gs);
    a.gs._tick = () => {
        for (const p of copies.values()) tickLook(p, a.host);
        tick();
        a.within(() => a.gs._sendSnapshot());
    };
    return { copies, foes };
}

const shoot = { shoot: true, aimAngle: 0.5 };
const flasks = (...list) => () => { a.host.poisonFlasks = list; a.special({ aimAngle: 0.5 }); };
const wind = (direction) => () => { a.host.weatherVane.direction = direction; a.press(shoot); };

/** hero → [what it does, the looks that must have been seen] */
const PLAYS = [
    ['poison', flasks(), ['MIASMA']],
    ['poison', flasks('RED'), ['LEECH']],
    ['poison', flasks('BLUE'), ['CRYO_WAVE', 'FROST_ZONE']],
    ['poison', flasks('GREEN'), ['ACIDRAIN', 'ACID_DROP', 'MINI_ACID']],
    ['poison', flasks('RED', 'RED'), ['RING_WAVE']],
    ['poison', flasks('BLUE', 'BLUE'), ['ICE_WAVE']],
    ['poison', flasks('GREEN', 'GREEN'), ['TSUNAMI', 'MINI_ACID']],
    ['poison', flasks('BLUE', 'RED'), ['HALLUCIN']],
    ['poison', flasks('GREEN', 'RED'), ['UC_PHASE1', 'RING_WAVE']],
    ['poison', flasks('BLUE', 'GREEN'), ['VIRAL_CTRL']],
    ['sound', () => a.press(shoot), ['NOTE']],
    ['sound', () => { a.host.syncStateActive = true; a.host.syncStateDuration = 600; a.press(shoot); }, ['WAVE']],
    ['sound', () => a.special(), ['CRESCENDO_RING']],
    ['sound', () => { a.transform(); a.step(40); a.press({ ...shoot, beat: true }); }, ['FINALE_NOTE', 'OMNI_NOTE']],
    ['air', wind('NORTH'), ['WIND_BURST']],
    ['air', wind('SOUTH'), ['WIND_BURST']],
    ['air', wind('EAST'), ['WIND_BURST']],
    ['air', wind('WEST'), ['WIND_BURST']],
    ['spirit', () => a.press(shoot), ['MANTRA']],
    ['spirit', () => { a.transform(); a.press(shoot); }, ['SACRED_BEAM', 'SPIRIT_AURA']],
    ['chance', () => a.press(shoot), ['DICE']],
    ['void', () => a.press(shoot), ['GLITCH_BOLT']],
    ['gravity', () => a.press(shoot), ['BLACK_HOLE']],
    ['lightning', () => a.press(shoot), ['LIGHTNING']],
];

describe('a shot or field looks the same on both screens', () => {
    it.each(PLAYS)('%s %#: %s%s', (hero, act, types) => {
        a = openArena({ heroes: [hero, 'water'] });
        a.rs.currentBiomeType = 'fire';
        const e = a.dummy(-160, 60);
        const { copies, foes } = clientOf();
        a.step(3);
        act();
        const seen = new Set();
        for (let i = 0; i < 230; i++) {
            const real = a.within(() => globalThis.projectiles.filter(p => lookOf(p.type)));
            for (const p of i % 7 === 0 || i < 3 ? real : []) {
                const copy = copies.get(p._id);
                expect(copy, `${p.type} reached the client`).toBeTruthy();
                Object.assign(copy, { x: p.x, y: p.y });
                const foe = foes.get(e._id);
                if (foe) Object.assign(foe, { x: e.x, y: e.y });
                const mine = drawingOf(p), theirs = drawingOf(copy, [...foes.values()]);
                // Lightning zigzags at random; the virus' ring shows its time in steps.
                if (p.type === 'LIGHTNING') expect(theirs.map(c => c[0]), p.type).toEqual(mine.map(c => c[0]));
                else expectSame(theirs, mine, `${p.type} after ${i} steps`);
                expect(mine.length).toBeGreaterThan(3);
                seen.add(p.type);
            }
            a.step(1, hero === 'spirit' && i < 40 ? shoot : null);
        }
        expect([...seen]).toEqual(expect.arrayContaining(types));
        // A `draw` of its own would stay behind on the screen where it was set.
        expect(a.rs.projectileDrawFn.some(Boolean)).toBe(false);
    });
});

describe('own shots online', () => {
    it.each(['fire', 'water', 'sound', 'air', 'spirit', 'chance', 'void', 'gravity', 'lightning', 'poison', 'earth', 'love', 'time', 'mirror', 'psycho', 'smoke', 'light', 'thorn', 'dream'])('%s: are shown at once', (hero) => {
        a = openArena({ heroes: [hero, 'water'] });
        a.dummy(200, 0);
        a.step(3);
        a.within(() => {
            a.host.rangeCooldown = a.host.lastShotTime = 0;
            a.host.aimAngle = 0;
            a.rs.isOnlineGuest = true;
            a.host.fire(a.gs._world);
            a.rs.isOnlineGuest = false;
        });
        const shots = a.within(() => globalThis.projectiles.map(p => [p._predicted, p._firedSpeed > 0]));
        expect(shots.length).toBeGreaterThan(0);
        for (const shot of shots) expect(shot).toEqual([true, true]);
    });

    it("take over the server's roll: a die shows the face that counts", () => {
        const own = { type: 'DICE', color: '#ffffff', radius: 10, _face: 2, _spinSpeed: 0.1 };
        adoptLook(own, { type: 'DICE', color: '#ff00ff', radius: 15, isCrit: true, _face: 5, _spinSpeed: 0.1 });
        expect(own).toMatchObject({ color: '#ff00ff', radius: 15, isCrit: true, _face: 5 });
    });
});

describe('drops of Acid Rain', () => {
    it('are gone once they have landed', () => {
        a = openArena({ heroes: ['poison', 'water'] });
        a.rs.currentBiomeType = 'fire';
        const pools = new Set();
        flasks('GREEN')();
        for (let i = 0; i < 700; i++) { // the rain lasts 300 steps, its last pool 180 more
            a.step();
            a.within(() => globalThis.projectiles.forEach(p => { if (p.type === 'MINI_ACID') pools.add(p._id); }));
        }
        expect(pools.size).toBe(18); // one for each drop
        expect(a.within(() => globalThis.projectiles.map(p => p.type))).toEqual([]);
    });
});
