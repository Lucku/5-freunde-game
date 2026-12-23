// What the standard enemy looks like, for both renderers: Canvas 2D paints it
// every frame (Enemy.draw), the GPU renderer once per picture (render/sprites.js).
// Loaded by the server too; touches a canvas only when called.

import { shadeColor } from '../../Utils.js';

/** Does a DLC paint this type itself? */
export const hasOwnArt = subType => typeof globalThis.ENEMY_LOGIC?.[subType]?.draw === 'function';

/** An enemy from the entity table that looks like the drawings below. Bosses and DLC classes are objects of their own. */
export const isStandardEnemy = e => typeof e._slotIdx === 'function' && !hasOwnArt(e.subType);

/** Path of the body: a circle, or a polygon with a corner pointing right. */
export function enemyOutline(ctx, sides, r) {
    ctx.beginPath();
    if (sides === 0) ctx.arc(0, 0, r, 0, Math.PI * 2);
    else for (let i = 0; i < sides; i++) ctx.lineTo(r * Math.cos(i * 2 * Math.PI / sides), r * Math.sin(i * 2 * Math.PI / sides));
    ctx.closePath();
}

/** Colours of the body. `lean`: how far the bright spot sits off the middle; 0 when real light falls on it. */
export function enemyGradient(ctx, color, r, lean = 0.28) {
    const g = ctx.createRadialGradient(-r * lean, -r * lean, r * 0.04, 0, 0, r);
    g.addColorStop(0,    shadeColor(color, +55));
    g.addColorStop(0.50, color);
    g.addColorStop(1,    shadeColor(color, -60));
    return g;
}

/** Glowing eye slits, angled inward. The enemy looks to the right. */
export function drawEnemyEyes(ctx, r, color = '#ff4400') {
    ctx.save();
    ctx.shadowColor = '#ff2200';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(r * 0.20, side * r * 0.12); ctx.lineTo(r * 0.48, side * r * 0.30); ctx.stroke();
    }
    ctx.restore();
}

export function drawEnemyBody(ctx, fill, sides, r) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    enemyOutline(ctx, sides, r);
    ctx.fill();
    ctx.stroke();
    drawEnemyEyes(ctx, r);
}
