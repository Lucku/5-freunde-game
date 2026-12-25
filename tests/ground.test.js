// The new worlds: every zone, trap and biome of the base game has its art, the
// states of the traps can be read, and weather comes and goes. The DLCs:
// dlcGround.test.js.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { runState } from '../RunState.js'; // first, as in game.js: the entity systems import it in a circle
import { MATERIALS } from '../render/parts/materials.js';
import { createForge } from '../render/forge.js';
import { FLOORS, floorOf, TRAPS, ZONES } from '../render/floors.js';
import { scatter, SPIKES_COME, SPIKES_WARN, trapState } from '../render/ground.js';
import { createWeather } from '../render/weather.js';
import { currentLook } from '../render/looks.js';
import { KIND } from '../render/particles.js';
import { advanceViewClock, setViewClock } from '../core/viewClock.js';

vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ clearRect() {}, fillRect() {}, getImageData: () => ({ data: Uint8ClampedArray.from([200, 100, 50, 255]) }) }) }) }); // color.js
beforeEach(() => setViewClock(1e6));
const BASE = ['fire', 'ice', 'water', 'plant', 'metal', 'black'];

describe('floors', () => {
    it('every biome of the base game has its own', () => {
        expect(new Set(BASE.map(floorOf)).size).toBe(BASE.length);
        for (const b of BASE) expect(FLOORS[floorOf(b)].source).toMatch(/Surface ground\(\)[\s\S]*Surface top\(\)[\s\S]*Surface wall\(\)/);
        expect(floorOf('ice-wall')).toBe('glacier');
        expect(floorOf('nowhere')).toBeUndefined();
        expect(floorOf(undefined)).toBeUndefined();
    });

    it('have something lying around, and all of it fits into its strip of the sheet', () => {
        const gl = new Proxy({}, { get: (_t, k) => (typeof k === 'string' && k === k.toUpperCase() ? k : () => ({})) });
        const forge = createForge({ gl, createTarget: () => ({}), bindTarget() {}, blend() {}, use() {}, shrink() {} }, MATERIALS);
        const empty = { width: 3000, height: 2000, obstacles: [], traps: [], biomeZones: [] };
        for (const [name, { props }] of Object.entries(FLOORS)) {
            const parts = [...new Set(Object.values(props).flat())];
            expect(() => forge.lay(parts), name).not.toThrow();
            for (const p of parts) expect(forge.cells.has(p), name).toBe(true);
            expect(scatter(empty, props).length, name).toBeGreaterThan(40);
        }
        expect(forge.cells.size).toBe(new Set(Object.values(Object.values(FLOORS).at(-1).props).flat()).size); // the others are gone
    });

    it('zones and traps of the base game are drawn', () => {
        for (const z of ['LAVA', 'ICE', 'MUD', 'WATER', 'MAGNET', 'DARK_ENERGY']) expect(ZONES).toHaveProperty(z);
        for (const t of ['SLOW', 'CONVEYOR', 'SPIKE', 'TURRET', 'LASER_BEAM', 'TELEPORTER']) expect(TRAPS).toHaveProperty(t);
        for (const table of [Object.values(ZONES).map(z => z.slice(0, 2).join()), Object.values(TRAPS).map(t => t[0])]) expect(new Set(table).size).toBe(table.length);
    });
});

describe('what a trap shows', () => {
    const trap = (type, more) => ({ type, x: 0, y: 0, w: 100, h: 100, timer: 0, active: true, ...more });

    it('spikes: warned of before they hurt, out while they hurt', () => {
        const spikes = (active, timer) => { const [, out, warn] = trapState(trap('SPIKE', { active, timer })); return { out, warn }; };
        expect(spikes(false, 100)).toEqual({ out: 0, warn: 0 });
        expect(spikes(false, SPIKES_WARN + 20).warn).toBeCloseTo(0.5);
        expect(spikes(false, SPIKES_COME).out).toBeCloseTo(0.25);
        expect(spikes(true, 0)).toMatchObject({ warn: 1 });
        expect(spikes(true, 0).out).toBeGreaterThan(0.3);
        expect(spikes(true, 5)).toEqual({ out: 1, warn: 1 });
        expect(spikes(true, 200)).toEqual({ out: 1, warn: 1 });
        expect(spikes(false, 0).out).toBe(1);
        expect(spikes(false, 20).out).toBe(0);
    });

    it('turret, teleporter, belt', () => {
        expect(trapState(trap('TURRET', { timer: 60 }), { x: 50, y: 250 })).toEqual([Math.PI / 2, 0.5, 0]);
        expect(trapState(trap('TURRET', { timer: 0 }))[2]).toBe(1);
        expect(trapState(trap('TELEPORTER'))[1]).toBe(1);
        expect(trapState(trap('TELEPORTER', { active: false, timer: 180 }))[1]).toBe(0);
        expect(trapState(trap('TELEPORTER', { active: false, timer: 1 }))[1]).toBeLessThan(0.999);
        expect(trapState(trap('CONVEYOR', { vx: 0, vy: -2 }))[0]).toBeCloseTo(-Math.PI / 2);
    });
});

describe('weather', () => {
    const view = { left: 0, top: 0, right: 1280, bottom: 800 }, place = {};
    function sky() {
        const born = [], weather = createWeather({ add: (kind, x, y, vx, vy, life, size, color) => born.push({ kind, values: [x, y, vx, vy, life, size, ...color] }) });
        return { born, weather, run: (rs, steps, layout = place) => { for (let i = 0; i < steps; i += 2) { advanceViewClock(2000 / 60); weather.step(rs, view, layout); } } };
    }
    const now = (id, left = 5000, duration = 900) => ({ currentWeather: { id, duration }, weatherDuration: left });

    it('settles on the ground, stays a while and goes', () => {
        for (const [id, i] of [['BLIZZARD', 0], ['THUNDERSTORM', 1], ['SANDSTORM', 2]]) {
            const { weather, born, run } = sky(), rs = now(id);
            run(rs, 120);
            expect(weather.power, id).toBeCloseTo(1);
            expect(weather.lies[i], id).toBeGreaterThan(0.03);
            run(rs, 700);
            expect(weather.lies[i], id).toBeCloseTo(1);
            expect(born.length, id).toBeGreaterThan(500);
            expect(born.every(p => p.values.every(Number.isFinite)), id).toBe(true);
            const before = born.length;
            run({ currentWeather: null, weatherDuration: 0 }, 60);
            expect(born.length, id).toBe(before);
            expect(weather.power, id).toBe(0);
            expect(weather.lies[i], id).toBeGreaterThan(0.9);
            run({ currentWeather: null, weatherDuration: 0 }, 2000);
            expect(weather.lies.every(v => v < 0.01), id).toBe(true);
        }
    });

    it('another arena starts clean', () => {
        const { weather, run } = sky();
        run(now('BLIZZARD'), 600);
        run(now('BLIZZARD'), 2, {});
        expect(weather.lies[0]).toBeLessThan(0.05);
    });

    it('comes up in two seconds, also when a late wave makes it longer than its table says', () => {
        const { weather, run } = sky(), rs = now('GALE', 1800, 900);
        run(rs, 60);
        expect(weather.power).toBeCloseTo(0.5);
        rs.weatherDuration = 60;
        run(rs, 200);
        expect(weather.power).toBeCloseTo(0.5); // and goes in two
    });

    it('knows every weather of the game, and calls for nobody who has none', () => {
        for (const id of ['HEATWAVE', 'ACIDIC_FOG', 'GALE', 'PETAL_STORM', 'TEMPORAL_RIFT']) {
            const { born, run } = sky();
            run(now(id), 400);
            expect(born.length, id).toBeGreaterThan(20);
            expect(born.every(p => Object.values(KIND).includes(p.kind)), id).toBe(true);
        }
        const { born, run } = sky();
        run(now('SOMETHING_NEW'), 200); run(null, 200); run(undefined, 10);
        expect(born).toEqual([]);
    });

    it('lightning lights the world up', () => {
        const rs = { ...runState, currentBiomeType: 'metal', ...now('THUNDERSTORM'), _weatherFlash: 0 }, dark = currentLook(rs, 1), lit = currentLook({ ...rs, _weatherFlash: 0.5 }, 1);
        expect(lit.ambient[0]).toBeGreaterThan(dark.ambient[0] * 1.5);
        expect(currentLook(rs, 0).ambient).toEqual(currentLook({ ...rs, currentWeather: null }).ambient);
    });
});
