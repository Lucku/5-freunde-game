// scene.js — what the lighting needs to know about the world this frame: which
// things stand on the ground, what shines, what bends the air. Reads runState
// and changes nothing. Knows nothing about the GPU.
//
// Until art carries its own relief (Phase 3) everything is a simple stand-in:
// obstacles are blocks, characters are domes.

import { createList } from './list.js';
import { createLights, PRIORITY } from './lights.js';
import { getProjectileColor, PROJ_FLAG } from '../core/systems/projectileSystem.js';
import { getPowerUpColor } from '../core/systems/powerUpSystem.js';
import { getMemoryShardColor } from '../core/systems/memoryShardSystem.js';
import { viewNow } from '../core/viewClock.js';

export const KIND = { shadow: 0, character: 0.5, obstacle: 1 }; // relief.frag
export const WARP = { ring: 0, haze: 1, water: 2, hole: 3 };    // warp.frag
export const OBSTACLE_HEIGHT = 46;
const MAX_WAVES = 12;
const REACH = 420; // how far outside the picture things still matter: their light and shadow

// Zones that shine: colour, strength, flicker.
const ZONE_LIGHT = {
    LAVA: ['#ff5a1e', 2.4, 0.15], STORM: ['#8fa8ff', 0.8, 0.5], MAGNET: ['#a050d0', 0.7, 0], DARK_ENERGY: ['#9b59b6', 1.1, 0.2],
    GLITCH: ['#00bcd4', 0.6, 0.4], TIME_RIFT: ['#f0c060', 0.9, 0.1], HEART_NEXUS: ['#ff5a8a', 0.9, 0.1],
    LIGHT_SHAFT: ['#ffe9a8', 1.2, 0], DREAM_POCKET: ['#a58cff', 0.8, 0.1], BLOOM_PATCH: ['#ff4a6a', 0.5, 0],
};

export function createScene() {
    const shapes = createList(512); // x, y, half width, half height, corner radius, height, kind, 0
    const warps = createList(48);   // x, y, half width, half height, WARP kind, strength, progress, 0
    const lights = createLights();
    const waves = [];
    let area = null;

    const near = (x, y, r) => x + r > area.left - REACH && x - r < area.right + REACH && y + r > area.top - REACH && y - r < area.bottom + REACH;
    const block = (x, y, w, h) => { if (near(x + w / 2, y + h / 2, Math.max(w, h) / 2)) shapes.add(x + w / 2, y + h / 2, w / 2, h / 2, 0, OBSTACLE_HEIGHT, KIND.obstacle, 0); };
    const round = (x, y, r, height, kind) => { if (near(x, y, r)) shapes.add(x, y, 0, 0, r, height, kind, 0); };

    function ground(arena) {
        for (const o of arena.obstacles) if (o.solid !== false) block(o.x, o.y, o.w, o.h);
        for (const z of arena.biomeZones) {
            if (z.depleted) continue;
            const x = z.x + z.w / 2, y = z.y + z.h / 2, shine = ZONE_LIGHT[z.type];
            if (shine) lights.put(x, y, 50, Math.hypot(z.w, z.h) * 0.8, shine[0], shine[1], { flicker: shine[2] });
            if (z.type === 'LAVA') warps.add(x, y, z.w / 2, z.h / 2, WARP.haze, 1, 0, 0);
            if (z.type === 'WATER') warps.add(x, y, z.w / 2, z.h / 2, WARP.water, 1, 0, 0);
        }
        for (const t of arena.traps) {
            const x = t.x + t.w / 2, y = t.y + t.h / 2;
            if (t.type === 'LASER_BEAM') {
                for (const d of [60, 130, 200]) lights.put(x + Math.cos(t.angle) * d, y + Math.sin(t.angle) * d, 24, 130, '#ff4030', 2.6, { priority: PRIORITY.danger });
            } else if (t.type === 'TELEPORTER' && t.active) lights.put(x, y, 30, 190, '#00d2ff', 2.2, { flicker: 0.1 });
        }
    }

    function hero(p, main) {
        if (!p || p.isDead) return;
        round(p.x, p.y, p.radius || 20, 34, KIND.character);
        const color = p.isGolden ? '#f1c40f' : p.stats?.color || '#ffffff';
        lights.put(p.x, p.y, 80, 430, '#ffffff', main ? 0.4 : 0.25, { priority: PRIORITY.player, shadow: true });
        lights.put(p.x, p.y, 40, 260, color, 1.3, { priority: PRIORITY.player });
        const hole = p.activeBlackHole;
        if (hole?.active) warps.add(hole.x, hole.y, hole.radius * 2, hole.radius * 2, WARP.hole, 1, 0, 0);
    }

    // What nobody can see on the canvas must not show up as a shape either.
    const hidden = e => e._netHidden || e.isBurrowed || e.alpha < 0.5;

    function enemy(e) {
        if (hidden(e)) return;
        const r = e.radius || 20;
        round(e.x, e.y, r, Math.min(70, r * 1.5), KIND.character);
        if (e.isBoss) lights.put(e.x, e.y, 90, 260 + r * 4, e.color || '#ffffff', 1.6, { priority: PRIORITY.boss, shadow: true });
        else if (e.isElite) lights.put(e.x, e.y, 30, 150, e.color || '#ffffff', 1.4);
    }

    function shots(rs, projectiles) {
        for (let i = 0; i < projectiles.length; i++) {
            const p = projectiles[i];
            if (p._netHidden || p._netTwin) continue;
            const enemyShot = (rs.projectileFlags[i] & PROJ_FLAG.IS_ENEMY) !== 0;
            lights.put(rs.projectileX[i], rs.projectileY[i], 22, Math.min(200, 80 + rs.projectileRadius[i] * 5), getProjectileColor(rs, i), 2.2,
                { priority: enemyShot ? PRIORITY.danger : PRIORITY.spell });
        }
        for (const m of rs.meleeAttacks || []) {
            lights.put(m.x + Math.cos(m.angle) * m.radius * 0.5, m.y + Math.sin(m.angle) * m.radius * 0.5, 35, m.radius * 1.8, m.color, 2.5 * m.life / m.maxLife, { priority: PRIORITY.spell });
        }
    }

    function pickups(rs) {
        const thing = (x, y, radius, color, intensity) => {
            round(x, y, 9, 10, KIND.shadow);
            lights.put(x, y, 25, radius, color, intensity);
        };
        for (let i = 0; i < rs.goldDropCount; i++) thing(rs.goldDropX[i], rs.goldDropY[i], 70, '#f1c40f', 0.6 + 0.3 * rs.goldDropTier[i]);
        for (let i = 0; i < rs.powerUpCount; i++) thing(rs.powerUpX[i], rs.powerUpY[i], 130, getPowerUpColor(rs, i), 1.1);
        for (let i = 0; i < rs.memoryShardCount; i++) thing(rs.memoryShardX[i], rs.memoryShardY[i], 150, getMemoryShardColor(rs, i), 1.3);
        for (let i = 0; i < rs.cardDropCount; i++) thing(rs.cardDropX[i], rs.cardDropY[i], 120, '#ffffff', 0.9);
        for (let i = 0; i < rs.holyMaskCount; i++) thing(rs.holyMaskX[i], rs.holyMaskY[i], 150, '#ffd866', rs.holyMaskIsTrueGolden[i] ? 1.6 : 0.9);
        for (let i = 0; i < rs.companionCount; i++) round(rs.companionX[i], rs.companionY[i], 10, 24, KIND.character);
    }

    function air(rs, calm) {
        const now = viewNow();
        for (let i = waves.length - 1; i >= 0; i--) {
            const w = waves[i], progress = (now - w.born) / w.ttl;
            if (progress >= 1 || progress < 0) { waves.splice(i, 1); continue; }
            warps.add(w.x, w.y, w.radius, w.radius, WARP.ring, w.strength, progress, 0);
        }
        if (rs.currentWeather?.id === 'HEATWAVE') {
            warps.add((area.left + area.right) / 2, (area.top + area.bottom) / 2, (area.right - area.left) / 2, (area.bottom - area.top) / 2, WARP.haze, 0.5, 0, 0);
        }
        if (calm) warps.count = 0;
    }

    return {
        shapes, warps, lights,

        /** A ring that runs outwards through the picture. `ttl` in milliseconds. */
        wave({ x, y, radius = 220, strength = 1, ttl = 450 }) {
            if (waves.length === MAX_WAVES) waves.shift();
            waves.push({ x, y, radius, strength, ttl, born: viewNow() });
        },

        /**
         * Collect the world inside `visible` (world units).
         * `only`: a cinematic that draws the arena and at most one character.
         */
        collect(rs, { arena, enemies, projectiles }, visible, { only, calm = false } = {}) {
            area = visible;
            shapes.count = warps.count = 0;
            lights.begin();
            ground(arena);
            if (only !== undefined) {
                if (only) enemy(only);
            } else {
                pickups(rs);
                for (let i = 0; i < enemies.length; i++) enemy(enemies[i]);
                hero(rs.player, true);
                hero(rs.player2, true);
                for (const p of globalThis.additionalPlayers || []) hero(p, false);
                shots(rs, projectiles);
                const goal = rs.currentObjective;
                if (goal?.state === 'ACTIVE' && goal.data?.sapling) lights.put(goal.data.sapling.x, goal.data.sapling.y, 40, 200, '#2ecc71', 1.8, { flicker: 0.05 });
            }
            air(rs, calm);
        },
    };
}
