import { describe as group, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { runState } from '../RunState.js'; // first, as in game.js: the entity systems import it in a circle
import { createForge, describe as sculpture, MAX_SHAPES } from '../render/forge.js';
import { MATERIALS } from '../render/parts/materials.js';
import * as enemyParts from '../render/parts/enemies.js';
import * as dlcEnemyParts from '../render/parts/dlcEnemies.js';
import * as crestParts from '../render/parts/crests.js';
import * as tankParts from '../render/parts/tank.js';
import * as bossParts from '../render/parts/bosses.js';
import * as dlcBossParts from '../render/parts/dlcBosses.js';
import * as fireParts from '../render/parts/fire.js';
import * as friendParts from '../render/parts/friends.js';
import { PROPS } from '../render/parts/props.js';
import { scatter } from '../render/ground.js';
import { createParticles, KIND, MAX_PARTICLES } from '../render/particles.js';
import { createRigs } from '../render/rigs.js';
import { createEffects, EFFECT } from '../render/effects.js';
import { ENEMY_POSES } from '../render/poses/enemies.js';
import { STATUS } from '../core/systems/statusEffects.js';
import { advanceViewClock, setViewClock } from '../core/viewClock.js';
import { acquireEnemySlot, allocEnemySlot, clearEnemies, getOrAddSubtypeOrdinal } from '../core/systems/enemySystem.js';
import { clearProjectiles, spawnProjectile } from '../core/systems/projectileSystem.js';
import { clearParticles, spawnParticle } from '../core/systems/particleSystem.js';

const realDocument = globalThis.document;
beforeEach(() => {
    setViewClock(1e6);
    globalThis.document = { createElement: () => ({ getContext: () => ({ clearRect() {}, fillRect() {}, getImageData: () => ({ data: Uint8ClampedArray.from([200, 100, 50, 255]) }) }) }) };
});
afterEach(() => { if (realDocument === undefined) delete globalThis.document; else globalThis.document = realDocument; });

const step = (n = 1) => advanceViewClock(n * 1000 / 60);

group('parts', () => {
    const sets = { ...enemyParts, ...dlcEnemyParts, ...crestParts, ...tankParts, ...bossParts, ...dlcBossParts, ...fireParts, ...friendParts, ...PROPS };
    const all = [...new Set(Object.values(sets).flatMap(set => (typeof set === 'function' ? [] : Object.values(set).flat())))]; // some lie in more than one biome

    it('can all be sculpted: known materials, not too many shapes', () => {
        expect(all.length).toBeGreaterThan(25);
        for (const part of all) {
            const { count, shapes } = sculpture(part, MATERIALS);
            expect(count, part.name).toBeGreaterThan(0);
            expect(count, part.name).toBeLessThanOrEqual(MAX_SHAPES);
            expect(shapes.every(Number.isFinite), part.name).toBe(true);
        }
        expect(new Set(all.map(p => p.name)).size).toBe(all.length); // the sheet's cells go by part, its slices by name
    });

    it('fit into their pictures: nothing is cut off at the rim', () => {
        for (const part of all) {
            const { shapes, count } = sculpture(part, MATERIALS);
            for (let i = 0; i < count; i++) {
                const [x, y, c, s, a, b, d, kind] = shapes.subarray(i * 16, i * 16 + 16), on = shapes[i * 16 + 13];
                if (on) continue; // lies on another shape and ends with it
                // The far end of the shape, in the directions of the picture's sides.
                const along = kind === 4 ? Array.from({ length: 9 }, (_, n) => (n / 4 - 1) * b).map(t => [x + a * (c * Math.cos(t) - s * Math.sin(t)), y + a * (s * Math.cos(t) + c * Math.sin(t))]) : [];
                const reach = kind === 4 ? Math.max(...along.flat().map(Math.abs)) : kind === 2 ? Math.max(Math.abs(x) + b, Math.abs(y) + b, Math.abs(x + c * a) + d, Math.abs(y + s * a) + d)
                    : Math.max(Math.abs(x) + Math.abs(c) * a, Math.abs(y) + Math.abs(s) * a);
                expect.soft(reach, `${part.name} (${part.half}), shape ${i}`).toBeLessThanOrEqual(part.half);
            }
        }
    });

    it('says which part is wrong', () => {
        const build = f => () => sculpture({ name: 'broken', build: f }, MATERIALS);
        expect(build(s => s.disc(1, 1, { of: 'cheese' }))).toThrow(/cheese.*broken/);
        expect(build(s => { for (let i = 0; i <= MAX_SHAPES; i++) s.disc(1, 1, { of: 'iron' }); })).toThrow(/broken/);
    });
});

group('the sheet of parts', () => {
    // Not a pixel here: only who gets a place, and what happens when there is none left.
    const nothing = new Proxy(() => {}, { get: () => nothing, apply: () => nothing });
    const device = { gl: nothing, createTarget: () => ({ second: {} }), bindTarget() {}, blend() {}, use() {}, shrink() {} };
    const parts = Array.from({ length: 400 }, (_, i) => ({ name: `p${i}`, radius: 50, half: 1, detail: 4, build: s => s.disc(0.5, 0.5, { of: 'iron' }) }));

    it('gives every part one place of its own', () => {
        const forge = createForge(device, MATERIALS), [a, b] = [forge.cell(parts[0]), forge.cell(parts[1])];
        expect(forge.cell(parts[0])).toBe(a);
        expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(400);
    });

    it('draws nothing for one frame when it is full, then makes room, smaller if it has to', () => {
        const forge = createForge(device, MATERIALS);
        expect(forge.tidy(false)).toBe(false);
        const first = forge.cell(parts[0]);
        const full = parts.findIndex(p => forge.cell(p).scale === 0);
        expect(full).toBeGreaterThan(20);
        expect(forge.tidy(false)).toBe(true);
        expect(forge.cells.size).toBe(0);
        expect(forge.cell(parts[full]).scale).toBeGreaterThan(0);
        expect(forge.cell(parts[0]).scale).toBe(first.scale); // full once: no reason to shrink yet
        expect(parts.some(p => forge.cell(p).scale === 0)).toBe(true);
        forge.tidy(false);
        expect(forge.cell(parts[0]).scale).toBeLessThan(first.scale);
    });

    it('keeps what lies on the ground of this arena', () => {
        const forge = createForge(device, MATERIALS), ground = parts.slice(390);
        for (const p of ground) p.detail = 1;
        forge.lay(ground);
        const stone = forge.cell(ground[0]);
        parts.slice(0, 390).forEach(p => forge.cell(p));
        expect(forge.tidy(false)).toBe(true);
        expect(forge.cell(ground[0])).toBe(stone);
    });
});

group('small things on the ground', () => {
    const arena = (extra = {}) => ({
        width: 3000, height: 3000, obstacles: [{ x: 700, y: 900, w: 200, h: 200 }, { x: 2000, y: 900, w: 200, h: 200 }],
        traps: [{ x: 1200, y: 1200, w: 900, h: 700 }], biomeZones: [{ x: 300, y: 2000, w: 400, h: 300 }], ...extra,
    });

    it('lie clear of walls, traps and zones, inside the arena', () => {
        const a = arena(), things = scatter(a, PROPS.volcano);
        expect(things.length).toBeGreaterThan(60);
        for (const t of things) {
            const r = t.part.radius * t.scale;
            expect(t.x > r && t.y > r && t.x < a.width - r && t.y < a.height - r).toBe(true);
            for (const o of [...a.obstacles, ...a.traps, ...a.biomeZones]) {
                expect(t.x + r <= o.x || t.x - r >= o.x + o.w || t.y + r <= o.y || t.y - r >= o.y + o.h, JSON.stringify([t.x, t.y, o])).toBe(true);
            }
        }
    });

    it('are the same for the same layout, so both players online see them', () => {
        const places = a => scatter(a, PROPS.volcano).map(t => [t.part.name, t.x, t.y, t.angle, t.scale]);
        const random = vi.spyOn(Math, 'random');
        expect(places(arena())).toEqual(places(arena()));
        expect(random).not.toHaveBeenCalled();
        random.mockRestore();
        expect(places(arena())).not.toEqual(places(arena({ traps: [] })));
    });
});

// A WebGL that only remembers what the particle buffer holds and what is drawn.
function gpu() {
    const calls = { sent: 0, drawn: 0 };
    const gl = new Proxy({}, { get: (_t, k) => {
        if (k === 'bufferSubData') return (_target, _at, _data, _from, floats) => { calls.sent += floats / 12; };
        if (k === 'drawArraysInstanced') return (_mode, _first, _corners, n) => { calls.drawn += n; };
        return typeof k === 'string' && k === k.toUpperCase() ? k : () => ({});
    } });
    return { calls, device: { gl, use() {} } };
}

group('particles on the GPU', () => {
    const add = (p, n) => { for (let i = 0; i < n; i++) p.add(KIND.spark, i, 0, 0, 0, 30, 2, [1, 1, 1]); };
    const frame = (p, calls) => { calls.sent = calls.drawn = 0; p.draw({}); return [calls.sent, calls.drawn]; };

    it('sends a new one once and draws it until its time is over', () => {
        const { calls, device } = gpu(), p = createParticles(device);
        add(p, 10);
        expect(frame(p, calls)).toEqual([10, 10]);
        step(5); add(p, 3);
        expect(frame(p, calls)).toEqual([3, 13]);
        step(500);
        expect(frame(p, calls)).toEqual([0, 0]);
    });

    it('keeps the newest when there are too many', () => {
        const { calls, device } = gpu(), p = createParticles(device);
        add(p, MAX_PARTICLES - 5);
        frame(p, calls);
        add(p, 20); // over the end of the ring
        expect(frame(p, calls)).toEqual([20, MAX_PARTICLES]);
        add(p, MAX_PARTICLES * 2);
        expect(frame(p, calls)).toEqual([MAX_PARTICLES, MAX_PARTICLES]);
    });

    it('starts over when the clock is set back', () => {
        const { calls, device } = gpu(), p = createParticles(device);
        step(100); add(p, 10); frame(p, calls);
        setViewClock(5);
        expect(frame(p, calls)).toEqual([0, 0]);
        add(p, 4);
        expect(frame(p, calls)).toEqual([4, 4]);
    });
});

group('characters made of parts', () => {
    const cell = { half: 20, wide: 20, unit: 20 };
    const forge = { cell: () => cell, slices: (_part, n) => Array(n).fill(cell), tidy: () => false };
    const kinds = Object.entries(createEffects({ particles: createParticles(gpu().device), lights: {}, wave() {}, decal() {}, flare() {} })).filter(([, f]) => typeof f === 'function').map(([name]) => name);
    let fx, rigs, arena, saved;
    const enemy = (type, x, y, id = runState.enemyCount + 1) => {
        const i = allocEnemySlot(runState);
        runState.enemySubType[i] = getOrAddSubtypeOrdinal(type);
        runState.enemyX[i] = x; runState.enemyY[i] = y; runState.enemyRadius[i] = 20; runState.enemyAlpha[i] = 1; runState.enemyId[i] = id;
        return i;
    };
    /** One picture, as render/index.js asks for it. */
    const draw = () => {
        rigs.begin(arena);
        const gone = rigs.remains(runState), placed = [];
        const bodies = runState.bossInstances.map(b => { const { from, to } = rigs.body(runState, b); return rigs.placed.slice(from, to).map(p => ({ ...p })); });
        for (let i = 0; i < runState.enemyCount; i++) { const { from, to } = rigs.enemy(runState, i); placed.push(rigs.placed.slice(from, to).map(p => ({ ...p }))); }
        return { pieces: gone.to - gone.from, placed, bodies };
    };
    beforeEach(() => {
        saved = { player: runState.player, player2: runState.player2, bossInstances: runState.bossInstances };
        fx = { silent: {}, seen: () => true };
        for (const k of kinds) { fx[k] = vi.fn(); fx.silent[k] = () => {}; }
        rigs = createRigs(forge, fx);
        arena = { width: 3000, height: 3000, traps: [], biomeZones: [], obstacles: [] };
        clearEnemies(runState); clearProjectiles(runState);
        Object.assign(runState, { player: { x: 500, y: 500 }, player2: null, bossInstances: [] });
    });
    afterEach(() => { clearEnemies(runState); clearProjectiles(runState); Object.assign(runState, saved); });

    it('walk: the gait goes on although the arena replaces its lists every step', () => {
        const i = enemy('BASIC', 900, 500), feet = new Set();
        for (let n = 0; n < 40; n++) {
            step(); runState.enemyX[i] -= 2;
            arena.biomeZones = arena.biomeZones.filter(() => true); // Arena.update
            const [foot] = draw().placed[0];
            feet.add(Math.round(foot.x - runState.enemyX[i]));
        }
        expect(feet.size).toBeGreaterThan(5); // in front of the body, under it, behind it
    });

    it('fall apart when they die, not when they are only out of the picture', () => {
        enemy('BASIC', 700, 500, 1); enemy('BRUTE', 800, 500, 2);
        step(); draw();
        // Nobody asks for them, but they are still in the run.
        for (let n = 0; n < 4; n++) { step(); rigs.begin(arena); const { from, to } = rigs.remains(runState); expect(to - from).toBe(0); }
        step(); draw(); step(); draw();
        clearEnemies(runState);
        step(); draw(); step();
        expect(draw().pieces).toBeGreaterThan(10);
        expect(fx.fallen).toHaveBeenCalledTimes(2);
        for (let n = 0; n < 60; n++) { step(); draw(); }
        expect(draw().pieces).toBe(0);
    });

    it('leave nothing behind when a new arena begins', () => {
        enemy('BASIC', 700, 500); step(); draw();
        clearEnemies(runState);
        arena = { ...arena, traps: [] };
        for (let n = 0; n < 4; n++) { step(); expect(draw().pieces).toBe(0); }
    });

    it('show the shot before it comes, from the cooldown alone', () => {
        const i = enemy('SHOOTER', 700, 500), lens = [];
        for (const left of [60, 25, 20, 15, 10, 5, 2]) { step(4); runState.enemyShootCooldown[i] = left; lens.push(draw().placed[0].at(-1).sy); }
        for (let n = 2; n < lens.length; n++) expect(lens[n]).toBeLessThan(lens[n - 1]);
        expect(lens.at(-1)).toBeLessThan(lens[0] * 0.6);
        expect(fx.glow.mock.calls.at(-1)[5]).toBeGreaterThan(fx.glow.mock.calls[0][5] * 2);
    });

    it('warn of a bomb in its real reach, and only a bomb that went off blows up', () => {
        const i = enemy('BOMBER', 900, 500);
        const warned = () => { fx.warn.mockClear(); step(); draw(); return fx.warn.mock.calls.at(-1); };
        expect(warned()[3]).toBe(0);
        runState.enemyX[i] = 565;
        const [x, , radius, progress] = warned();
        expect([x, radius]).toEqual([565, 100]);
        expect(progress).toBeGreaterThan(0.9);
        clearEnemies(runState); step(); draw(); step(); draw();
        expect(fx.blast).toHaveBeenCalledTimes(1);
        enemy('BOMBER', 900, 500, 7); step(); draw();
        clearEnemies(runState); step(); draw(); step(); draw();
        expect(fx.blast).toHaveBeenCalledTimes(1);
    });

    it('are the same online, where an enemy is no entry of the table but an object among the bosses', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5); // the gait starts anywhere
        const types = Object.keys(ENEMY_POSES);
        const ghosts = types.map((subType, n) => ({ _ghost: true, isBoss: false, subType, x: 580, y: 440 + n * 40, radius: 20, alpha: 1, frozenTimer: 0, shootCooldown: 40 }));
        const slots = ghosts.map((g, n) => acquireEnemySlot(runState, enemy(g.subType, g.x, g.y, n + 1)));
        runState.bossInstances = ghosts;
        let last;
        for (let n = 0; n < 30; n++) {
            step();
            ghosts.forEach((g, i) => { slots[i].x = g.x -= 1; slots[i].shootCooldown = slots[i].summonCooldown = --g.shootCooldown; });
            if (n === 25) { ghosts[2]._hitFlash = 6; runState.enemyHitFlashTimer[2] = 6; }
            for (const g of ghosts) expect(rigs.has(g)).toBe(true);
            last = draw();
        }
        types.forEach((type, n) => expect(last.bodies[n], type).toEqual(last.placed[n]));
        expect(last.bodies.every(b => b.length > 1)).toBe(true);
        runState.bossInstances = []; clearEnemies(runState);
        step(); draw(); step(); draw();
        expect(fx.fallen).toHaveBeenCalledTimes(types.length * 2);
        vi.restoreAllMocks();
    });

    it('come down once at the end of a slam', () => {
        const b = { type: 'TANK', isBoss: true, x: 800, y: 500, radius: 60, phase: 2, telegraphData: { x: 800, y: 500, radius: 150, type: 'CIRCLE' }, telegraphTimer: 60 };
        runState.bossInstances = [b];
        expect(rigs.has(b)).toBe(true);
        b.telegraphTimer = 0;
        for (let n = 0; n < 40; n++) { step(); draw(); }
        expect(fx.slam).toHaveBeenCalledTimes(1); // it came down from above
        fx.slam.mockClear(); b.telegraphTimer = 60;
        for (let n = 0; n < 59; n++) { step(); b.telegraphTimer--; draw(); }
        expect(fx.slam).not.toHaveBeenCalled();
        b.telegraphTimer = 0; b.telegraphData = null;
        for (let n = 0; n < 20; n++) { step(); draw(); }
        expect(fx.slam).toHaveBeenCalledTimes(1);
    });

    it('show a boss that fires all around, told by its shots', () => {
        const b = { type: 'TANK', isBoss: true, x: 800, y: 500, radius: 60, phase: 1 };
        runState.bossInstances = [b];
        step(); draw();
        for (let n = 0; n < 12; n++) spawnProjectile(runState, 800, 500, { x: 5, y: 0 }, 1, '#ff0000', 8, 'enemy', 0, true);
        for (let n = 0; n < 5; n++) { step(); draw(); }
        expect(fx.muzzles).toHaveBeenCalledTimes(1);
    });

    it('change nothing in the run', () => {
        enemy('BASIC', 700, 500); enemy('BOMBER', 560, 500); enemy('SHOOTER', 600, 700);
        const tables = Object.keys(runState).filter(k => ArrayBuffer.isView(runState[k])), before = tables.map(k => runState[k].slice());
        const rng = vi.spyOn(runState, 'rng');
        for (let n = 0; n < 5; n++) { step(); draw(); }
        tables.forEach((k, n) => expect(runState[k], k).toEqual(before[n]));
        expect(rng).not.toHaveBeenCalled();
        rng.mockRestore();
    });
});

group('what shines', () => {
    let fx, saved;
    const kinds = () => Array.from({ length: fx.list.count }, (_, i) => fx.list.data[i * 12 + 5]);
    const everywhere = { left: 0, top: 0, right: 3000, bottom: 3000 };
    beforeEach(() => {
        saved = [runState.bossInstances, globalThis.projectiles];
        fx = createEffects({ particles: createParticles(gpu().device), lights: { add() {} }, wave() {}, decal() {}, flare() {} });
        runState.bossInstances = []; clearProjectiles(runState); clearParticles(runState);
        fx.begin(everywhere);
    });
    afterEach(() => { [runState.bossInstances, globalThis.projectiles] = saved; clearProjectiles(runState); clearParticles(runState); });

    it('marks every danger by its real size and time', () => {
        runState.bossInstances = [{ telegraphTimer: 15, telegraphData: { x: 800, y: 500, radius: 150, type: 'CIRCLE' } }];
        const spikes = { type: 'SPIKE', x: 1000, y: 1000, w: 100, h: 100, active: false };
        fx.collect(runState, { traps: [{ ...spikes, timer: 180 }, { ...spikes, timer: 100 }, { ...spikes, timer: 180, active: true }] });
        expect(kinds()).toEqual([EFFECT.box, EFFECT.circle]);
        const mark = n => { const [x, y, w, , , , progress] = fx.list.data.subarray(n * 12); return [x, y, w, progress]; };
        expect(mark(0)).toEqual([1050, 1050, 53, 0.5]); // 3 units for the line
        expect(mark(1)).toEqual([800, 500, 153, 0.75]);
    });

    it('draws fire and enemy shots as light, and leaves the rest to the canvas', () => {
        const shot = (type, enemy, speed = 5) => spawnProjectile(runState, 500, 500, { x: speed, y: 0 }, 1, '#ff0000', 5, type, 0, enemy);
        shot('fire', false); shot('enemy', true); shot('ice', false); shot('fire', false, 0);
        globalThis.projectiles = [{}, {}, {}, {}];
        expect([0, 1, 2, 3].map(i => fx.shows(runState, i))).toEqual([true, true, false, false]);
        fx.collect(runState, { traps: [] });
        expect(kinds()).toEqual([EFFECT.comet, EFFECT.orb]);
        fx.begin(everywhere); globalThis.projectiles = [{ _netHidden: true }, { _netTwin: true }, {}, {}];
        fx.collect(runState, { traps: [] });
        expect(kinds()).toEqual([]);
    });

    it('takes the particles of the simulation over, so its table never fills up', () => {
        for (let i = 0; i < 50; i++) spawnParticle(runState, 100 + i, 100, '#ff0000', 1, 1, 0.05);
        fx.take(runState);
        expect(runState.particleCount).toBe(0);
        expect(fx.particles.count).toBe(50);
    });

    it('keeps the hero in sight when they blast the ground they stand on', () => {
        const before = [runState.player, globalThis.additionalPlayers], hero = { x: 500, y: 500, radius: 20 };
        const nearest = (x, y) => {
            const add = vi.spyOn(fx.particles, 'add').mockClear();
            fx.blast({ x, y, color: '#ff0000', size: 50 });
            expect(add.mock.calls.length).toBeGreaterThan(20);
            return Math.min(...add.mock.calls.map(([, px, py]) => Math.hypot(px - x, py - y)));
        };
        try {
            globalThis.additionalPlayers = [{ ...hero, x: 1500 }]; // the opponent in Versus
            runState.player = hero;
            fx.take(runState);
            expect(nearest(505, 500)).toBeGreaterThan(hero.radius);
            expect(nearest(1500, 500)).toBeGreaterThan(hero.radius);
            expect(nearest(900, 500)).toBeLessThan(hero.radius);
            runState.player = { ...hero, isDead: true };
            fx.take(runState);
            expect(nearest(500, 500)).toBeLessThan(hero.radius);
        } finally { [runState.player, globalThis.additionalPlayers] = before; }
    });
});
