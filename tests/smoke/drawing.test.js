// Drawing and weather regressions, run on the real entity and DLC files the
// server loader provides.

import { createRequire } from 'node:module';
import { describe, it, expect } from 'vitest';
import {
    HERO_KEYS, createSmokeSession, tickN, hostPlayer, spawnEnemyOfType, loadBiomes,
} from './_testkit.js';

const require = createRequire(import.meta.url);
const bridge = require('../../server/simulation/RendererBridge.js');
const { updateWeatherVisuals } = require('../../core/weatherVisuals.js');

/** Canvas context that only tracks translation, and logs where fills land. */
function recordingCtx() {
    let x = 0, y = 0;
    const stack = [], arcs = [];
    const base = {
        save() { stack.push([x, y]); },
        restore() { if (stack.length) [x, y] = stack.pop(); },
        setTransform(_a, _b, _c, _d, e, f) { x = e; y = f; },
        translate(dx, dy) { x += dx; y += dy; },
        arc(cx, cy, r) { arcs.push({ x: x + cx, y: y + cy, r }); },
        measureText: () => ({ width: 0 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        getImageData: () => ({ data: [] }),
    };
    const ctx = new Proxy(base, { get: (t, k) => (k in t ? t[k] : () => {}) });
    return { ctx, arcs, depth: () => stack.length, origin: () => ({ x, y }) };
}

/** Set globals for one callback; put everything back afterwards. */
function withGlobals(values, fn) {
    const before = Object.keys(values).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
    try {
        for (const [k, v] of Object.entries(values)) {
            Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true, enumerable: true });
        }
        return fn();
    } finally {
        for (const [k, d] of before) { delete globalThis[k]; if (d) Object.defineProperty(globalThis, k, d); }
    }
}

describe('heroes stay visible', () => {
    // A hero's customDraw replaces the whole draw. Five of them drew only their
    // effects, so the hero itself vanished during its ultimate or all the time.
    const OWN_FIGURE = new Set(['earth', 'time', 'love', 'green_goblin', 'makuta']); // have a figure of their own
    // Heroes the server doesn't load: not playable online.
    const CLIENT_ONLY = {
        light: 'radiance_of_ruin/LightHero', thorn: 'radiance_of_ruin/ThornHero', dream: 'radiance_of_ruin/DreamHero',
        psycho: 'disciples_of_deception/PsychoHero', mirror: 'disciples_of_deception/MirrorHero', smoke: 'disciples_of_deception/SmokeHero',
    };
    for (const hero of [...HERO_KEYS.filter(h => !OWN_FIGURE.has(h)), ...Object.keys(CLIENT_ONLY)]) {
        it(`hero[${hero}] draws its body, normal and transformed`, () => {
            if (CLIENT_ONLY[hero]) require(`../../dlc/${CLIENT_ONLY[hero]}.js`);
            const ctx = createSmokeSession(CLIENT_ONLY[hero] ? 'fire' : hero);
            try {
                const p = hostPlayer(ctx);
                const { ctx: c2d, depth } = recordingCtx();
                let bodies = 0;
                p.drawBody = () => { bodies++; };
                withGlobals({ ctx: c2d, player: p }, () => {
                    const logic = globalThis.HERO_LOGIC?.[hero];
                    if (CLIENT_ONLY[hero]) { p.type = hero; logic.init(p); }
                    p.draw();
                    expect(bodies).toBe(1);
                    p.transformActive = true;
                    if (logic?.applyUpgrade) logic.applyUpgrade(p, 'transform');
                    p.draw();
                });
                expect(bodies).toBe(2);
                expect(depth()).toBe(0);
            } finally { ctx.teardown(); }
        });
    }
});

describe('elites', () => {
    it('ZEUS_BOT, an elite made by its own init, updates and draws', () => {
        require('../../dlc/tournament_of_thunder/ThunderEnemies.js'); // sets window.ThunderEnemies
        const ctx = createSmokeSession('fire');
        const types = [...(globalThis.ENEMY_TYPES || [])];
        const logic = { ...(globalThis.ENEMY_LOGIC || {}) };
        try {
            globalThis.ENEMY_TYPES ??= [];
            globalThis.ENEMY_LOGIC ??= {};
            globalThis.ThunderEnemies.inject();
            const e = spawnEnemyOfType(ctx, 'ZEUS_BOT');
            globalThis.ENEMY_LOGIC.ZEUS_BOT.init(e);
            expect(e.isElite).toBe(true);
            expect(e.eliteType.color).toMatch(/^#/);
            withGlobals({ ctx: recordingCtx().ctx }, () => { e.update(hostPlayer(ctx)); e.draw(); });
        } finally {
            if (globalThis.ENEMY_TYPES) globalThis.ENEMY_TYPES.splice(0, Infinity, ...types);
            for (const k of Object.keys(globalThis.ENEMY_LOGIC || {})) if (!(k in logic)) delete globalThis.ENEMY_LOGIC[k];
            ctx.teardown();
        }
    });
});

describe('world transform', () => {
    // Runs the real world draw with the camera away from the origin.
    function drawWorld(extra) {
        const ctx = createSmokeSession('fire');
        try {
            const rec = recordingCtx();
            const p = hostPlayer(ctx);
            const el = new Proxy({ style: {} }, { get: (t, k) => (k in t ? t[k] : undefined) });
            let hookOrigin = null;
            withGlobals({
                ctx: rec.ctx, canvas: { width: 1280, height: 800 }, player: p, player2: null,
                arena: { width: 3000, height: 3000, camera: { x: 700, y: 400, width: 1280, height: 800 }, draw() {} },
                saveData: { chaos: { active: [] } }, document: { getElementById: () => el },
                enemies: [], projectiles: [], meleeAttacks: [], frame: 1, currentBiomeType: 'test',
                currentObjective: null, coopZoom: 1, bossActive: false,
                isCoopMode: false, isAICompanionMode: false, isEvilMode: false, isVersusMode: false,
                isTutorialMode: false, isTestingMode: false, additionalPlayers: [],
                getHeroTheme: () => ({}), applyScreenShake: c => c.translate(5, 3), _renderMinimap() {},
                BIOME_LOGIC: { test: { draw() { hookOrigin = rec.origin(); } } }, HERO_LOGIC: {},
                ...extra,
            }, () => {
                p.draw = () => {};
                (bridge.getDrawMid())();
            });
            return { arcs: rec.arcs, hookOrigin };
        } finally { ctx.teardown(); }
    }

    it('puts the sapling and the eye of the storm where the game thinks they are', () => {
        const sapling = { x: 1500, y: 1000, radius: 31, hp: 5, maxHp: 10 };
        const a = drawWorld({ currentObjective: { type: 'DEFENSE', state: 'ACTIVE', current: 0, target: 1, data: { sapling } } });
        expect(a.arcs.find(c => c.r === 31)).toEqual({ x: 1500 - 700 + 5, y: 1000 - 400 + 3, r: 31 });

        const stormEye = { x: 1200, y: 900, radius: 151 };
        const b = drawWorld({ currentObjective: { type: 'EYE_OF_STORM', state: 'ACTIVE', current: 0, target: 1, data: { stormEye } } });
        expect(b.arcs.find(c => c.r === 151)).toEqual({ x: 1200 - 700 + 5, y: 900 - 400 + 3, r: 151 });
    });

    it('gives the biome foreground the same transform as the world, shake included', () => {
        expect(drawWorld().hookOrigin).toEqual({ x: -695, y: -397 });
    });
});

describe('weather', () => {
    const WEATHERS = ['BLIZZARD', 'HEATWAVE', 'THUNDERSTORM', 'SANDSTORM', 'ACIDIC_FOG', 'GALE'];
    const stormy = id => ({
        rng: () => { throw new Error('visuals used the run\'s random numbers'); },
        weatherParticles: [], _weatherBolts: [], _weatherFlash: 0,
        currentWeather: { id, duration: 1200 }, weatherDuration: 900,
        currentWeather2: null, weatherDuration2: 0,
    });

    for (const id of WEATHERS) {
        it(`${id} fills the screen without touching the run's random numbers`, () => {
            const rs = stormy(id);
            for (let i = 0; i < 300; i++) updateWeatherVisuals(rs, 1280, 800);
            expect(rs.weatherParticles.length).toBeGreaterThan(0);
            const settled = rs.weatherParticles.length;
            rs.currentWeather = null;
            if (id === 'ACIDIC_FOG') return; // mist hangs in the air
            for (let i = 0; i < 1500; i++) updateWeatherVisuals(rs, 1280, 800);
            expect(rs.weatherParticles.length).toBeLessThan(settled);
        });
    }

    it('makes no particles nobody sees: the renderer has its own', () => {
        const rs = stormy('BLIZZARD');
        for (let i = 0; i < 60; i++) updateWeatherVisuals(rs, 1280, 800);
        globalThis.gameEffects = { on: true };
        try { updateWeatherVisuals(rs, 1280, 800); } finally { delete globalThis.gameEffects; }
        expect(rs.weatherParticles).toHaveLength(0);
    });

    it('gives a recorded strike its shape and flash, then lets it fade', () => {
        const rs = stormy('THUNDERSTORM');
        rs._weatherBolts.push({ x: 300, y: 200 }, {});
        updateWeatherVisuals(rs, 1280, 800);
        expect(rs._weatherBolts[0].segs.at(-1)).toEqual({ x: 300, y: 200 });
        expect(rs._weatherBolts[1].segs.length).toBeGreaterThan(5);
        expect(rs._weatherFlash).toBeGreaterThan(0);
        for (let i = 0; i < 30; i++) updateWeatherVisuals(rs, 1280, 800);
        expect(rs._weatherBolts).toHaveLength(0);
        expect(rs._weatherFlash).toBe(0);
    });

    // Sandstorm and heatwave have no rules of their own and used to reach the
    // DLC hook table, which the server doesn't have: the match crashed.
    for (const id of WEATHERS) {
        it(`${id} runs on the server, as first and as second weather`, () => {
            const ctx = createSmokeSession('fire');
            const rs = globalThis.runState;
            try {
                const w = { id, name: id, duration: 1200 };
                Object.assign(rs, { currentWeather: w, weatherDuration: 1000, currentWeather2: w, weatherDuration2: 1000 });
                tickN(ctx, 10);
                expect(rs.weatherDuration).toBeLessThan(1000);
            } finally {
                Object.assign(rs, { currentWeather: null, weatherDuration: 0, currentWeather2: null, weatherDuration2: 0 });
                ctx.teardown();
            }
        });
    }

    it('leaves no visuals behind on the server', () => {
        const ctx = createSmokeSession('fire');
        const rs = globalThis.runState;
        try {
            const type = globalThis.WEATHER_TYPES?.find(w => w.id === 'THUNDERSTORM') || { id: 'THUNDERSTORM', name: 'x', duration: 1200 };
            rs.currentWeather = type;
            rs.weatherDuration = type.duration - 200;
            const realRng = rs.rng;
            rs.rng = () => 0; // a strike every step
            try { tickN(ctx, 10); } finally { rs.rng = realRng; }
            expect(rs.currentWeather).toBe(type);
            expect(rs.weatherParticles).toHaveLength(0);
            expect(rs._weatherBolts).toHaveLength(0);
        } finally {
            rs.currentWeather = null; rs.weatherDuration = 0;
            ctx.teardown();
        }
    });
});

describe('biomes', () => {
    it('draw without reading the run\'s random numbers', () => {
        const biomes = loadBiomes();
        const ctx = createSmokeSession('fire');
        const rs = globalThis.runState, realRng = rs.rng;
        try {
            const arena = ctx.session._world.arena;
            rs.rng = () => { throw new Error('draw used the run\'s random numbers'); };
            for (const { id, biome } of biomes) {
                if (!biome.draw) continue;
                withGlobals({ ctx: recordingCtx().ctx }, () => {
                    expect(() => biome.draw(globalThis.ctx, arena), id).not.toThrow(/random numbers/);
                });
            }
        } finally { rs.rng = realRng; ctx.teardown(); }
    });
});

describe('standard enemies on the 2D canvas', () => {
    it('aim the sniper\'s laser at the hero', () => {
        const ctx = createSmokeSession('fire');
        try {
            const p = hostPlayer(ctx), sniper = spawnEnemyOfType(ctx, 'SNIPER');
            Object.assign(sniper, { x: 500, y: 500, isElite: false });
            Object.assign(p, { x: 800, y: 900 });
            const { ctx: base } = recordingCtx();
            let turned = 0;
            const lines = [];
            const c2d = new Proxy(base, { get: (t, k) => k === 'rotate' ? a => { turned += a; } : k === 'lineTo' ? (x, y) => lines.push(turned + Math.atan2(y, x)) : t[k] });
            withGlobals({ ctx: c2d, player: p }, () => sniper.draw());
            expect(lines.at(-1)).toBeCloseTo(Math.atan2(400, 300), 5);
        } finally { ctx.teardown(); }
    });
});

describe('drawing into another canvas', () => {
    it('swaps the global ctx for as long as the drawing takes, also when it throws', () => {
        const { GameContext } = require('../../GameContext.js');
        const page = GameContext.ctx, other = { name: 'other' };
        GameContext.drawInto(other, c => { expect(c).toBe(other); expect(GameContext.ctx).toBe(other); });
        expect(GameContext.ctx).toBe(page);
        expect(() => GameContext.drawInto(other, () => { throw new Error('broken art'); })).toThrow('broken art');
        expect(GameContext.ctx).toBe(page);
    });
});
