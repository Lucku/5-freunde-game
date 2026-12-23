// art.js — shapes of the things whose look never changes, for the form sheet
// (render/forms.js). `radius` in world units. `painted`: a height map (red =
// height, green = gloss, blue = glow) instead of the drawing itself.

import { drawEnemyEyes, enemyOutline } from '../core/systems/enemyArt.js';
import { COIN_BOX } from '../core/systems/goldDropSystem.js';
import { drawPowerUp, POWERUP_RADIUS, POWERUP_TYPES } from '../core/systems/powerUpSystem.js';
import { drawMemoryShard } from '../core/systems/memoryShardSystem.js';
import { drawCard } from '../core/systems/cardDropSystem.js';
import { drawHolyMask } from '../core/systems/holyMaskSystem.js';
import { drawCompanionBody, COMPANION_RADIUS } from '../core/systems/companionSystem.js';

const level = (height, gloss = 255, glow = 0) => `rgb(${height},${gloss},${glow})`;

function slopes(gradient, stops) {
    for (const [at, height] of stops) gradient.addColorStop(at, level(height));
    return gradient;
}

const ENEMY_RADIUS = 20;

// A round enemy is a dome, one with corners a cut stone with a flat top.
function paintEnemy(ctx, sides) {
    const r = ENEMY_RADIUS;
    enemyOutline(ctx, sides, r);
    if (sides === 0) {
        ctx.fillStyle = slopes(ctx.createRadialGradient(0, 0, 0, 0, 0, r), [[0, 240], [0.35, 228], [0.7, 170], [0.9, 90], [1, 30]]);
        ctx.fill();
    } else {
        ctx.fillStyle = level(120);
        ctx.fill();
        const flat = r * Math.cos(Math.PI / sides); // middle of an edge
        for (let i = 0; i < sides; i++) {
            const a = i * 2 * Math.PI / sides, b = a + 2 * Math.PI / sides, m = a + Math.PI / sides;
            ctx.fillStyle = slopes(ctx.createLinearGradient(0, 0, Math.cos(m) * flat, Math.sin(m) * flat), [[0, 235], [0.5, 220], [1, 40]]);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r);
            ctx.closePath(); ctx.fill();
        }
    }
    drawEnemyEyes(ctx, r, level(190, 255, 255));
}

function paintCoin(ctx, r) {
    const disc = (radius, height) => { ctx.fillStyle = level(height); ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill(); };
    disc(r, 110); disc(r * 0.92, 235); disc(r * 0.74, 150);
    ctx.fillStyle = level(235);
    ctx.font = `bold ${r}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 0);
}

const enemies = [];
export const enemyForm = sides => enemies[sides] ||= { radius: ENEMY_RADIUS, painted: true, paint: ctx => paintEnemy(ctx, sides) };

export const FORMS = {
    disc: { radius: 20, paint(ctx) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); } },
    coins: COIN_BOX.map(box => ({ radius: box / 2, painted: true, paint: ctx => paintCoin(ctx, box / 2) })),
    powerUps: POWERUP_TYPES.map((_, type) => ({ radius: POWERUP_RADIUS, paint: ctx => drawPowerUp(ctx, type) })),
    shard: { radius: 13, paint: ctx => drawMemoryShard(ctx, '#888') },
    card: { radius: 14, paint: ctx => drawCard(ctx, '#888') },
    masks: [false, true].map(golden => ({ radius: 20, paint: ctx => drawHolyMask(ctx, golden, 0) })),
    companion: { radius: COMPANION_RADIUS, paint: ctx => drawCompanionBody(ctx, '#888') },
};
