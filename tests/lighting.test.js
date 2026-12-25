import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { runState } from '../RunState.js'; // first, as in game.js: the entity systems import it in a circle
import { createLights, MAX_LIGHTS, PRIORITY } from '../render/lights.js';
import { createScene, WARP } from '../render/scene.js';
import { enemyForm, FORMS } from '../render/art.js';
import { currentLook, lookOf } from '../render/looks.js';
import { createLevelPicker } from '../render/level.js';
import { createNoise } from '../render/noise.js';
import { viewOf } from '../render/lighting.js';
import { recommend, slowScenes } from '../render/benchmark.js';
import { createDevice } from '../render/gl.js';
import { createLayer } from '../render/layers.js';
import { setViewSize } from '../core/view.js';
import { advanceViewClock, setViewClock, viewNow } from '../core/viewClock.js';
import { goldDropBob } from '../core/systems/goldDropSystem.js';
import { powerUpBob } from '../core/systems/powerUpSystem.js';
import { PROJ_FLAG, clearProjectiles, spawnProjectile } from '../core/systems/projectileSystem.js';

// A canvas that knows hex colours, for render/color.js.
const realDocument = globalThis.document;
beforeEach(() => {
    setViewClock(1e6);
    globalThis.document = { createElement: () => ({ getContext: () => ({
        clearRect() {}, fillRect() {},
        getImageData() {
            const h = this.fillStyle.slice(1), full = h.length === 3 ? [...h].map(c => c + c).join('') : h;
            return { data: Uint8ClampedArray.from([0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16)).concat(255)) };
        },
    }) }) };
});
afterEach(() => { if (realDocument === undefined) delete globalThis.document; else globalThis.document = realDocument; });

const everywhere = { left: 0, top: 0, right: 1280, bottom: 800 };
const rows = list => Array.from({ length: list.count }, (_, i) => [...list.data.subarray(i * 8, i * 8 + 8)]);

describe('light pool', () => {
    it('drops decoration first and never the player or a telegraph', () => {
        const lights = createLights();
        lights.begin();
        for (let i = 0; i < 200; i++) lights.put(i, 10, 20, 100, '#ffffff', 5);
        lights.put(500, 500, 20, 100, '#ff0000', 0.1, { priority: PRIORITY.danger });
        lights.put(600, 500, 20, 100, '#00ff00', 0.1, { priority: PRIORITY.player });
        lights.choose(everywhere, 0, false);
        const out = rows(lights.chosen);
        expect(out.length).toBe(MAX_LIGHTS);
        expect(out[0].slice(0, 2)).toEqual([600, 500]);
        expect(out[1].slice(0, 2)).toEqual([500, 500]);
    });

    it('leaves out lights that do not reach the picture, and keeps those that do', () => {
        const lights = createLights();
        lights.begin();
        lights.put(-90, 400, 20, 100, '#ffffff', 1);
        lights.put(-110, 400, 20, 100, '#ffffff', 1);
        lights.put(640, 905, 20, 100, '#ffffff', 1);
        lights.choose(everywhere, 0, false);
        expect(rows(lights.chosen).map(r => r[0])).toEqual([-90]);
    });

    it('gives shadow map rows to the most important casters only', () => {
        const lights = createLights();
        lights.begin();
        lights.put(100, 100, 20, 100, '#ffffff', 1, { shadow: true, priority: PRIORITY.boss });
        lights.put(200, 100, 20, 100, '#ffffff', 1, { shadow: true, priority: PRIORITY.player });
        lights.put(300, 100, 20, 100, '#ffffff', 9);
        expect(lights.choose(everywhere, 1, false)).toBe(1);
        expect(rows(lights.chosen).map(r => [r[0], r[7]])).toEqual([[200, 0], [100, -1], [300, -1]]);
    });

    it('lets a flash fade and end on the game clock', () => {
        const lights = createLights();
        lights.add({ x: 1, y: 2, color: '#ffffff', intensity: 4, ttl: 200 });
        const strength = () => { lights.begin(); lights.choose(everywhere, 0, false); return rows(lights.chosen)[0]?.[4] ?? 0; };
        expect(strength()).toBeCloseTo(4, 5);
        expect(strength()).toBeCloseTo(4, 5); // paused: no time passes
        advanceViewClock(100);
        expect(strength()).toBeCloseTo(1, 5);
        advanceViewClock(100);
        expect(strength()).toBe(0);
        advanceViewClock(100);
        expect(strength()).toBe(0);
    });

    it('does not flicker with reduced motion', () => {
        const lights = createLights();
        const strengths = calm => Array.from({ length: 20 }, () => {
            advanceViewClock(37);
            lights.begin();
            lights.put(300, 100, 20, 100, '#ffffff', 1, { flicker: 0.3 });
            lights.choose(everywhere, 0, calm);
            return lights.chosen.data[4];
        });
        expect(new Set(strengths(true))).toEqual(new Set([1]));
        const moving = strengths(false);
        expect(Math.max(...moving) - Math.min(...moving)).toBeGreaterThan(0.2);
        expect(Math.min(...moving)).toBeGreaterThan(0.69);
    });
});

describe('scene for the lighting', () => {
    const arena = (extra = {}) => ({ obstacles: [], biomeZones: [], traps: [], ...extra });
    // A form sheet without a canvas: hands out cells and notes what was asked for.
    const sheet = (room = 99) => {
        const asked = [], cell = painted => ({ x: 48, y: 48, half: 47, radius: 32, painted });
        return {
            asked, begin() { asked.length = 0; }, finish() {},
            fixed(art) { asked.push(art); return cell(!!art.painted); },
            live(x, y, radius, draw) { if (asked.filter(a => a === 'live').length >= room) return null; asked.push('live'); draw(); return { ...cell(false), radius }; },
        };
    };
    const hero = { x: 500, y: 500, radius: 20, stats: { color: '#00ff00' }, draw() {} };
    const slot = fields => ({ x: 600, y: 400, alpha: 1, sides: 6, radius: 20, subType: 'BASIC', color: '#ff0000', _slotIdx: () => 0, ...fields });
    const nobody = { count: 0, placed: [], has: () => false, hasHero: () => false }; // no character made of parts
    const collect = (scene, tables, options, from = sheet(), rigs = nobody) => {
        scene.collect(runState, { arena: arena(), enemies: [], projectiles: [], ...tables }, everywhere, from, rigs, options);
        scene.lights.choose(everywhere, 8, options?.calm);
        return { blocks: rows(scene.blocks), bodies: rows(scene.bodies), forms: Array.from({ length: scene.forms.count }, (_, i) => [...scene.forms.data.subarray(i * 12, i * 12 + 12)]), warps: rows(scene.warps), lights: rows(scene.lights.chosen) };
    };
    const saved = {};
    beforeEach(() => { for (const k of ['player', 'player2', 'currentWeather']) { saved[k] = runState[k]; runState[k] = null; } clearProjectiles(runState); runState.player = hero; });
    afterEach(() => { Object.assign(runState, saved); clearProjectiles(runState); });

    it('takes a character made of parts by its body alone: its height is in the parts', () => {
        const enemy = slot({ x: 400, y: 300 }), rigs = { ...nobody, has: e => e === enemy, hasHero: () => true };
        const alone = collect(createScene(), {}, {}, sheet(), rigs), both = collect(createScene(), { enemies: [enemy] }, {}, sheet(), rigs);
        expect(alone.forms).toHaveLength(0);
        expect(both.forms).toHaveLength(0);
        expect(both.bodies).toHaveLength(alone.bodies.length + 1);
    });

    it('never gives away an enemy the player cannot see', () => {
        const enemy = slot({ x: 400, y: 300, isElite: true });
        const alone = collect(createScene(), {});
        expect(collect(createScene(), { enemies: [enemy] }).forms).toHaveLength(alone.forms.length + 1);
        for (const hidden of [{ alpha: 0.1 }, { isBurrowed: true }, { _netHidden: true }]) {
            expect(collect(createScene(), { enemies: [{ ...enemy, ...hidden }] })).toEqual(alone);
        }
    });

    it('builds obstacles where they block, and none where one can walk', () => {
        const { blocks } = collect(createScene(), { arena: arena({ obstacles: [{ x: 100, y: 200, w: 60, h: 40 }, { x: 300, y: 200, w: 60, h: 40, solid: false }] }) });
        expect(blocks).toHaveLength(1);
        expect(blocks[0].slice(0, 4)).toEqual([130, 220, 30, 20]);
    });

    it('gives an enemy the relief of its picture, in its size and direction', () => {
        const from = sheet(), { forms, bodies } = collect(createScene(), { enemies: [slot({ x: 500, y: 300, radius: 16 })] }, {}, from);
        expect(from.asked[0]).toBe(enemyForm(6));
        const [x, y, half, angle, , , scale, squeeze, height, , painted, radius] = forms[0];
        expect([x, y, scale, squeeze, height, painted, radius]).toEqual([500, 300, 2, 1, 24, 1, 32]); // 32 texels for 16 units
        expect(half).toBe(23.5);
        expect(angle).toBeCloseTo(Math.PI / 2, 5); // the hero stands below
        expect(bodies[0].slice(0, 3)).toEqual([500, 300, 16]);
    });

    it('draws moving art into the sheet: heroes, bosses, online bosses, DLC enemies', () => {
        const drawn = [], thing = (name, extra) => ({ x: 600, y: 400, radius: 30, draw: () => drawn.push(name), ...extra });
        globalThis.ENEMY_LOGIC = { HARPY: { draw() {} } };
        try {
            runState.player = { ...hero, draw: () => drawn.push('hero') };
            collect(createScene(), { enemies: [
                thing('boss', { isBoss: true }), thing('wrong', { isBoss: true, _ghost: true, drawGhost: () => drawn.push('online boss') }),
                slot({ subType: 'HARPY', draw: () => drawn.push('harpy') }), slot({ draw: () => drawn.push('wrong') }),
            ] });
        } finally { delete globalThis.ENEMY_LOGIC; }
        expect(drawn).toEqual(['boss', 'online boss', 'harpy', 'hero']);
    });

    it('falls back to a disc when the sheet is full, and skips what is out of sight', () => {
        const from = sheet(0), boss = { x: 600, y: 400, radius: 30, isBoss: true, draw() {} };
        expect(collect(createScene(), { enemies: [boss] }, {}, from).forms).toHaveLength(2);
        expect(from.asked).toEqual([FORMS.disc, FORMS.disc]);
        const far = collect(createScene(), { enemies: [{ ...boss, x: -300 }] });
        expect(far.forms).toHaveLength(1);  // the hero only …
        expect(far.bodies).toHaveLength(2); // … but it still blocks light
    });

    it('gives every pickup its own shape, turned and lifted as it is drawn', () => {
        const counts = ['goldDropCount', 'powerUpCount', 'holyMaskCount'], before = counts.map(k => runState[k]), from = sheet();
        runState.player = null;
        try {
            Object.assign(runState, { goldDropCount: 1, powerUpCount: 1, holyMaskCount: 1 });
            runState.goldDropX[0] = 200; runState.goldDropY[0] = 300; runState.goldDropTier[0] = 2; runState.goldDropAngle[0] = Math.PI / 3;
            runState.powerUpX[0] = 400; runState.powerUpY[0] = 300; runState.powerUpType[0] = 3; runState.powerUpOscill[0] = 1;
            runState.holyMaskX[0] = 600; runState.holyMaskY[0] = 300; runState.holyMaskIsTrueGolden[0] = 1;
            const { forms, bodies } = collect(createScene(), {}, {}, from);
            expect(from.asked).toEqual([FORMS.coins[2], FORMS.powerUps[3], FORMS.masks[1]]);
            expect(forms.map(f => f[0])).toEqual([200, 400, 600]);
            expect(forms[0][7]).toBeCloseTo(0.5, 5); // a coin seen from the side is narrow
            expect(forms[0][1]).toBeCloseTo(300 + goldDropBob(runState, 0, viewNow() / 1000), 3);
            expect(forms[1][1]).toBeCloseTo(300 + powerUpBob(runState, 0), 3);
            expect(bodies).toEqual([]); // too small to block a lamp
        } finally { counts.forEach((k, i) => { runState[k] = before[i]; }); }
    });

    it('gives only so many DLC enemies a shape of their own, bosses always', () => {
        let drawn = 0;
        globalThis.ENEMY_LOGIC = { HARPY: { draw() {} } };
        try {
            const harpies = Array.from({ length: 40 }, () => slot({ subType: 'HARPY', draw: () => { drawn++; } }));
            runState.player = null;
            const scene = createScene();
            collect(scene, { enemies: harpies });
            expect(drawn).toBe(24);
            drawn = 0; // the next frame has room again
            collect(scene, { enemies: [...harpies, { x: 600, y: 400, radius: 30, isBoss: true, draw: () => { drawn += 100; } }] });
            expect(drawn).toBe(124);
        } finally { delete globalThis.ENEMY_LOGIC; }
    });

    it('lights enemy shots before anything decorative, and no hidden ones', () => {
        const shot = isEnemy => { spawnProjectile(runState, 200 + runState.projectileCount * 100, 100, { x: 0, y: 0 }, 1, '#ff0000', 5, 'fire', 0, isEnemy); return {}; };
        const projectiles = [shot(false), shot(true), shot(true)];
        projectiles[2]._netTwin = true;
        runState.player = null;
        const { lights } = collect(createScene(), { projectiles });
        expect(runState.projectileFlags[1] & PROJ_FLAG.IS_ENEMY).toBeTruthy();
        expect(lights.map(l => l[0])).toEqual([300, 200]);
    });

    it('shows only the arena and the boss in a cinematic', () => {
        const boss = { x: 640, y: 400, radius: 60, isBoss: true, color: '#ff0000', draw() {} }, tables = { enemies: [boss, slot({ x: 100, y: 100 })] };
        expect(collect(createScene(), tables).forms).toHaveLength(3);
        expect(collect(createScene(), tables, { only: boss }).forms.map(f => f[0])).toEqual([640]);
        expect(collect(createScene(), tables, { only: null }).forms).toEqual([]);
    });

    it('bends the air over lava, but not with reduced motion', () => {
        const zones = { arena: arena({ biomeZones: [{ x: 100, y: 100, w: 200, h: 200, type: 'LAVA' }] }) }, scene = createScene();
        scene.wave({ x: 300, y: 300 });
        expect(collect(scene, zones).warps.map(w => w[4])).toEqual([WARP.haze, WARP.ring]);
        expect(collect(scene, zones, { calm: true }).warps).toEqual([]);
    });

    it('changes nothing in the run', () => {
        const zone = Object.freeze({ x: 0, y: 0, w: 50, h: 50, type: 'LAVA' }), enemy = Object.freeze(slot({ x: 1, y: 1, radius: 9 }));
        const rng = runState.rng;
        let rolls = 0;
        runState.rng = () => { rolls++; return 0.5; };
        collect(createScene(), { arena: arena({ biomeZones: Object.freeze([zone]) }), enemies: Object.freeze([enemy]) });
        runState.rng = rng;
        expect(rolls).toBe(0);
    });
});

describe('biome looks', () => {
    afterEach(() => { delete globalThis.BIOME_LOGIC; });

    it('keeps every biome bright enough to play in', () => {
        for (const id of ['fire', 'water', 'ice', 'plant', 'metal', 'black', 'earth', 'lightning', 'gravity', 'void', 'air', 'spirit', 'chance', 'sound',
            'poison', 'time', 'love', 'psycho', 'smoke', 'mirror', 'light', 'thorn', 'dream', 'something new']) {
            const l = lookOf(id), light = [0, 1, 2].map(i => (l.ambient[i] + l.key[i]) * l.exposure);
            expect(0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2], id).toBeGreaterThan(0.5);
            expect(Math.hypot(...l.sun)).toBeCloseTo(1, 5);
            expect(l.fog[3]).toBeLessThan(0.2);
        }
    });

    it('takes the look a DLC biome brings along', () => {
        globalThis.BIOME_LOGIC = { jelly: { look: { exposure: 0.7, fog: ['#ff0000', 0.1] } } };
        expect(lookOf('jelly').exposure).toBe(0.7);
        expect(lookOf('jelly').fog).toEqual([1, 0, 0, 0.1]);
        expect(lookOf('jelly').key).toEqual(lookOf('something else').key);
    });

    it('fades weather in and out', () => {
        const rs = { currentBiomeType: 'metal', currentWeather: { id: 'SANDSTORM', duration: 720 } };
        const density = left => currentLook({ ...rs, weatherDuration: left }).fog[3];
        const clear = lookOf('metal').fog[3];
        expect(density(720)).toBeCloseTo(clear, 6);
        expect(density(660)).toBeCloseTo(clear + 0.1, 6);
        expect(density(300)).toBeCloseTo(clear + 0.2, 6);
        expect(density(0)).toBeCloseTo(clear, 6);
        expect(currentLook({ currentBiomeType: 'metal' })).toBe(lookOf('metal'));
    });
});

describe('lighting level', () => {
    const run = (picker, ms, n) => { for (let i = 0; i < n; i++) picker.measure(typeof ms === 'function' ? ms(i) : ms); };

    it('stays high within the budget, also with a few slow frames', () => {
        const picker = createLevelPicker();
        run(picker, i => (i % 40 ? 7 : 25), 2000);
        expect(picker.level).toBe('high');
    });

    it('goes down step by step while the GPU is too slow, and stays there', () => {
        const picker = createLevelPicker(), cost = { high: 14, medium: 9, low: 6 }, seen = [];
        for (let i = 0; i < 2000; i++) { picker.measure(cost[picker.level]); seen.push(picker.level); }
        expect([...new Set(seen)]).toEqual(['high', 'medium']);
        run(picker, 1, 2000);
        expect(picker.level).toBe('medium');
        run(picker, 30, 2000);
        expect(picker.level).toBe('low');
    });

    const row = (scene, level, frame, gpu, samples = 300) => ({ scene, level, samples, frame: { p50: frame }, gpu: { p95: gpu } });

    it('recommends the best level the GPU can afford in every scene', () => {
        const rows = [row('a', 'high', 16.7, 8), row('b', 'high', 16.7, 12), row('a', 'medium', 16.7, 7), row('b', 'medium', 16.7, 9), row('a', 'low', 16.7, 4), row('b', 'low', 16.7, 4)];
        expect(recommend(rows)).toBe('medium');
        expect(recommend(rows.map(r => ({ ...r, gpu: { p95: 20 } })))).toBeNull();
        expect(recommend(rows.map(r => ({ ...r, samples: 0 })))).toBeNull(); // no GPU timer
        expect(slowScenes(rows)).toEqual([]);
    });

    it('blames the lighting only for frames that a lower level would save', () => {
        // Steam Deck OLED at 90 Hz, measured 2026-12-23.
        const deck = [row('swarm', 'high', 22.2, 2.9), row('swarm', 'medium', 22.2, 1.8), row('swarm', 'low', 22.2, 1.8), row('storm', 'high', 11.1, 2.9), row('storm', 'medium', 11.1, 2.7), row('storm', 'low', 11.1, 1.8)];
        expect(recommend(deck)).toBe('high');
        expect(slowScenes(deck)).toEqual(['swarm']);
        const costly = [row('a', 'high', 33.3, 8), row('a', 'medium', 16.7, 6), row('a', 'low', 16.7, 4)];
        expect(recommend(costly)).toBe('medium');
    });
});

describe('picture ↔ world', () => {
    it('finds the visible part of the world through zoom, sway and camera', () => {
        const angle = 0.1, zoom = 1.3, m = { a: Math.cos(angle) * zoom, b: Math.sin(angle) * zoom, c: -Math.sin(angle) * zoom, d: Math.cos(angle) * zoom, e: -700, f: -300 };
        const { inverse: v, offset: o, visible } = viewOf(m, 1280, 800);
        const px = m.a * 900 + m.c * 600 + m.e, py = m.b * 900 + m.d * 600 + m.f;
        expect(v[0] * px + v[2] * py + o[0]).toBeCloseTo(900, 6);
        expect(v[1] * px + v[3] * py + o[1]).toBeCloseTo(600, 6);
        expect(viewOf({ a: 2, b: 0, c: 0, d: 2, e: -200, f: -100 }, 1280, 800).visible).toEqual({ left: 100, right: 740, top: 50, bottom: 450 });
        expect(visible.right - visible.left).toBeGreaterThan(1280 / zoom);
    });

    it('has noise without a seam, the same on every start', () => {
        const n = createNoise(64), step = (a, b) => Math.abs(n[a * 4 + 3] - n[b * 4 + 3]);
        let inside = 0, seam = 0;
        for (let y = 0; y < 64; y++) { seam = Math.max(seam, step(y * 64 + 63, y * 64)); for (let x = 0; x < 63; x++) inside = Math.max(inside, step(y * 64 + x, y * 64 + x + 1)); }
        expect(seam).toBeLessThanOrEqual(inside);
        expect(createNoise(64)).toEqual(n);
    });
});

describe('device', () => {
    // Every WebGL call is recorded; constants are their own names.
    function fakeGl() {
        const calls = [];
        const gl = new Proxy({}, { get: (_, name) => {
            if (name === name.toUpperCase()) return name === 'TEXTURE0' ? 1000 : name;
            return (...args) => {
                calls.push([name, ...args]);
                if (name === 'getUniformLocation') return args[1];
                if (name === 'getExtension') return null;
                return name.startsWith('create') ? { [name]: calls.length } : undefined;
            };
        } });
        const canvas = { width: 100, height: 100, getContext: () => gl, addEventListener() {} };
        return { calls, device: createDevice(canvas), of: name => calls.filter(c => c[0] === name).map(c => c.slice(1)) };
    }

    it('gives each texture of a shader its own unit and binds only what changed', () => {
        const { calls, device, of } = fakeGl();
        device.addProgram('p', '', '');
        const a = device.createTexture(4, 4), b = device.createTexture(4, 4), c = device.createTexture(4, 4);
        calls.length = 0;
        device.use('p', { uA: a, uB: b, uStrength: 2 });
        expect(of('uniform1i')).toEqual([['uA', 0], ['uB', 1]]);
        expect(of('uniform1f')).toEqual([['uStrength', 2]]);
        calls.length = 0;
        device.use('p', { uA: a, uB: c });
        expect(of('activeTexture')).toEqual([]);                          // unit 1 is still the active one
        expect(of('bindTexture')).toEqual([['TEXTURE_2D', c.handle]]);
        calls.length = 0;
        device.upload(a, {});                                             // must not land in unit 1
        expect(of('activeTexture')).toEqual([[1000]]);
    });

    it('compiles what is not needed at the start later: one by one, or at its first use', () => {
        const { calls, device, of } = fakeGl();
        for (const name of ['now', 'a', 'b', 'c']) device.addProgram(name, '', '', { later: name !== 'now' });
        const compiled = () => of('linkProgram').length;
        expect(compiled()).toBe(1);
        device.use('b', {});
        expect(compiled()).toBe(2);
        device.use('b', {});
        expect(compiled()).toBe(2);
        expect([device.compileNext(), device.compileNext(), device.compileNext()]).toEqual([true, true, false]);
        expect(compiled()).toBe(4);
        expect(calls.filter(c => c[0] === 'getProgramParameter')).toEqual([]); // asking would wait for the driver
    });

    it('binds a texture again after an old one was freed', () => {
        const { calls, device, of } = fakeGl();
        device.addProgram('p', '', '');
        const a = device.createTexture(4, 4);
        device.use('p', { uA: a });
        device.free(a);
        calls.length = 0;
        device.use('p', { uA: a });
        expect(of('bindTexture')).toHaveLength(1);
    });
});

describe('two targets at once', () => {
    it('draws into both and frees both', () => {
        const calls = [];
        const gl = new Proxy({}, { get: (_, name) => (name === name.toUpperCase() ? name : (...args) => { calls.push([name, ...args]); return name.startsWith('create') ? { n: calls.length } : undefined; }) });
        const device = createDevice({ width: 1, height: 1, getContext: () => gl, addEventListener() {} });
        const target = device.createTarget(8, 8, { second: 'rg8' });
        expect(calls.filter(c => c[0] === 'drawBuffers')).toEqual([['drawBuffers', ['COLOR_ATTACHMENT0', 'COLOR_ATTACHMENT1']]]);
        expect(calls.filter(c => c[0] === 'framebufferTexture2D').map(c => [c[2], c[4]])).toEqual([['COLOR_ATTACHMENT0', target.handle], ['COLOR_ATTACHMENT1', target.second.handle]]);
        device.free(target);
        expect(calls.filter(c => c[0] === 'deleteTexture').map(c => c[1])).toEqual([target.second.handle, target.handle]);
    });
});

describe('canvas glows', () => {
    it('are off in the lit world and back for the HUD', () => {
        class Ctx { setTransform() {} reset() { this.blur = 0; } get shadowBlur() { return this.blur || 0; } set shadowBlur(v) { this.blur = v; }
            get shadowOffsetX() { return 0; } set shadowOffsetX(v) {} get shadowOffsetY() { return 0; } set shadowOffsetY(v) {} }
        class Canvas { constructor() { this.ctx = new Ctx(); } getContext() { return this.ctx; } get width() { return 0; } set width(v) {} get height() { return 0; } set height(v) {} }
        setViewSize(1280, 800, 2);
        const layer = createLayer(new Canvas());
        layer.resize();
        layer.allowBlur(false);
        layer.ctx.shadowBlur = 10;
        expect(layer.ctx.shadowBlur).toBe(0);
        layer.allowBlur(true);
        layer.ctx.shadowBlur = 10;
        expect(layer.ctx.shadowBlur).toBe(10);
        expect(layer.ctx.blur).toBe(20);
        setViewSize(1280, 800, 1);
    });
});
