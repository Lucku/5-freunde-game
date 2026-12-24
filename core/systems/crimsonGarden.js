// Crimson Gardens: Thorn's blood rose and the smaller ones a Thornstorm
// (Thorn + Air rune) leaves behind. Every pulse adds a Bleed stack and a bit of
// damage to the enemies inside; its owner heals for part of it.
import { runState } from '../../RunState.js';
import { applyBleed, harm, hasRune, playersInPlay, reveal, revelationAt, runeHolder } from './statusEffects.js';

const PULSE_FRAMES = 30;

export const createGarden = (x, y, radius, life, healing = 1) => ({ x, y, radius, life, maxLife: life, pulseTimer: 0, healing });

/** One step. Returns false once the garden has withered. */
export function tickGarden(owner, g) {
    g.life--;
    if (++g.pulseTimer >= PULSE_FRAMES) {
        g.pulseTimer = 0;
        // Crowned Garden: a garden centred inside Revelation reveals what enters it
        const crowned = runeHolder('cv_ror_lit_thr') && revelationAt(g.x, g.y);
        const dmg = (owner.bleedDpsPerStack || 4) * (owner.bleedDmgMult || 1) * 0.5 * (owner.damageMultiplier || 1);
        let dealt = 0;
        enemies.forEach(e => {
            if (e.hp <= 0 || Math.hypot(e.x - g.x, e.y - g.y) >= g.radius) return;
            if (owner._thornApplyBleed) owner._thornApplyBleed(e);
            else applyBleed(e, owner);
            if (crowned) reveal(e, 180);
            harm(e, dmg, owner);
            dealt += dmg;
        });
        // Carnivorous Bloom: 75 % of the damage instead of 50 %
        const share = (hasRune(owner, 'cv_ror_thr_plant') ? 0.75 : 0.5) * g.healing;
        if (dealt > 0) owner.hp = Math.min(owner.maxHp || owner.hp, owner.hp + dealt * share);
    }
    return g.life > 0;
}

/** Is this point inside anyone's garden? */
export function insideGarden(x, y) {
    return playersInPlay().some(p => [p.bloodRose, ...(p.stormGardens || [])]
        .some(g => g && Math.hypot(x - g.x, y - g.y) < g.radius));
}

export function drawGarden(ctx, g) {
    const f = runState.frame, pulse = 0.7 + 0.3 * Math.sin(f * 0.2);
    const bloom = Math.min(1, g.radius / 250);
    ctx.save();
    ctx.translate(g.x, g.y);
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, g.radius);
    grad.addColorStop(0,   `rgba(139, 26, 26, ${0.45 * pulse})`);
    grad.addColorStop(0.5, `rgba(80, 12, 12, ${0.25 * pulse})`);
    grad.addColorStop(1,   'rgba(50, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(f * 0.01);
    ctx.scale(bloom, bloom);
    ctx.fillStyle = `rgba(192, 57, 43, ${0.7 * pulse})`;
    for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(0, -14, 8, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.fillStyle = '#1a0606';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
