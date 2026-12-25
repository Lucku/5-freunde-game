import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { view, setViewSize, clientToView, screenToWorld } from '../core/view.js';
import { createScaler } from '../render/scaler.js';
import { createLayer } from '../render/layers.js';
import { createAtlas, createPacker } from '../render/atlas.js';
import { createSprites } from '../render/sprites.js';
import { runState } from '../RunState.js';
import { clearGoldDrops, spawnGoldDrop } from '../core/systems/goldDropSystem.js';
import { clearParticles, spawnParticle } from '../core/systems/particleSystem.js';
import { clearFloatingTexts, floatingTextLook, spawnFloatingText } from '../core/systems/floatingTextSystem.js';

afterEach(() => { setViewSize(1280, 800, 1); view.shakeX = view.shakeY = 0; });

describe('view', () => {
    it('keeps view units apart from pixels', () => {
        setViewSize(1000, 500, 1.5);
        expect([view.width, view.height, view.pixelWidth, view.pixelHeight, view.unit]).toEqual([1000, 500, 1500, 750, 1.5]);
        expect(clientToView(250, 100)).toEqual({ x: 250, y: 100 });
    });

    it('shows the same height of the arena in every window when asked to', () => {
        for (const [w, h] of [[1280, 800], [2560, 1440], [844, 390]]) {
            setViewSize(w, h, 1, 800);
            expect(view.height).toBe(800);
            expect(view.width).toBe(Math.round(w * 800 / h));
            const middle = clientToView(w / 2, h / 2);
            expect(middle.x).toBeCloseTo(view.width / 2, 6);
            expect(middle.y).toBeCloseTo(400, 6);
        }
    });

    it('finds the world point under the cursor through zoom and shake', () => {
        const camera = { x: 700, y: 300 }, zoom = 0.6, target = { x: 1234, y: 567 };
        view.shakeX = 9; view.shakeY = -4;
        // What the camera transform does to the target: shake, zoom, camera.
        const x = 9 + zoom * (target.x - camera.x), y = -4 + zoom * (target.y - camera.y);
        const hit = screenToWorld(x, y, camera, zoom);
        expect(hit.x).toBeCloseTo(target.x, 6);
        expect(hit.y).toBeCloseTo(target.y, 6);
    });
});

describe('automatic render scale', () => {
    // `cost(scale)` = frame time in ms. Returns the scales used, second by second.
    function play(scaler, seconds, cost) {
        const log = [];
        for (let t = 0; t < seconds * 1000;) {
            const ms = cost(scaler.scale);
            scaler.frame(ms);
            t += ms;
            log[Math.floor(t / 1000)] = scaler.scale;
        }
        return log.filter(s => s !== undefined);
    }

    it('keeps the best scale while frames arrive on time', () => {
        const s = createScaler(1.5);
        expect(new Set(play(s, 60, () => 16.7))).toEqual(new Set([1.5]));
    });

    it('steps down until the game is fluent, then rarely tries again', () => {
        const s = createScaler(1.5);
        play(s, 3, () => 16.7);
        const log = play(s, 300, scale => (scale > 1 ? 33 : 16.7));
        expect(log.at(-1)).toBe(1);
        expect(log.filter(v => v > 1).length).toBeLessThan(30); // seconds at a scale that is too high
    });

    it('goes back up when the load is gone', () => {
        const s = createScaler(1.5);
        play(s, 3, () => 16.7);
        play(s, 20, scale => (scale > 0.75 ? 33 : 16.7));
        expect(s.scale).toBeLessThan(1);
        play(s, 120, () => 16.7);
        expect(s.scale).toBe(1.5);
    });

    it('leaves the picture alone when resolution is not the problem', () => {
        const s = createScaler(1.5);
        play(s, 3, () => 16.7);
        const log = play(s, 60, () => 33);
        expect(log.at(-1)).toBe(1.5);
        expect(log.filter(v => v < 1.5).length).toBeLessThan(12); // one look, then it lets go
    });

    it('ignores stalls and learns the display rate in menus', () => {
        const s = createScaler(1);
        for (let i = 0; i < 300; i++) expect(s.frame(i % 50 ? 6.9 : 900, false)).toBe(false);
        play(s, 5, scale => (scale === 1 ? 14 : 6.9)); // 72 of 144 Hz
        expect(s.scale).toBe(0.75);
    });
});

// ── Stand-ins for the browser ───────────────────────────────────────────────

class FakeContext {
    constructor(canvas) { this.canvas = canvas; this.calls = []; this.m = [1, 0, 0, 1, 0, 0]; }
    setTransform(...m) { this.m = m; }
    resetTransform() { this.m = [1, 0, 0, 1, 0, 0]; }
    getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
    reset() { this.calls.push('reset'); this.resetTransform(); }
    get shadowBlur() { return this._blur || 0; }
    set shadowBlur(v) { this._blur = v; }
    get shadowOffsetX() { return 0; } set shadowOffsetX(_v) {}
    get shadowOffsetY() { return 0; } set shadowOffsetY(_v) {}
    get filter() { return this._filter || 'none'; }
    set filter(v) { this._filter = v; }
    measureText(t) { return { width: String(t).length * 10 }; }
    clearRect() {} fillRect() { this.painted = this.fillStyle; }
    getImageData() {
        const hex = { '#ff0000': [255, 0, 0, 255], '#ffffff': [255, 255, 255, 255] }[this.painted] || [0, 0, 0, 255];
        return { data: Uint8ClampedArray.from(hex) };
    }
    createRadialGradient() { return { addColorStop() {} }; }
    save() {} restore() {} translate() {} scale() {} beginPath() {} arc() {} ellipse() {}
    fill() {} stroke() {} fillText() {} strokeText() {}
}
class FakeCanvas {
    constructor() { this._w = 300; this._h = 150; }
    get width() { return this._w; } set width(v) { this._w = v; }
    get height() { return this._h; } set height(v) { this._h = v; }
    getContext() { return this.ctx ||= new FakeContext(this); }
}
const fakeDocument = { createElement: () => new FakeCanvas() };
const realDocument = globalThis.document;
beforeEach(() => { globalThis.document = fakeDocument; });
afterEach(() => { if (realDocument === undefined) delete globalThis.document; else globalThis.document = realDocument; });

describe('Canvas 2D layer', () => {
    it('hides the render scale from drawing code', () => {
        const canvas = new FakeCanvas();
        const layer = createLayer(canvas);
        setViewSize(1000, 500, 2);
        layer.resize();
        expect([canvas.width, canvas.height, canvas._w, canvas._h]).toEqual([1000, 500, 2000, 1000]);

        layer.ctx.setTransform(1, 0, 0, 1, 10, 20);
        expect(layer.ctx.m).toEqual([2, 0, 0, 2, 20, 40]);
        layer.ctx.setTransform();
        expect(layer.ctx.m).toEqual([2, 0, 0, 2, 0, 0]);

        layer.ctx.shadowBlur = 15; // blur ignores the transform
        expect(layer.ctx._blur).toBe(30);
        expect(layer.ctx.shadowBlur).toBe(15);
        layer.ctx.filter = 'blur(3px) brightness(1.2)';
        expect(layer.ctx._filter).toBe('blur(6px) brightness(1.2)');
    });

    it('treats a write to canvas.width as "clear", not as a new size', () => {
        const canvas = new FakeCanvas();
        const layer = createLayer(canvas);
        setViewSize(1000, 500, 2);
        layer.resize();
        canvas.width = 1000;
        expect(layer.ctx.calls).toContain('reset');
        expect(canvas._w).toBe(2000);
        expect(layer.ctx.m).toEqual([2, 0, 0, 2, 0, 0]);
    });
});

describe('sprite atlas', () => {
    it('packs without overlaps and reports when it is full', () => {
        const pack = createPacker(128), placed = [];
        let full = 0;
        for (let i = 0; i < 200; i++) {
            const w = 5 + (i * 7) % 30, h = 5 + (i * 13) % 25, at = pack(w, h);
            if (!at) { full++; continue; }
            expect(at.x + w).toBeLessThanOrEqual(128);
            expect(at.y + h).toBeLessThanOrEqual(128);
            for (const o of placed) {
                expect(at.x < o.x + o.w && o.x < at.x + w && at.y < o.y + o.h && o.y < at.y + h).toBe(false);
            }
            placed.push({ ...at, w, h });
        }
        expect(placed.length).toBeGreaterThan(20);
        expect(full).toBeGreaterThan(0);
        expect(pack(200, 5)).toBeNull();
    });

    it('never samples outside a picture\'s own cell', () => {
        const atlas = createAtlas({ createTexture: () => ({}), upload() {} }, 256);
        atlas.maintain(1.5);
        const a = atlas.add('a', 20, 20, () => {}), b = atlas.add('b', 20, 20, () => {});
        const texel = 65535 / 256; // the filter reaches half a texel beyond a sample point
        expect(a.u0).toBeGreaterThanOrEqual(Math.floor(texel / 2));
        expect(b.u0 - a.u1).toBeGreaterThanOrEqual(Math.floor(texel));
    });

    it('starts over between frames when it is full or the resolution changed', () => {
        const uploads = [];
        const atlas = createAtlas({ createTexture: () => ({}), upload: (...a) => uploads.push(a) }, 64);
        atlas.maintain(1);
        while (atlas.add(`p${uploads.length}`, 14, 14, () => {}));
        expect(atlas.get('p0')).toBeTruthy();
        atlas.maintain(1);
        expect(atlas.count).toBe(0);
        const small = atlas.add('p', 10, 10, () => {});
        expect(atlas.get('p')).toBe(small);
        atlas.maintain(2);
        expect(atlas.get('p')).toBeUndefined();
        const large = atlas.add('p', 10, 10, () => {});
        expect(large.u1 - large.u0).toBeGreaterThan(small.u1 - small.u0);
        expect(large.w).toBeCloseTo(10.5, 6); // 10 units and half a pixel of air on each side
    });
});

describe('sprite batches', () => {
    let draws, uniforms, sprites;
    beforeEach(() => {
        draws = []; uniforms = [];
        let data = null;
        const gl = new Proxy({}, { get: (_t, k) => {
            if (k === 'bufferData') return (_target, bytes) => { data = bytes.slice(); };
            if (k === 'drawArraysInstanced') return (_mode, _first, _corners, n) => draws.push({ n, f32: new Float32Array(data.buffer), u8: data });
            return typeof k === 'string' && k === k.toUpperCase() ? k : () => ({});
        } });
        const device = { gl, createTexture: () => ({}), upload() {}, bindTexture() {}, use: (_name, u) => uniforms.push(u) };
        const atlas = createAtlas(device);
        atlas.maintain(1);
        sprites = createSprites(device, atlas);
        clearGoldDrops(runState); clearParticles(runState); clearFloatingTexts(runState);
    });
    const flat = { a: 1, b: 0, c: 0, d: 1, e: 5, f: 6 };

    it('puts a particle where the canvas renderer puts it, in its colour', () => {
        spawnParticle(runState, 100, 200, '#ff0000', 0, 0, 0.1);
        runState.particleAlpha[0] = 0.5;
        sprites.begin();
        sprites.particles(runState);
        sprites.draw(0, flat, 1280, 800);
        const [{ n, f32, u8 }] = draws;
        expect(n).toBe(1);
        // An 8 × 8 dot around the position, with half a transparent pixel around it.
        expect([...f32.slice(0, 4)]).toEqual([95.5, 195.5, 9, 9]);
        expect([...u8.slice(24, 28)]).toEqual([255, 0, 0, 127]);
        expect(uniforms[0]).toMatchObject({ uMatrix: [1, 0, 0, 1], uOffset: [5, 6], uSize: [1280, 800] });
    });

    it('sends each batch its own sprites, however many there are', () => {
        for (let i = 0; i < 120; i++) spawnGoldDrop(runState, i, 0);
        for (let i = 0; i < 300; i++) spawnParticle(runState, 1000 + i, 0, '#ffffff', 0, 0, 0.1);
        sprites.begin();
        for (let k = 0; k < 6; k++) { // more than the first buffer holds
            const from = sprites.count;
            if (k % 2) sprites.gold(runState); else sprites.particles(runState);
            sprites.draw(from, flat, 1280, 800);
        }
        expect(draws.map(d => d.n)).toEqual([300, 120, 300, 120, 300, 120]);
        // First and last particle, 4 units of dot and half a pixel of air to the left.
        for (const k of [0, 2, 4]) expect([draws[k].f32[0], draws[k].f32[299 * 10]]).toEqual([995.5, 1294.5]);
        for (const k of [1, 3, 5]) expect(draws[k].f32[2]).toBeGreaterThan(30); // a coin with its glow, not a dot
    });

    it('draws nothing for damage numbers that are switched off', () => {
        spawnFloatingText(runState, 10, 20, '25', '#ffffff', 20);
        globalThis.gameConfig = { damageNumbers: false, fontScale: 1 };
        sprites.begin(); sprites.texts(runState);
        expect(sprites.count).toBe(0);
        globalThis.gameConfig.damageNumbers = true;
        sprites.texts(runState);
        expect(sprites.count).toBe(1);
        delete globalThis.gameConfig;
    });

    it('keeps the baseline of a crit in place while it shrinks', () => {
        spawnFloatingText(runState, 10, 400, '99!', '#ff0000', 30);
        const baseline = life => {
            runState.floatingTextLife[0] = life;
            sprites.begin(); sprites.texts(runState); sprites.draw(0, flat, 1280, 800);
            const { f32 } = draws.pop(), scale = floatingTextLook(runState, 0).pulse / 1.6;
            return f32[1] + (0.5 + 8 + 48) * scale; // air, outline room, 1.6 × 30 px of letters
        };
        expect(baseline(60)).toBeCloseTo(400, 3);
        expect(baseline(45)).toBeCloseTo(400, 3);
        expect(baseline(10)).toBeCloseTo(400, 3);
    });
});
