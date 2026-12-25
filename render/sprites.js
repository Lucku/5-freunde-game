// sprites.js — collects the frame's sprites into one buffer, straight from the
// entity tables on runState. Sprites are drawn in the order they are added.

import { drawCoin, COIN_BOX, goldDropBob } from '../core/systems/goldDropSystem.js';
import { drawDot, DOT_SIZE, particleColor } from '../core/systems/particleSystem.js';
import { CRIT_PULSE, drawOutlinedText, floatingTextFont, floatingTextLook } from '../core/systems/floatingTextSystem.js';
import { drawEnemyBody, enemyGradient, enemyOutline, hasOwnArt } from '../core/systems/enemyArt.js';
import { ENEMY_FLAG, getEnemyPaletteColor, getEnemySubType } from '../core/systems/enemySystem.js';
import { viewNow } from '../core/viewClock.js';
import { rgba } from './color.js';

const BYTES = 40; // rect 4×f32, uv 4×u16, tint 4×u8, angle f32, cover 4×u8, sheet f32
const COIN_FRAMES = 40; // over a quarter turn: one simulation step each
const TEXT_PAD = 8; // room for the outline

const RADIUS_STEP = 4; // enemies are painted in sizes this far apart and scaled a little

const WHITE = [255, 255, 255, 255];
const turn = Math.PI * 2;

/** `forge`: null when the GPU cannot sculpt. */
export function createSprites(device, atlas, forge) {
    const { gl } = device;
    let capacity = 1024;
    let data = new ArrayBuffer(capacity * BYTES);
    let f32 = new Float32Array(data), u16 = new Uint16Array(data), u8 = new Uint8Array(data);
    let count = 0;

    const vao = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const attribute = (index, size, type, normalized, offset) => {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, size, type, normalized, BYTES, offset);
        gl.vertexAttribDivisor(index, 1);
    };
    attribute(0, 4, gl.FLOAT, false, 0);
    attribute(1, 4, gl.UNSIGNED_SHORT, true, 16);
    attribute(2, 4, gl.UNSIGNED_BYTE, true, 24);
    attribute(3, 1, gl.FLOAT, false, 28);
    attribute(4, 4, gl.UNSIGNED_BYTE, true, 32);
    attribute(5, 1, gl.FLOAT, false, 36);
    gl.bindVertexArray(null);

    function grow() {
        capacity *= 2;
        const bigger = new ArrayBuffer(capacity * BYTES);
        new Uint8Array(bigger).set(u8);
        data = bigger;
        f32 = new Float32Array(data); u16 = new Uint16Array(data); u8 = new Uint8Array(data);
    }

    /** A picture with its top left at (x, y), turned around its centre. */
    function add(pic, x, y, color, opacity, scaleX = 1, scaleY = 1, angle = 0) {
        if (!pic) return;
        if (count === capacity) grow();
        const f = count * 10, s = count * 20 + 8, b = count * 40 + 24;
        f32[f] = x + pic.x * scaleX;
        f32[f + 1] = y + pic.y * scaleY;
        f32[f + 2] = pic.w * scaleX;
        f32[f + 3] = pic.h * scaleY;
        u16[s] = pic.u0; u16[s + 1] = pic.v0; u16[s + 2] = pic.u1; u16[s + 3] = pic.v1;
        u8[b] = color[0]; u8[b + 1] = color[1]; u8[b + 2] = color[2];
        u8[b + 3] = Math.max(0, Math.min(1, opacity)) * color[3];
        f32[f + 7] = angle;
        u8[b + 11] = 0; f32[f + 9] = 0;
        count++;
    }

    /** A sculpted part where a rig placed it, `p.tint` covering it by `p.amount`. */
    function part(p) {
        if (count === capacity) grow();
        const { cell } = p, f = count * 10, s = count * 20 + 8, b = count * 40 + 24, w = cell.wide * 2 * p.sx, h = cell.half * 2 * p.sy;
        f32[f] = p.x - w / 2; f32[f + 1] = p.y - h / 2; f32[f + 2] = w; f32[f + 3] = h;
        u16[s] = cell.u0; u16[s + 1] = cell.v0; u16[s + 2] = cell.u1; u16[s + 3] = cell.v1;
        u8[b] = u8[b + 1] = u8[b + 2] = 255;
        u8[b + 3] = Math.max(0, Math.min(1, p.opacity)) * 255;
        f32[f + 7] = p.angle;
        if (p.tint) { u8[b + 8] = p.tint[0]; u8[b + 9] = p.tint[1]; u8[b + 10] = p.tint[2]; }
        u8[b + 11] = p.tint ? p.amount * 255 : 0;
        f32[f + 9] = 1;
        count++;
    }

    function coin(tier, frame) {
        const key = `coin${tier}:${frame}`, box = COIN_BOX[tier];
        return atlas.get(key) || atlas.add(key, box * 2, box * 2, c => {
            c.translate(box, box);
            drawCoin(c, tier, Math.cos(frame / (COIN_FRAMES - 1) * Math.PI / 2));
        });
    }

    const dot = () => atlas.get('dot') || atlas.add('dot', DOT_SIZE, DOT_SIZE, c => drawDot(c, '#fff'));

    // Black outline, white letters: one picture takes every colour.
    function text(string, size, outline) {
        const key = `text${outline}:${size}:${string}`;
        const known = atlas.get(key);
        if (known) return known;
        atlas.ctx.font = floatingTextFont(size);
        const width = atlas.ctx.measureText(string).width;
        return atlas.add(key, width + 2 * TEXT_PAD, size * 1.35 + 2 * TEXT_PAD, c => {
            drawOutlinedText(c, string, TEXT_PAD, TEXT_PAD + size, size, '#fff', outline);
        });
    }

    // Pictures around their own middle: `half` = half the size.
    const centred = (key, half, draw) => atlas.get(key) || atlas.add(key, half * 2, half * 2, c => { c.translate(half, half); draw(c); });
    const place = (pic, half, x, y, color, opacity, scaleX = 1, scaleY = scaleX, angle = 0) => add(pic, x - half * scaleX, y - half * scaleY, color, opacity, scaleX, scaleY, angle);

    // White, to be tinted. `dashed` rings turn with nothing and keep their dash length.
    const ring = (x, y, radius, width, color, opacity, dashed = false) => {
        const r = Math.ceil(radius / 8) * 8, half = r + width;
        place(centred(`ring${r}:${width}:${dashed}`, half, c => {
            c.strokeStyle = '#fff'; c.lineWidth = width;
            if (dashed) c.setLineDash([5, 5]);
            c.beginPath(); c.arc(0, 0, r, 0, turn); c.stroke();
        }), half, x, y, color, opacity, radius / r);
    };
    const bar = (x, y, length, width, color, opacity, angle) => place(centred('bar', 4, c => { c.fillStyle = '#fff'; c.fillRect(-4, -4, 8, 8); }), 4, x, y, color, opacity, length / 8, width / 8, angle);

    /** A standard enemy, as Enemy.draw paints it. `lit`: real light falls on it. */
    function enemy(rs, i, target, lit, rigs) {
        if (rigs?.hasType(getEnemySubType(rs, i))) { parts(rigs.enemy(rs, i), rigs); return; }
        const x = rs.enemyX[i], y = rs.enemyY[i], r = rs.enemyRadius[i], sides = rs.enemySides[i], alpha = rs.enemyAlpha[i];
        const elite = (rs.enemyFlags[i] & ENEMY_FLAG.IS_ELITE) && rs.enemyEliteType[i];
        if (elite) {
            ring(x, y, r + 10, 3, rgba(elite.color), 1, true);
            place(centred('crown', 16, c => { c.font = '20px Arial'; c.textAlign = 'center'; c.fillText('👑', 0, 7); }), 16, x, y - r - 17, WHITE, 1);
        }
        const angle = Math.atan2(target.y - y, target.x - x);
        const size = Math.ceil(r / RADIUS_STEP) * RADIUS_STEP, half = size + 3, scale = r / size, color = getEnemyPaletteColor(rs.enemyColor[i]);
        place(centred(`enemy${color}:${sides}:${size}:${lit}`, half, c => drawEnemyBody(c, enemyGradient(c, color, size, lit ? 0 : undefined), sides, size)),
            half, x, y, WHITE, alpha, scale, scale, angle);

        const flash = rs.enemyHitFlashTimer[i], stacks = rs.enemyPoisonStacks[i];
        const cover = (tint, opacity) => place(centred(`cover${sides}:${size}`, half, c => { c.fillStyle = '#fff'; enemyOutline(c, sides, size); c.fill(); }), half, x, y, tint, opacity, scale, scale, angle);
        if (flash > 0) cover(WHITE, flash / 6 * 0.7);
        if (stacks > 0) {
            const heavy = Math.min(1, stacks / 100), t = rs.frame;
            cover(rgba('#39d353'), 0.25 + heavy * 0.35);
            ring(x, y, r + 4 + Math.sin(t * 0.18) * 3, 3, rgba('#76ff03'), 0.4 + heavy * 0.45);
            if (heavy > 0.3) {
                const bubbles = Math.floor(1 + heavy * 3), s = Math.sin(angle), k = Math.cos(angle);
                for (let b = 0; b < bubbles; b++) {
                    const bx = Math.cos(b / bubbles * turn + t * 0.04) * r * 0.6, by = 6 - (t * 0.8 + b * 37) % (r * 2 + 12);
                    place(dot(), DOT_SIZE / 2, x + bx * k - by * s, y + bx * s + by * k, rgba('#b9f6ca'), 0.7 * heavy, (4 + heavy * 4) / DOT_SIZE);
                }
            }
        }

        const type = getEnemySubType(rs, i);
        if (type === 'SNIPER') bar(x + Math.cos(angle) * 200, y + Math.sin(angle) * 200, 400, 1, rgba('red'), 0.3, angle);
        else if (type === 'BOMBER') ring(x, y, r + Math.sin(rs.frame * 0.2) * 5, 2, rgba('orange'), alpha);
        else if (type === 'SHIELDER') {
            const a = angle + rs.frame * 0.1;
            bar(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10), 10, 20, rgba('#95a5a6'), alpha, a);
        }

        // Online: the server's hits, shown as a disc.
        const hit = (rs.enemyFlags[i] & ENEMY_FLAG.GHOST) && rs.enemyExtras[i]?._hitFlash;
        if (hit > 0) place(centred(`cover0:${size}`, half, c => { c.fillStyle = '#fff'; enemyOutline(c, 0, size); c.fill(); }), half, x, y, WHITE, hit / 6 * 0.55, scale * 1.05);
    }

    function parts({ from, to }, rigs) { for (let i = from; i < to; i++) part(rigs.placed[i]); }

    return {
        get count() { return count; },
        begin() { count = 0; },
        part, parts,

        gold(rs) {
            const t = viewNow() / 1000;
            for (let i = 0; i < rs.goldDropCount; i++) {
                const tier = rs.goldDropTier[i], box = COIN_BOX[tier];
                let turn = rs.goldDropAngle[i] % Math.PI;
                if (turn > Math.PI / 2) turn = Math.PI - turn;
                const pic = coin(tier, Math.round(turn / (Math.PI / 2) * (COIN_FRAMES - 1)));
                add(pic, rs.goldDropX[i] - box, rs.goldDropY[i] + goldDropBob(rs, i, t) - box, WHITE, 1);
            }
        },

        particles(rs) {
            if (!rs.particleCount) return;
            const pic = dot(), half = DOT_SIZE / 2;
            for (let i = 0; i < rs.particleCount; i++) {
                add(pic, rs.particleX[i] - half, rs.particleY[i] - half, rgba(particleColor(rs, i)), rs.particleAlpha[i]);
            }
        },

        texts(rs) {
            for (let i = 0; i < rs.floatingTextCount; i++) {
                const look = floatingTextLook(rs, i);
                if (!look) return; // switched off
                // Crits change size every frame: one large picture, scaled down.
                const size = Math.round(look.size * (look.crit ? CRIT_PULSE : 1));
                const pic = text(rs.floatingTextText[i], size, look.crit ? 5 : 3);
                const scale = look.size * look.pulse / size;
                add(pic, rs.floatingTextX[i] - TEXT_PAD * scale, rs.floatingTextY[i] - (TEXT_PAD + size) * scale,
                    rgba(look.color), look.alpha, scale, scale);
            }
        },

        /** Every enemy that has parts, or that no DLC paints itself. */
        enemies(rs, lit, rigs) {
            for (let i = 0; i < rs.enemyCount; i++) {
                if (rs.enemyExtras[i]?._netHidden || !(rs.enemyRadius[i] > 0) || hasOwnArt(getEnemySubType(rs, i)) && !rigs?.hasType(getEnemySubType(rs, i))) continue;
                enemy(rs, i, rs.player, lit, rigs);
            }
        },

        /** Draw the pictures every run needs, so that no fight waits for them. */
        warmUp() {
            dot();
            for (let tier = 0; tier < COIN_BOX.length; tier++) for (let f = 0; f < COIN_FRAMES; f++) coin(tier, f);
        },

        /** Draw the sprites from `from` on into the window, with the canvas matrix `m`. */
        draw(from, m, width, height) {
            device.use('sprite', { uAtlas: atlas.texture, uForge: forge ? forge.colors : atlas.texture, uMatrix: [m.a, m.b, m.c, m.d], uOffset: [m.e, m.f], uSize: [width, height] });
            gl.bindVertexArray(vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            // Fresh memory each time: no waiting for the batch before.
            gl.bufferData(gl.ARRAY_BUFFER, u8.subarray(from * BYTES, count * BYTES), gl.STREAM_DRAW);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - from);
            gl.bindVertexArray(null);
        },
    };
}
