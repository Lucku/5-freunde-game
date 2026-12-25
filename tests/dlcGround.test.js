// The worlds of the DLCs in the new look: every biome has a floor, every zone
// it makes is drawn, what its rules put on the floor lies where it acts, and
// drawing reads those rules without ever changing them.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import '../RunState.js'; // first, as in game.js: the entity systems import it in a circle
import { createSmokeSession, loadBiomes } from './smoke/_testkit.js';
import { createEffects, EFFECT } from '../render/effects.js';
import { FLOORS, floorOf, ZONES, ZONE_KINDS } from '../render/floors.js';
import { scatter } from '../render/ground.js';
import { KIND } from '../render/particles.js';
import { lookOf } from '../render/looks.js';
import { advanceViewClock, setViewClock } from '../core/viewClock.js';

loadBiomes();
await import('../dlc/rise_of_the_rock/RockBiome.js');
await import('../dlc/echos_of_eternity/TimeBiome.js');
await import('../dlc/echos_of_eternity/LoveBiome.js');
await import('../dlc/waker_of_winds/WindBiome.js');
Object.assign(globalThis.BIOME_LOGIC, { earth: window.RockBiome, time: window.TimeBiome, love: window.LoveBiome, air: window.WindBiome });

const DLC = ['earth', 'lightning', 'gravity', 'void', 'air', 'spirit', 'chance', 'sound', 'poison', 'time', 'love', 'psycho', 'mirror', 'smoke', 'light', 'thorn', 'dream'];
const rulesOf = biome => globalThis.BIOME_LOGIC[biome] ?? globalThis.BIOME_LOGIC[{ lightning: 'cloud', sound: 'SOUND_PLAINS', poison: 'POISON_SWAMP' }[biome]];

/** The same thing, but every attempt to change it fails. */
const readOnly = o => (o === null || typeof o !== 'object' && typeof o !== 'function' ? o : new Proxy(o, {
    get: (t, k) => { const v = Reflect.get(t, k); return typeof v === 'function' ? v.bind(Array.isArray(t) ? t.map(readOnly) : t) : readOnly(v); },
    set: (_t, k) => { throw new Error(`drawing changed ${String(k)}`); }, deleteProperty: (_t, k) => { throw new Error(`drawing deleted ${String(k)}`); },
}));

let ctx;
beforeAll(() => { ctx = createSmokeSession('fire'); setViewClock(1e6); });
afterAll(() => ctx.teardown());
/** With a canvas that knows hex colours, for render/color.js. */
function withColours(run) {
    const { document } = globalThis;
    globalThis.document = { createElement: () => ({ getContext: () => ({
        clearRect() {}, fillRect() {}, getImageData() { return { data: Uint8ClampedArray.from([1, 3, 5].map(i => parseInt(this.fillStyle.slice(i, i + 2), 16)).concat(255)) }; },
    }) }) };
    try { return run(); } finally { globalThis.document = document; }
}
const arenas = new Map();
function arenaOf(biome) {
    if (!arenas.has(biome)) {
        const arena = new globalThis.Arena(3000, 3000);
        arena.generate(biome, 1);
        arenas.set(biome, arena);
    }
    return arenas.get(biome);
}

describe('floors of the DLCs', () => {
    it('there is one for each biome, with light and mood of its own', () => {
        expect(new Set(DLC.map(floorOf)).size).toBe(DLC.length);
        expect(Object.keys(FLOORS).length).toBe(DLC.length + 6);
        const looks = withColours(() => ['nowhere', ...DLC].map(b => JSON.stringify(lookOf(b))));
        expect(new Set(looks).size).toBe(DLC.length + 1);
        for (const b of DLC) {
            const { source, first, air, edge } = FLOORS[floorOf(b)];
            expect(source, b).toMatch(/Surface beyond\(float down\)[\s\S]*Surface ground\(\)[\s\S]*#else[\s\S]*Surface top\(\)[\s\S]*Surface wall\(\)/);
            expect(first, `${b} would make the start longer`).toBeUndefined();
            expect(air, b).toBeTruthy(); expect(edge, b).toHaveLength(3);
        }
    });

    it('other names of a biome lead to the same floor', () => {
        for (const [a, b] of [['rock', 'earth'], ['cloud', 'lightning'], ['SOUND_PLAINS', 'sound'], ['POISON_SWAMP', 'poison'], ['eternity', 'time'], ['heart', 'love'], ['thorn-hedge', 'thorn'], ['dream-circle', 'dream']]) expect(floorOf(a)).toBe(floorOf(b));
    });

    it.each(DLC)('%s: every zone it makes is drawn', biome => {
        const arena = arenaOf(biome), floor = FLOORS[floorOf(biome)];
        for (const { type } of arena.biomeZones) expect(type === floor.pool || type in ZONES, `${type} in ${biome}`).toBe(true);
        for (const o of arena.obstacles.filter(v => v.solid !== false && String(v.biomeType).includes('-'))) expect(floor.blocks, o.biomeType).toContain(o.biomeType.split('-')[1]);
    });

    it('each kind of zone has a drawing', () => {
        const numbers = set => [...ZONE_KINDS[set].matchAll(/kind == (\d+)/g)].map(m => Number(m[1]));
        for (const [type, [set, kind]] of Object.entries(ZONES)) expect(kind === Math.max(...numbers(set)) + 1 || numbers(set).includes(kind), type).toBe(true);
    });

    it('round zones are drawn where the rules of the biome have them', () => {
        for (const [biome, type] of [['light', 'LIGHT_SHAFT'], ['thorn', 'BLOOM_PATCH'], ['dream', 'DREAM_POCKET']]) {
            const [, , list, value] = ZONES[type], zones = arenaOf(biome).biomeZones.filter(z => z.type === type), round = rulesOf(biome)[list];
            expect(zones.length, type).toBeGreaterThan(0);
            expect(round.length, type).toBe(zones.length);
            zones.forEach((z, i) => { expect(Math.hypot(z.x + z.w / 2 - round[i].x, z.y + z.h / 2 - round[i].y), type).toBeLessThan(1); expect(z.w / 2, type).toBeCloseTo(round[i].radius); });
            for (const r of round) expect(value(readOnly(r)), type).toBeGreaterThanOrEqual(0);
        }
        const [, , , pulses] = ZONES.BLOOM_PATCH;
        expect([pulses({ radius: 140, baseRadius: 140 }), pulses({ radius: 182, baseRadius: 140 })]).toEqual([0, 1]);
    });
});

describe('what the rules put on the floor', () => {
    const put = (biome, rules) => { const list = []; FLOORS[floorOf(biome)].things(readOnly(rules), (x, y, w, h, kind, ...values) => list.push({ x, y, w, h, kind, values })); return list; };
    const fake = () => { const boxes = [], rocks = []; return { boxes, rocks, warnBox: (...a) => boxes.push(a), rockfall: l => rocks.push(l) }; };

    it('no biome is changed by drawing it', () => {
        for (const b of DLC) {
            const { mood, things, dangers } = FLOORS[floorOf(b)], rules = readOnly(rulesOf(b) ?? {}), m = [0, 0, 0, 0];
            for (let i = 0; i < 3; i++) mood?.(m, rules, 1, readOnly({ x: 100, y: 200 }));
            expect(m.every(Number.isFinite), b).toBe(true);
            things?.(rules, () => {}); dangers?.(rules, readOnly(arenaOf(b)), fake());
        }
    });

    it('works before a biome has made anything, and for a guest who knows no rules yet', () => {
        for (const b of DLC) { const { mood, things, dangers } = FLOORS[floorOf(b)]; mood?.([0, 0, 0, 0], {}, 1, undefined); things?.({}, () => {}); dangers?.({}, {}, fake()); }
    });

    it('the falling floor of the Casino: warned of, then gone, exactly the tile that falls', () => {
        const tile = (state, timer, c) => ({ state, timer, c, r: 2, x: c * 150, y: 300 }), rules = { tileSize: 150, tiles: [tile('STABLE', 0, 0), tile('WARNING', 180, 1), tile('WARNING', 45, 2), tile('FALLING', 15, 3), tile('VOID', 600, 4)] };
        const things = put('chance', rules), fx = fake();
        expect(things.map(t => [t.x, t.y, t.w, t.h])).toEqual([[525, 375, 75, 75], [675, 375, 75, 75]]);
        expect(things.map(t => t.values.slice(0, 2))).toEqual([[1, 0.75], [2, 1]]);
        FLOORS.casino.dangers(rules, {}, fx);
        expect(fx.boxes).toEqual([[225, 375, 75, 75, 0], [375, 375, 75, 75, 0.75]]);
    });

    it('sanctuaries of the Temple appear and fade', () => {
        const at = life => put('spirit', { sanctuaries: [{ x: 100, y: 200, r: 100, life }] })[0];
        expect(at(300)).toMatchObject({ x: 200, y: 300, values: [100, 1, 0] });
        expect(at(600).values[1]).toBe(0); expect(at(30).values[1]).toBe(0.5);
    });

    it('nothing lies on the Mother Rose', () => {
        const arena = { ...arenaOf('thorn') }, rose = put('thorn', rulesOf('thorn'))[0], taken = [{ x: rose.x - rose.w, y: rose.y - rose.h, w: 2 * rose.w, h: 2 * rose.h }];
        const on = list => list.filter(t => Math.abs(t.x - rose.x) < rose.w && Math.abs(t.y - rose.y) < rose.h).length;
        expect(on(scatter(arena, FLOORS.greenhouse.props, taken))).toBe(0);
    });

    it('gravity turns softly', () => {
        const m = [0, 0, 0, 0], way = { gravityDir: { x: 1, y: 0 } };
        FLOORS.chasm.mood(m, way, 1);
        expect(m[2]).toBeGreaterThan(0); expect(m[2]).toBeLessThan(0.1);
        for (let i = 0; i < 300; i++) FLOORS.chasm.mood(m, way, 1);
        expect(m[2]).toBeCloseTo(1, 2); expect(m[0]).toBeGreaterThan(100); expect(m[1]).toBe(0);
    });
});

describe('falling rocks', () => {
    const born = [], marks = [], waves = [];
    const fx = createEffects({ particles: { add: (...a) => born.push(a), count: 0 }, lights: { add() {} }, wave: w => waves.push(w), decal: (...a) => marks.push(a), flare() {} });
    const everywhere = { left: 0, top: 0, right: 3000, bottom: 3000 };
    const frame = list => { advanceViewClock(1000 / 60); fx.begin(everywhere); fx.rockfall(list); return Array.from({ length: fx.list.count }, (_, i) => fx.list.data[i * 12 + 5]); };
    const rock = timer => [{ x: 500, y: 500, radius: 60, timer }];

    it('are marked with their real size and time, then come down, then crash once', () => {
        expect(frame(rock(60))).toEqual([EFFECT.circle]);
        expect([fx.list.data[0], fx.list.data[1], fx.list.data[2], fx.list.data[6]]).toEqual([500, 500, 63, 0.5]); // 3 units for the line
        expect(frame(rock(10))).toEqual([EFFECT.circle, EFFECT.boulder]);
        expect(waves).toHaveLength(0);
        born.length = 0;
        frame([]);
        expect([waves.length, marks.length]).toEqual([1, 1]);
        expect(born.filter(b => b[0] === KIND.chip).length).toBeGreaterThan(10);
        frame([]);
        expect(waves).toHaveLength(1);
    });

    it('that are taken away early do not crash', () => {
        frame([{ x: 900, y: 500, radius: 60, timer: 90 }]); frame([]);
        expect(waves).toHaveLength(1);
    });
});

describe('what stays on the canvas', () => {
    const signs = [['thorn', { reckoningActive: true }, 'fillRect'], ['light', { civilianForm: true }, 'fillRect'], ['dream', null, 'arc']];
    it.each(signs)('%s: the state of a hero or an enemy that players must see', (biome, hero, call) => {
        const calls = [], c = new Proxy({}, { get: (_t, k) => (typeof k === 'symbol' ? undefined : (...a) => { calls.push([k, ...a]); return { addColorStop() {} }; }), set: () => true });
        const saved = [window.player, window._world], rules = rulesOf(biome), arena = { width: 3000, height: 3000 };
        try {
            window.player = { x: 0, y: 0 }; window._world = { enemies: [{ x: 10, y: 10, radius: 18 }] };
            rules.drawSigns(c, arena);
            expect(calls.filter(([k]) => k === call)).toEqual([]);
            window.player = { x: 0, y: 0, ...hero }; window._world = { enemies: [{ x: 10, y: 10, radius: 18, _dreamTeleportFx: 10 }] };
            rules.drawSigns(c, arena);
            expect(calls.filter(([k]) => k === call).length).toBe(1);
            const spy = vi.spyOn(rules, 'drawSigns').mockImplementation(() => {});
            rules.draw(c, arena); // the old look shows it too
            expect(spy).toHaveBeenCalledTimes(1);
            spy.mockRestore();
        } finally { [window.player, window._world] = saved; }
    });
});
