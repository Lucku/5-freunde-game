import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';

// Reduced motion used to switch every post effect off, colour grade and health
// vignette included; and the colour-blind filter sat on the canvas underneath
// the overlay, where it could not be seen.

const uniforms = {};
const gl = new Proxy({}, {
    get(_t, k) {
        if (k === 'getUniformLocation') return (_p, name) => name;
        if (k === 'uniform1f') return (name, v) => { uniforms[name] = v; };
        if (k === 'uniform3f') return (name, ...v) => { uniforms[name] = v; };
        if (/^get(Shader|Program)Parameter$/.test(k)) return () => true;
        return typeof k === 'string' && k === k.toUpperCase() ? 1 : () => ({});
    },
});
const source = { width: 100, height: 50, style: { filter: 'url(#cb-tritanopia)' }, getContext: () => ({}) };
const NAMES = ['document', 'canvas', 'gameConfig', 'player', 'currentBiomeType', '_hitStopFrames', 'isReducedMotion'];
const saved = {};
let overlay, fx, clock;

beforeAll(async () => {
    for (const n of NAMES) saved[n] = Object.getOwnPropertyDescriptor(globalThis, n);
    globalThis.document = {
        body: { appendChild(el) { overlay = el; } },
        createElement: () => ({ style: {}, addEventListener() {}, getContext: () => gl }),
    };
    Object.assign(globalThis, {
        canvas: source, gameConfig: { postFX: true }, player: { hp: 10, maxHp: 100 },
        currentBiomeType: 'fire', _hitStopFrames: 12,
    });
    fx = await import('../core/postProcess.js');
    clock = await import('../core/viewClock.js');
});
afterAll(() => {
    for (const n of NAMES) {
        delete globalThis[n];
        if (saved[n]) Object.defineProperty(globalThis, n, saved[n]);
    }
});
beforeEach(() => { for (const k of Object.keys(uniforms)) delete uniforms[k]; });

const vignettes = () => [0, 100, 200, 300].map(ms => { clock.setViewClock(ms); fx.renderPostFX(); return uniforms.uVignette; });

describe('post-processing', () => {
    it('pulses at low health and splits colours on impact', () => {
        globalThis.isReducedMotion = () => false;
        expect(new Set(vignettes()).size).toBe(4);
        expect(uniforms.uChromatic).toBeGreaterThan(0);
    });

    it('keeps grade, bloom and vignette under reduced motion, but holds still', () => {
        globalThis.isReducedMotion = () => true;
        const v = vignettes();
        expect(new Set(v).size).toBe(1);
        expect(v[0]).toBeCloseTo(0.63, 5);
        expect(uniforms.uChromatic).toBe(0);
        expect(uniforms.uColorGrade).toEqual([1.10, 0.95, 0.85]);
        expect(uniforms.uBloomStrength).toBeGreaterThan(0);
        expect(overlay.style.display).toBe('block');
    });

    it('takes over the colour-blind filter of the canvas it covers', () => {
        expect(overlay.style.filter).toBe('url(#cb-tritanopia)');
    });

    it('can be hidden by scenes that draw without it', () => {
        fx.renderPostFX();
        fx.hidePostFX();
        expect(overlay.style.display).toBe('none');
    });
});
