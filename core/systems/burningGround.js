// Burning ground: what Inferno (Fire Rune III) and critical dice (Hot Streak)
// leave behind. Whoever stands in it catches fire. Every player keeps a list of
// their own in `player.fires`; Player.update and Player.draw run it.
import { burn } from './statusEffects.js';

const CHECK_FRAMES = 10;
const BURN_FRAMES = 180;

export const lightFire = (owner, x, y, radius, life) => { owner.fires.push({ x, y, radius, life }); };

export function tickFires(owner) {
    const fires = owner.fires;
    for (let i = fires.length - 1; i >= 0; i--) {
        const f = fires[i];
        if (f.life % CHECK_FRAMES === 0) {
            enemies.forEach(e => {
                if (Math.hypot(e.x - f.x, e.y - f.y) < f.radius + (e.radius || 0)) burn(e, BURN_FRAMES, owner);
            });
        }
        if (--f.life <= 0) fires.splice(i, 1);
    }
}

export function drawFires(ctx, fires) {
    for (const f of fires) {
        const a = Math.min(1, f.life / 30), r = f.radius * (0.8 + 0.2 * Math.sin(f.life * 0.4 + f.x));
        const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
        grad.addColorStop(0, `rgba(255, 210, 90, ${a * 0.8})`);
        grad.addColorStop(0.5, `rgba(231, 76, 60, ${a * 0.45})`);
        grad.addColorStop(1, 'rgba(231, 76, 60, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.fill();
    }
}
