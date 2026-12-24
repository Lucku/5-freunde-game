// The biome rituals of Symphony of Sickness (core/systems/ritual.js) on the
// real server simulation: totems and infection turn the arena, per match, and
// both clients hear of it.
import { createRequire } from 'node:module';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { openArena } from './support/simArena.js';

const require = createRequire(import.meta.url);
const ritual = require('../core/systems/ritual.js');
const { createRunState, runState, setActiveRunState } = require('../RunState.js');

const open = [];
const arena = (heroes, more) => { const a = openArena({ heroes, ...more }); open.push(a); return a; };
afterEach(() => { for (const a of open.splice(0).reverse()) a.close(); vi.unstubAllGlobals(); });

/** Stand in a totem for its 10 s. */
const take = (a, totem) => {
    a.each = () => { a.host.x = totem.x; a.host.y = totem.y; };
    a.step(600);
    a.each = null;
};
/** Everything both clients are sent while `fn` runs, as { H: [...], G: [...] }. */
const sent = (a, fn) => {
    const out = { H: [], G: [] };
    const emit = a.gs._emitSnapshot;
    a.gs._snapStates.clear(); // as for clients that have just joined
    a.gs._emitSnapshot = (ws, msg) => out[ws].push(JSON.parse(JSON.stringify(msg)));
    a.within(() => a.gs._sendSnapshot());
    fn();
    a.within(() => a.gs._sendSnapshot());
    a.gs._emitSnapshot = emit;
    return out;
};

describe('Sound: two totems turn the biome', () => {
    it('places three per wave, and two are enough', () => {
        const a = arena(['sound']);
        a.rs.currentBiomeType = 'fire';
        a.step(1);
        const totems = a.rs.ritual.totems;
        expect(totems).toHaveLength(3);
        take(a, totems[0]);
        expect(totems[0].state).toBe('conquered');
        expect(a.rs.currentBiomeType).toBe('fire');
        take(a, totems[1]);
        expect(a.rs.currentBiomeType).toBe('sound');
        expect(a.gs._world.arena.biomeType).toBe('sound');
    });

    it('an enemy in the circle stops it, enemies alone take it back', () => {
        const a = arena(['sound']);
        a.rs.currentBiomeType = 'fire';
        a.step(1);
        const [totem] = a.rs.ritual.totems;
        a.each = () => { a.host.x = totem.x; a.host.y = totem.y; };
        a.step(100);
        const e = a.dummy(0, 0);
        const inside = () => { a.host.x = totem.x; a.host.y = totem.y; e.x = totem.x + 100; e.y = totem.y; };
        const before = totem.progress;
        a.each = inside;
        a.step(30);
        expect(totem.state).toBe('contested');
        expect(totem.progress).toBe(before);
        a.each = () => { inside(); a.host.x = totem.x > 1500 ? 400 : 2600; };
        a.step(2);
        expect(totem.progress).toBe(0);
    });

    it('fills the Sync Meter only once the biome has turned', () => {
        const a = arena(['sound']);
        a.rs.currentBiomeType = 'fire';
        a.press({ shoot: true, aimAngle: 0, beat: true }).step(2);
        expect(a.host.syncMeter).toBe(0);
        a.rs.ritual.biome = 'sound';
        a.step(60);
        a.press({ shoot: true, aimAngle: 0, beat: true }).step(1);
        expect(a.host.syncMeter).toBeGreaterThan(0);
    });
});

describe('Poison: enough infected enemies turn the biome', () => {
    it('counts them, and the surge poisons everyone', () => {
        const a = arena(['poison']);
        a.rs.currentBiomeType = 'fire';
        a.gs.wave = 1;
        const all = Array.from({ length: 12 }, (_, i) => a.dummy(600, i * 40 - 240));
        for (const e of all.slice(0, 10)) e.poisonStacks = 5;
        a.step(1);
        expect(a.rs.ritual).toMatchObject({ infected: 10, needed: 11, biome: null });
        all[10].poisonStacks = 5;
        a.step(1);
        expect(a.rs.currentBiomeType).toBe('poison');
        expect(all[11].poisonStacks).toBeGreaterThanOrEqual(45);
        a.step(1);
        expect(a.rs.ritual.needed).toBe(0); // the meter is gone
    });
});

describe('the state belongs to the match', () => {
    it('totems and a turned biome stay out of the other match on the server', () => {
        const a = arena(['sound']);
        a.rs.currentBiomeType = 'fire';
        a.step(1);
        const b = arena(['sound']);
        b.rs.currentBiomeType = 'fire';
        b.step(1);
        const other = b.rs.ritual.totems;
        a.rs.ritual.totems.forEach((t, i) => { if (i < 2) t.state = 'conquered'; });
        a.step(1);
        expect(a.rs.currentBiomeType).toBe('sound');
        b.step(1);
        expect(b.rs.currentBiomeType).toBe('fire');
        expect(b.rs.ritual.totems).toBe(other);
        expect(b.rs.ritual.totems.every(t => t.state === 'neutral')).toBe(true);
    });

    it('a new run state starts without a turned biome', () => {
        expect(createRunState().ritual).toEqual({ biome: null, turnedWave: null, wave: null, totems: [], infected: 0, needed: 0 });
        expect(createRunState().ritual).not.toBe(createRunState().ritual);
    });
});

describe('Sound and Poison in one match', () => {
    it('the first ritual of a wave decides it, the other hero can answer in the next', () => {
        const a = arena(['poison', 'sound']);
        a.rs.currentBiomeType = 'fire';
        a.step(1);
        const conquer = () => a.rs.ritual.totems.forEach((t, i) => { if (i < 2) t.state = 'conquered'; });
        const crowd = Array.from({ length: 20 }, (_, i) => a.dummy(400 + i * 10, 300));
        const infectAll = () => crowd.forEach(e => { e.poisonStacks = 80; });

        conquer();
        a.step(1);
        expect(a.rs.currentBiomeType).toBe('sound');
        expect(a.rs.ritual.totems).toEqual([]); // used up
        infectAll();
        a.step(5);
        expect(a.rs.currentBiomeType).toBe('sound');

        a.gs._world.wave = a.gs.wave = 2;
        infectAll();
        a.step(5);
        expect(a.rs.currentBiomeType).toBe('poison');
        a.step(5);
        expect(a.rs.ritual.biome).toBe('poison');
        expect(a.rs.ritual.totems).toEqual([]);

        a.gs._world.wave = a.gs.wave = 3;
        a.step(1);
        expect(a.rs.ritual.totems).toHaveLength(3); // Sound's turn to answer
    });
});

describe('enemies of the biome', () => {
    it('come in a third of the spawns, in the wave\'s biome as in a turned one', () => {
        const prev = setActiveRunState(createRunState());
        try {
            const share = (kind) => Array.from({ length: 400 }, () => globalThis.getBiomeEnemyType(1)).filter(t => t === kind).length / 400;
            runState.currentBiomeType = 'fire';
            expect(share('TOXIC') + share('SPEEDSTER')).toBe(0);
            runState.currentBiomeType = 'poison';
            expect(share('TOXIC')).toBeCloseTo(0.3, 0);
            expect(share('TOXIC')).toBeGreaterThan(0.15);
            runState.currentBiomeType = 'fire';
            runState.ritual.biome = 'sound';
            expect(share('SPEEDSTER')).toBeGreaterThan(0.15);
        } finally { setActiveRunState(prev); }
    });
});

describe('online', () => {
    it('sends the ritual to both clients, and only when it changed', () => {
        const a = arena(['water', 'sound']);
        a.rs.currentBiomeType = 'fire';
        a.step(1);
        const first = sent(a, () => {});
        for (const msgs of [first.H, first.G]) {
            expect(msgs[0].rit.t).toHaveLength(3);
            expect(msgs[0].rit.b).toBeNull();
            expect(msgs[1].rit).toBeUndefined();
        }
        const second = sent(a, () => {
            a.rs.ritual.totems.forEach((t, i) => { if (i < 2) t.state = 'conquered'; });
            a.step(1);
        });
        for (const msgs of [second.H, second.G]) expect(msgs.filter(m => m.rit).at(-1).rit).toMatchObject({ b: 'sound', now: true });
    });

    it('is silent in a match without either hero', () => {
        const a = arena(['water', 'fire']);
        a.step(1);
        const { H } = sent(a, () => {});
        expect(H[0].rit).toBeUndefined();
    });

    it('a client shows what it is sent and decides nothing itself', () => {
        const server = arena(['water', 'sound']);
        server.rs.currentBiomeType = 'fire';
        server.step(1);
        server.rs.ritual.totems[0].progress = 300;
        server.rs.ritual.totems[1].state = 'conquered';
        const net = JSON.parse(JSON.stringify(ritual.ritualNetState(server.rs)));

        const said = [];
        vi.stubGlobal('showNotification', (t) => said.push(t));
        const prev = setActiveRunState(Object.assign(createRunState(), { isOnlineGuest: true }));
        try {
            ritual.applyRitualNet(net);
            expect(runState.ritual.totems.map(t => t.state)).toEqual(['neutral', 'conquered', 'neutral']);
            expect(runState.ritual.totems[0].progress).toBe(300);
            expect(runState.currentBiomeType).toBe('fire');
            const t = runState.ritual.totems[0];
            ritual.tickTotems({ x: t.x, y: t.y }, { wave: 5, enemies: [], frame: 1 });
            expect(runState.ritual.totems[0].progress).toBe(300);
            expect(said).toEqual([]);

            ritual.applyRitualNet({ ...net, b: 'sound', now: true });
            ritual.applyRitualNet({ ...net, b: 'sound', now: true });
            expect(runState.currentBiomeType).toBe('sound');
            expect(said).toEqual(['THE RHYTHM TAKES OVER!']); // once

            // The next wave plays in another biome; the ritual still counts.
            runState.currentBiomeType = 'ice';
            ritual.applyRitualNet({ ...net, b: 'sound', now: false });
            expect(runState.currentBiomeType).toBe('ice');
            expect(ritual.inBiome('sound')).toBe(true);
        } finally { setActiveRunState(prev); }
    });
});
