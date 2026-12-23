// sprites.js — collects the frame's sprites into one buffer, straight from the
// entity tables on runState. Sprites are drawn in the order they are added.

import { drawCoin, COIN_BOX, goldDropBob } from '../core/systems/goldDropSystem.js';
import { drawDot, DOT_SIZE, particleColor } from '../core/systems/particleSystem.js';
import { CRIT_PULSE, drawOutlinedText, floatingTextFont, floatingTextLook } from '../core/systems/floatingTextSystem.js';
import { viewNow } from '../core/viewClock.js';
import { rgba } from './color.js';

const BYTES = 32; // rect 4×f32, uv 4×u16, tint 4×u8, angle f32
const COIN_FRAMES = 40; // over a quarter turn: one simulation step each
const TEXT_PAD = 8; // room for the outline

const WHITE = [255, 255, 255, 255];

export function createSprites(device, atlas) {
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
        const f = count * 8, s = count * 16 + 8, b = count * 32 + 24;
        f32[f] = x + pic.x * scaleX;
        f32[f + 1] = y + pic.y * scaleY;
        f32[f + 2] = pic.w * scaleX;
        f32[f + 3] = pic.h * scaleY;
        u16[s] = pic.u0; u16[s + 1] = pic.v0; u16[s + 2] = pic.u1; u16[s + 3] = pic.v1;
        u8[b] = color[0]; u8[b + 1] = color[1]; u8[b + 2] = color[2];
        u8[b + 3] = Math.max(0, Math.min(1, opacity)) * color[3];
        f32[f + 7] = angle;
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

    return {
        get count() { return count; },
        begin() { count = 0; },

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

        /** Draw the pictures every run needs, so that no fight waits for them. */
        warmUp() {
            dot();
            for (let tier = 0; tier < COIN_BOX.length; tier++) for (let f = 0; f < COIN_FRAMES; f++) coin(tier, f);
        },

        /** Draw the sprites from `from` on into the window, with the canvas matrix `m`. */
        draw(from, m, width, height) {
            device.use('sprite', { uAtlas: atlas.texture, uMatrix: [m.a, m.b, m.c, m.d], uOffset: [m.e, m.f], uSize: [width, height] });
            gl.bindVertexArray(vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            // Fresh memory each time: no waiting for the batch before.
            gl.bufferData(gl.ARRAY_BUFFER, u8.subarray(from * BYTES, count * BYTES), gl.STREAM_DRAW);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - from);
            gl.bindVertexArray(null);
        },
    };
}
