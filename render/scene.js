// scene.js — what the lighting needs to know about the world this frame: which
// things stand on the ground, what shines, what bends the air. Reads runState
// and changes nothing.
//
// Obstacles are blocks. Everything else that stands on the ground is a form:
// its shape comes from the form sheet (forms.js), so what is lit and what casts
// a shadow is what one sees.

import { createList } from './list.js';
import { createLights, PRIORITY } from './lights.js';
import { getProjectileColor, PROJ_FLAG } from '../core/systems/projectileSystem.js';
import { getPowerUpColor, powerUpBob } from '../core/systems/powerUpSystem.js';
import { getMemoryShardColor, memoryShardBob } from '../core/systems/memoryShardSystem.js';
import { goldDropBob } from '../core/systems/goldDropSystem.js';
import { isStandardEnemy } from '../core/systems/enemyArt.js';
import { viewNow } from '../core/viewClock.js';
import { enemyForm, FORMS } from './art.js';

export const WARP = { ring: 0, haze: 1, water: 2, hole: 3 };    // warp.frag
export const OBSTACLE_HEIGHT = 46;
const MAX_WAVES = 12;
const REACH = 420; // how far outside the picture things still matter: they block light
const SEEN = 130;  // … and how far they are visible themselves, or their shadow is
const MAX_LIVE = 24; // DLC enemies with a shape of their own; more get a plain disc

// Zones that shine: colour, strength, flicker.
const ZONE_LIGHT = {
    LAVA: ['#ff5a1e', 2.4, 0.15], STORM: ['#8fa8ff', 0.8, 0.5], MAGNET: ['#a050d0', 0.7, 0], DARK_ENERGY: ['#9b59b6', 1.1, 0.2],
    GLITCH: ['#00bcd4', 0.6, 0.4], TIME_RIFT: ['#f0c060', 0.9, 0.1], HEART_NEXUS: ['#ff5a8a', 0.9, 0.1],
    LIGHT_SHAFT: ['#ffe9a8', 1.2, 0], DREAM_POCKET: ['#a58cff', 0.8, 0.1], BLOOM_PATCH: ['#ff4a6a', 0.5, 0],
};

export function createScene() {
    const blocks = createList(256);    // x, y, half width, half height, 0, height, 0, 0
    const forms = createList(512, 12); // see form.vert
    const parts = createList(1536, 12); // sculpted, see rigs.js and ground.js
    const bodies = createList(384);    // x, y, radius: what blocks point lights, besides blocks
    const warps = createList(48);   // x, y, half width, half height, WARP kind, strength, progress, 0
    const lights = createLights();
    const waves = [];
    let area = null, sheet = null, live = 0;

    const near = (x, y, r, far) => x + r > area.left - far && x - r < area.right + far && y + r > area.top - far && y - r < area.bottom + far;
    const block = (x, y, w, h) => { if (near(x + w / 2, y + h / 2, Math.max(w, h) / 2, REACH)) blocks.add(x + w / 2, y + h / 2, w / 2, h / 2, 0, OBSTACLE_HEIGHT, 0, 0); };

    /** `shape`: a fixed form, or a function that draws the thing where it stands. */
    function stand(shape, x, y, radius, height, { gloss = 0.3, angle = 0, squeeze = 1, blocksLight = true } = {}) {
        if (blocksLight && near(x, y, radius, REACH)) bodies.add(x, y, radius, 0, 0, 0, 0, 0);
        if (!near(x, y, radius, SEEN)) return;
        const cell = typeof shape === 'function' && sheet.live(x, y, radius, shape) || sheet.fixed(shape.paint ? shape : FORMS.disc);
        const scale = cell.radius / radius;
        forms.add(x, y, cell.half / scale, angle, cell.x, cell.y, scale, squeeze, height, gloss, cell.painted ? 1 : 0, cell.radius);
    }

    /** `p`: a placed part, see rigs.js. */
    function sculpted(p) {
        const { cell } = p, half = cell.half * Math.max(Math.abs(p.sx), Math.abs(p.sy));
        if (p.opacity < 0.5 || p.rim) return; // see-through things have no shape the light could touch
        if (near(p.x, p.y, half, SEEN)) parts.add(p.x, p.y, half, p.angle, cell.x, cell.y, cell.scale / p.sy, p.sx / p.sy, p.height, cell.wide / cell.half, 2, cell.unit * Math.abs(p.sy));
    }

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

    function hero(p, main, rigs) {
        if (!p || p.isDead) return;
        if (rigs?.hasHero(p)) bodies.add(p.x, p.y, p.radius || 20, 0, 0, 0, 0, 0);
        else stand(() => p.draw(), p.x, p.y, p.radius || 20, 34);
        const color = p.isGolden ? '#f1c40f' : p.stats?.color || '#ffffff';
        lights.put(p.x, p.y, 80, 430, '#ffffff', main ? 0.4 : 0.25, { priority: PRIORITY.player, shadow: true });
        lights.put(p.x, p.y, 40, 260, color, 1.3, { priority: PRIORITY.player });
        const hole = p.activeBlackHole;
        if (hole?.active) warps.add(hole.x, hole.y, hole.radius * 2, hole.radius * 2, WARP.hole, 1, 0, 0);
    }

    // What nobody can see on the canvas must not show up as a shape either.
    const hidden = e => e._netHidden || e.isBurrowed || e.alpha < 0.5;

    function enemy(e, target, rigs) {
        if (hidden(e)) return;
        const r = e.radius || 20, height = Math.min(70, r * 1.5);
        if (rigs?.has(e)) { if (near(e.x, e.y, r, REACH)) bodies.add(e.x, e.y, r, 0, 0, 0, 0, 0); } else if (isStandardEnemy(e)) stand(enemyForm(e.sides), e.x, e.y, r, height, { gloss: 0.45, angle: Math.atan2(target.y - e.y, target.x - e.x) });
        else if (e.isBoss || live++ < MAX_LIVE) stand(() => (e._ghost && e.drawGhost ? e.drawGhost() : e.draw()), e.x, e.y, r, height);
        else stand(FORMS.disc, e.x, e.y, r, height);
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

    function pickups(rs, rigs) {
        const thing = (form, x, y, radius, color, intensity, look) => {
            stand(form, x, y, form.radius, 14, { blocksLight: false, ...look });
            lights.put(x, y, 25, radius, color, intensity);
        };
        const t = viewNow() / 1000;
        for (let i = 0; i < rs.goldDropCount; i++) {
            const tier = rs.goldDropTier[i], turned = Math.abs(Math.cos(rs.goldDropAngle[i]));
            thing(FORMS.coins[tier], rs.goldDropX[i], rs.goldDropY[i] + goldDropBob(rs, i, t), 70, '#f1c40f', 0.6 + 0.3 * tier, { gloss: 1, squeeze: Math.max(0.1, turned) });
        }
        for (let i = 0; i < rs.powerUpCount; i++) thing(FORMS.powerUps[rs.powerUpType[i]], rs.powerUpX[i], rs.powerUpY[i] + powerUpBob(rs, i), 130, getPowerUpColor(rs, i), 1.1, { gloss: 0.7 });
        for (let i = 0; i < rs.memoryShardCount; i++) thing(FORMS.shard, rs.memoryShardX[i], rs.memoryShardY[i] + memoryShardBob(), 150, getMemoryShardColor(rs, i), 1.3, { gloss: 0.9 });
        for (let i = 0; i < rs.cardDropCount; i++) thing(FORMS.card, rs.cardDropX[i], rs.cardDropY[i], 120, '#ffffff', 0.9, { gloss: 0.5, angle: rs.cardDropAngle[i] });
        for (let i = 0; i < rs.holyMaskCount; i++) thing(FORMS.masks[rs.holyMaskIsTrueGolden[i] ? 1 : 0], rs.holyMaskX[i], rs.holyMaskY[i], 150, '#ffd866', rs.holyMaskIsTrueGolden[i] ? 1.6 : 0.9, { gloss: 0.9 });
        for (let i = 0; i < rs.companionCount; i++) if (rs.companionActive[i] && !rigs?.hasHero({ type: rs.companionType[i] })) stand(FORMS.companion, rs.companionX[i], rs.companionY[i], FORMS.companion.radius, 24, { gloss: 0.6 });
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
        blocks, forms, parts, bodies, warps, lights,

        /** A ring that runs outwards through the picture. `ttl` in milliseconds. */
        wave({ x, y, radius = 220, strength = 1, ttl = 450 }) {
            if (waves.length === MAX_WAVES) waves.shift();
            waves.push({ x, y, radius, strength, ttl, born: viewNow() });
        },

        /**
         * Collect the world inside `visible` (world units), shapes from `from` (forms.js).
         * `rigs`: the characters made of parts, placed when they were drawn.
         * `only`: a cinematic that draws the arena and at most one character.
         */
        collect(rs, { arena, enemies, projectiles }, visible, from, rigs, { only, calm = false } = {}) {
            area = visible; sheet = from; live = 0;
            blocks.count = forms.count = parts.count = bodies.count = warps.count = 0;
            lights.begin();
            sheet.begin();
            ground(arena);
            for (let i = 0; i < rigs.count; i++) sculpted(rigs.placed[i]);
            if (only !== undefined) {
                if (only) enemy(only, rs.player, rigs);
            } else {
                pickups(rs, rigs);
                for (let i = 0; i < enemies.length; i++) enemy(enemies[i], rs.player, rigs);
                hero(rs.player, true, rigs);
                hero(rs.player2, true, rigs);
                for (const p of globalThis.additionalPlayers || []) hero(p, false, rigs);
                shots(rs, projectiles);
                const goal = rs.currentObjective;
                const sapling = goal?.state === 'ACTIVE' && goal.data?.sapling;
                if (sapling) {
                    stand(FORMS.disc, sapling.x, sapling.y, sapling.radius, 30);
                    lights.put(sapling.x, sapling.y, 40, 200, '#2ecc71', 1.8, { flicker: 0.05 });
                }
            }
            air(rs, calm);
            sheet.finish();
        },
    };
}
