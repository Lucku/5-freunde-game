import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { runState } from '../RunState.js'; // first: the entity systems import it in a circle
import { createForms } from '../render/forms.js';
import { createAtlas } from '../render/atlas.js';
import { createSprites } from '../render/sprites.js';
import { enemyForm, FORMS } from '../render/art.js';
import { allocEnemySlot, clearEnemies, ENEMY_FLAG, getOrAddSubtypeOrdinal, internEnemyColor } from '../core/systems/enemySystem.js';

// A canvas that knows its transform and notes what is painted where.
class FakeContext {
    constructor() { this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.painted = []; this.mode = 'source-over'; this.blur = 0; this.resets = 0; }
    setTransform(...m) { this.m = m; }
    resetTransform() { this.m = [1, 0, 0, 1, 0, 0]; }
    reset() { this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.resets++; }
    save() { this.stack.push(this.m); }
    restore() { this.m = this.stack.pop() || this.m; }
    translate(x, y) { const [a, b, c, d, e, f] = this.m; this.m = [a, b, c, d, e + a * x + c * y, f + b * x + d * y]; }
    get globalCompositeOperation() { return this.mode; } set globalCompositeOperation(v) { this.mode = v; }
    get shadowBlur() { return this.blur; } set shadowBlur(v) { this.blur = v; }
    fillRect(x, y) { const [a, b, c, d, e, f] = this.m; this.painted.push([a * x + c * y + e, b * x + d * y + f]); }
    measureText() { return { width: 10 }; }
    getImageData() { return { data: Uint8ClampedArray.from([this.fillStyle === 'red' ? 255 : 1, 2, 3, 255]) }; }
    createRadialGradient() { return { addColorStop() {} }; }
    createLinearGradient() { return { addColorStop() {} }; }
}
for (const name of ['clearRect', 'scale', 'rotate', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'rect', 'ellipse', 'clip', 'fill', 'stroke', 'fillText', 'strokeText', 'strokeRect', 'setLineDash', 'bezierCurveTo']) FakeContext.prototype[name] ||= () => {};

const real = { document: globalThis.document, gameContext: globalThis.gameContext };
const page = { name: 'page' };
beforeEach(() => {
    globalThis.document = { createElement: () => { const ctx = new FakeContext(); return { width: 0, height: 0, getContext: () => ctx }; } };
    globalThis.gameContext = { ctx: page, drawInto(other, draw) { this.ctx = other; try { draw(other); } finally { this.ctx = page; } } };
});
afterEach(() => { for (const k in real) if (real[k] === undefined) delete globalThis[k]; else globalThis[k] = real[k]; });

describe('form sheet', () => {
    let uploads, shrinks, forms;
    beforeEach(() => {
        uploads = []; shrinks = 0;
        forms = createForms({ createTexture: () => ({}), upload: (_t, _c, x, y, w, h) => uploads.push([x, y, w, h]), shrink: () => { shrinks++; } });
    });

    it('paints fixed art once', () => {
        let painted = 0, corner = null;
        const art = { radius: 16, painted: true, paint: c => { painted++; c.fillRect(0, 0); c.fillRect(16, 0); corner = c.painted; } };
        const cell = forms.fixed(art);
        expect(forms.fixed(art)).toBe(cell);
        expect(painted).toBe(1);
        expect(corner).toEqual([[48, 48], [80, 48]]); // in the middle, 16 units fill 32 texels
        expect(cell).toMatchObject({ radius: 32, painted: true });
        expect(uploads).toEqual([[cell.x - 48, cell.y - 48, 96, 96]]);
        expect(forms.fixed({ radius: 16, paint() {} })).not.toBe(cell);
    });

    it('has room for all fixed art of the game', () => {
        const all = [FORMS.disc, ...FORMS.coins, ...FORMS.powerUps, FORMS.shard, FORMS.card, ...FORMS.masks, FORMS.companion, ...[0, 3, 4, 5, 6, 7, 8, 10, 12].map(enemyForm)];
        const cells = all.map(art => forms.fixed(art));
        expect(new Set(cells.map(c => `${c.x},${c.y}`)).size).toBe(all.length);
        expect(enemyForm(5)).toBe(enemyForm(5));
    });

    it('draws live art around the middle of its own cell, with the global canvas swapped', () => {
        forms.begin();
        const seen = [], draw = c => { seen.push(globalThis.gameContext.ctx === c); c.fillRect(1500, 900); };
        let sheet = null;
        const a = forms.live(1500, 900, 20, c => { sheet = c; draw(c); }), b = forms.live(1500, 900, 60, draw);
        expect(seen).toEqual([true, true]);
        expect(globalThis.gameContext.ctx).toBe(page);
        expect(sheet.painted).toEqual([[a.x, a.y - 384], [b.x, b.y - 384]]); // fixed cells lie above
        expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(a.half + b.half);
        expect([a.radius, b.radius]).toEqual([20, 60]);
    });

    it('gives the page its canvas back when a drawing throws', () => {
        forms.begin();
        expect(() => forms.live(0, 0, 20, () => { throw new Error('broken art'); })).toThrow('broken art');
        expect(globalThis.gameContext.ctx).toBe(page);
    });

    it('takes silhouettes only: no glow, no added light, nothing meant for the screen', () => {
        forms.begin();
        forms.live(100, 100, 20, c => {
            c.shadowBlur = 30;
            expect(c.shadowBlur).toBe(0);
            c.globalCompositeOperation = 'lighter';
            expect(c.globalCompositeOperation).toBe('source-atop');
            c.globalCompositeOperation = 'destination-out';
            expect(c.globalCompositeOperation).toBe('destination-out');
            c.save();
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.fillRect(300, 200);
            c.restore();
            c.fillRect(100, 100);
            expect(c.painted[0]).toEqual([-1, -1]);
            expect(c.painted[1][0]).toBeGreaterThan(0);
        });
    });

    it('says when it is full, and starts over with the next frame', () => {
        forms.begin();
        let n = 0;
        while (n < 500 && forms.live(0, 0, 60, () => {})) n++;
        expect(n).toBeGreaterThan(8);
        expect(n).toBeLessThan(500);
        forms.begin();
        expect(forms.live(0, 0, 60, () => {})).toBeTruthy();
    });

    it('uploads what was used, clears what was used before, and rests when nothing changes', () => {
        forms.begin(); forms.live(0, 0, 60, () => {}); forms.finish();
        const [, y, , tall] = uploads.at(-1);
        expect(y).toBe(384);
        forms.begin(); forms.live(0, 0, 20, () => {}); forms.finish();
        expect(uploads.at(-1)[3]).toBe(tall); // the big one of the last frame is wiped
        forms.begin(); forms.finish();
        const before = [uploads.length, shrinks];
        forms.begin(); forms.finish();
        expect([uploads.length, shrinks]).toEqual(before);
    });
});

describe('enemies on the GPU', () => {
    let sprites, data, hadPlayer;
    const add = fields => {
        const i = allocEnemySlot(runState);
        const f = { X: 100, Y: 100, Radius: 20, Sides: 6, type: 'BASIC', color: '#123456', ...fields };
        runState.enemySubType[i] = getOrAddSubtypeOrdinal(f.type); runState.enemyColor[i] = internEnemyColor(f.color);
        for (const k of ['X', 'Y', 'Radius', 'Sides', 'Alpha', 'HitFlashTimer', 'PoisonStacks', 'Flags', 'EliteType', 'Extras']) if (k in f) runState[`enemy${k}`][i] = f[k];
    };
    // [middle x, middle y, width, height, angle, opacity] of every sprite
    const drawn = () => {
        sprites.begin(); sprites.enemies(runState, true); sprites.draw(0, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100);
        const f = new Float32Array(data.buffer), n = data.length / 40;
        return Array.from({ length: n }, (_, i) => { const [x, y, w, h] = f.subarray(i * 10, i * 10 + 4); return [x + w / 2, y + h / 2, w, h, f[i * 10 + 7], data[i * 40 + 27] / 255]; });
    };
    beforeEach(() => {
        const gl = new Proxy({}, { get: (_t, k) => {
            if (k === 'bufferData') return (_target, bytes) => { data = bytes.slice(); };
            return typeof k === 'string' && k === k.toUpperCase() ? k : () => ({});
        } });
        const device = { gl, createTexture: () => ({}), upload() {}, bindTexture() {}, use() {} }, atlas = createAtlas(device);
        atlas.maintain(1);
        sprites = createSprites(device, atlas);
        clearEnemies(runState);
        hadPlayer = runState.player;
        runState.player = { x: 100, y: 500 };
        runState.frame = 0;
    });
    afterEach(() => { clearEnemies(runState); runState.player = hadPlayer; delete globalThis.ENEMY_LOGIC; });

    it('puts the body where the enemy is, looking at the hero, in its exact size', () => {
        add({ X: 100, Y: 100, Radius: 21, Alpha: 0.5 });
        const [[x, y, w, , angle, opacity]] = drawn();
        expect([x, y]).toEqual([100, 100]);
        expect(angle).toBeCloseTo(Math.PI / 2, 5);
        expect(opacity).toBeCloseTo(0.5, 1);
        expect(w).toBeCloseTo((2 * (24 + 3) + 1) * 21 / 24, 3); // painted at 24 with outline and air, scaled to 21
    });

    it('leaves out hidden ghosts and what a DLC paints itself', () => {
        globalThis.ENEMY_LOGIC = { HARPY: { draw() {} } };
        add({ type: 'HARPY' }); add({ Extras: { _netHidden: true } }); add({ Radius: 0 });
        expect(sprites.begin() || sprites.enemies(runState, true) || sprites.count).toBe(0);
        add({ X: 300 });
        expect(drawn().map(s => s[0])).toEqual([300]);
    });

    it('shows hits, poison and elites, also the hits of online ghosts', () => {
        const count = fields => { clearEnemies(runState); add(fields); return drawn().length; };
        expect(count({})).toBe(1);
        expect(count({ HitFlashTimer: 6 })).toBe(2);
        expect(count({ PoisonStacks: 10 })).toBe(3);
        expect(count({ PoisonStacks: 100 })).toBe(7);
        expect(count({ Flags: ENEMY_FLAG.IS_ELITE, EliteType: { color: 'red' } })).toBe(3);
        expect(count({ Extras: { _hitFlash: 6 } })).toBe(1);
        expect(count({ Flags: ENEMY_FLAG.GHOST, Extras: { _hitFlash: 6 } })).toBe(2);
    });

    it('aims the sniper\'s laser at the hero', () => {
        runState.player = { x: 400, y: 500 };
        add({ type: 'SNIPER' });
        const [, [x, y, w, h, angle]] = drawn(), k = Math.atan2(400, 300);
        expect(angle).toBeCloseTo(k, 5);
        expect(x).toBeCloseTo(100 + Math.cos(k) * 200, 3);
        expect(y).toBeCloseTo(100 + Math.sin(k) * 200, 3);
        expect(w).toBeGreaterThan(395);
        expect(h).toBeLessThan(2);
    });
});
