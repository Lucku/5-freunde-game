// GoldDrop ECS system. Replaces `class GoldDrop`
// Entities/GoldDrop.js with component arrays on runState. No magnet pull
// behavior despite the legacy "Golden Magnet" comment in the pickup loop —
// pickup is plain pickup-range collision against `player.pickupRange`.
//
// Storage layout per tasks/ecs-design.md (dense head + swap-with-last):
//   runState.goldDropX        : Float32Array
//   runState.goldDropY        : Float32Array
//   runState.goldDropValue    : Uint8Array       // 5..14 currency value
//   runState.goldDropTier     : Uint8Array       // 0|1|2 visual tier
//   runState.goldDropAngle    : Float32Array     // per-slot spin animation
//   runState.goldDropBobOffset: Float32Array     // per-slot bob phase
//   runState.goldDropCount    : number

import { cachedRadial } from '../../Utils.js';
import { viewNow } from '../viewClock.js';

export const MAX_GOLDDROPS = 128;
export const GOLDDROP_RADIUS = 10;

export function initGoldDrops(rs) {
    rs.goldDropX         = new Float32Array(MAX_GOLDDROPS);
    rs.goldDropY         = new Float32Array(MAX_GOLDDROPS);
    rs.goldDropValue     = new Uint8Array(MAX_GOLDDROPS);
    rs.goldDropTier      = new Uint8Array(MAX_GOLDDROPS);
    rs.goldDropAngle     = new Float32Array(MAX_GOLDDROPS);
    rs.goldDropBobOffset = new Float32Array(MAX_GOLDDROPS);
    // Stable id per drop + a change counter: the online server ships the set
    // (by id) only when it changed.
    rs.goldDropId        = new Int32Array(MAX_GOLDDROPS);
    rs.goldDropNextId    = 1;
    rs.goldDropVersion   = 0;
    rs.goldDropCount     = 0;
}

export function spawnGoldDrop(rs, x, y) {
    const i = rs.goldDropCount;
    if (i >= MAX_GOLDDROPS) return -1;
    // Value is economy (feeds gainGold / totalGold) → seeded RNG so daily/weekly
    // and online co-op agree. Spin/bob phases stay Math.random (cosmetic only).
    const value = Math.floor(rs.rng() * 10) + 5;
    rs.goldDropX[i]         = x;
    rs.goldDropY[i]         = y;
    rs.goldDropValue[i]     = value;
    rs.goldDropTier[i]      = value >= 12 ? 2 : value >= 8 ? 1 : 0;
    rs.goldDropAngle[i]     = Math.random() * Math.PI * 2;
    rs.goldDropBobOffset[i] = Math.random() * Math.PI * 2;
    rs.goldDropId[i]        = rs.goldDropNextId++;
    rs.goldDropCount        = i + 1;
    rs.goldDropVersion++;
    return i;
}

export function killGoldDrop(rs, i) {
    const last = rs.goldDropCount - 1;
    if (i !== last) {
        rs.goldDropX[i]         = rs.goldDropX[last];
        rs.goldDropY[i]         = rs.goldDropY[last];
        rs.goldDropValue[i]     = rs.goldDropValue[last];
        rs.goldDropTier[i]      = rs.goldDropTier[last];
        rs.goldDropAngle[i]     = rs.goldDropAngle[last];
        rs.goldDropBobOffset[i] = rs.goldDropBobOffset[last];
        rs.goldDropId[i]        = rs.goldDropId[last];
    }
    rs.goldDropCount = last;
    rs.goldDropVersion++;
}

export function clearGoldDrops(rs) {
    rs.goldDropCount = 0;
    rs.goldDropVersion++;
}

// Online client: mirror the server's drops — `list` = [[id, x, y, value], …] —
// except ids in `skip` (picked up here, server not caught up yet).
export function syncGoldDrops(rs, list, skip) {
    let n = 0;
    for (const e of list) {
        if (n >= MAX_GOLDDROPS) break;
        if (skip && skip.has(e[0])) continue;
        const value = e[3];
        rs.goldDropId[n]        = e[0];
        rs.goldDropX[n]         = e[1];
        rs.goldDropY[n]         = e[2];
        rs.goldDropValue[n]     = value;
        rs.goldDropTier[n]      = value >= 12 ? 2 : value >= 8 ? 1 : 0;
        rs.goldDropBobOffset[n] = (e[0] * 1.3) % (Math.PI * 2); // stable per id
        n++;
    }
    rs.goldDropCount = n;
}

// Per-tier color palettes (lifted from the original GoldDrop.draw).
const _RIM    = ['#b8860b', '#d4a017', '#e8c84a'];
const _FACE   = ['#d4a017', '#f0c330', '#ffd85e'];
const _SHINE  = ['rgba(255,240,160,0.55)', 'rgba(255,248,180,0.65)', 'rgba(255,255,200,0.75)'];
const _GLOW   = ['rgba(210,160,20,0.25)', 'rgba(240,195,30,0.3)', 'rgba(255,220,60,0.35)'];

/** Spin the coins (one step). */
export function updateGoldDrops(rs) {
    for (let i = 0; i < rs.goldDropCount; i++) rs.goldDropAngle[i] += 0.04;
}

const _radius = tier => 9 + tier * 2;

/** Half the side of the square a coin of each tier fits in. */
export const COIN_BOX = [0, 1, 2].map(tier => _radius(tier) * 2);

/** How far drop `i` floats up or down at time `t` (seconds). */
export const goldDropBob = (rs, i, t) => Math.sin(t * 2.5 + rs.goldDropBobOffset[i]) * 3;

/** One coin around the origin; `scaleX` 1 = facing us, 0 = edge on. */
export function drawCoin(ctx, tier, scaleX) {
    const coinR = _radius(tier);
    const rimColor   = _RIM[tier];
    const faceColor  = _FACE[tier];
    const shineColor = _SHINE[tier];
    const glowColor  = _GLOW[tier];

    // Outer glow — keyed per tier (3 variants).
    ctx.fillStyle = cachedRadial(ctx, `goldDrop:glow:t${tier}`, coinR * 0.3, coinR * 2, [
        [0, glowColor],
        [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(0, 0, coinR * 2, coinR * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coin rim
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.ellipse(0, 2, coinR * scaleX + 1, coinR + 1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coin face
    const faceGrad = ctx.createRadialGradient(-coinR * scaleX * 0.25, -coinR * 0.3, 1, 0, 0, coinR);
    faceGrad.addColorStop(0, shineColor.replace(/[\d.]+\)$/, '0.9)'));
    faceGrad.addColorStop(0.35, faceColor);
    faceGrad.addColorStop(1, rimColor);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, coinR * scaleX, coinR, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner ring detail
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, coinR * scaleX * 0.7, coinR * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Specular highlight
    if (scaleX > 0.15) {
        const hx = -coinR * scaleX * 0.3;
        const hy = -coinR * 0.35;
        const shine = ctx.createRadialGradient(hx, hy, 0, hx, hy, coinR * scaleX * 0.55);
        shine.addColorStop(0, shineColor);
        shine.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = shine;
        ctx.beginPath();
        ctx.ellipse(0, 0, coinR * scaleX, coinR, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Center symbol
    if (scaleX > 0.3) {
        ctx.globalAlpha = scaleX;
        ctx.fillStyle = rimColor;
        ctx.font = `bold ${7 + tier * 2}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.save();
        ctx.scale(scaleX, 1);
        ctx.fillText('✦', 0, 0);
        ctx.restore();
        ctx.globalAlpha = 1;
    }
}

export function drawGoldDrops(ctx, rs) {
    const t = viewNow() / 1000;
    for (let i = 0; i < rs.goldDropCount; i++) {
        ctx.save();
        ctx.translate(rs.goldDropX[i], rs.goldDropY[i] + goldDropBob(rs, i, t));
        drawCoin(ctx, rs.goldDropTier[i], Math.abs(Math.cos(rs.goldDropAngle[i])));
        ctx.restore();
    }
}
