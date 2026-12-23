import { describe, it, expect, beforeEach } from 'vitest';
import { runState } from '../RunState.js';
import { Projectile } from '../Entities/Projectile.js';
import { clearProjectiles, killProjectile } from '../core/systems/projectileSystem.js';
import { captureStep, withInterpolation } from '../core/interpolation.js';
import { viewNow, advanceViewClock, setViewAlpha, setViewClock } from '../core/viewClock.js';

const shot = (x, y) => Projectile.acquire(x, y, { x: 0, y: 0 }, 1, '#fff', 4, 'fire', 2, false);
const drawnAt = (alpha, read) => { let r; withInterpolation(runState, alpha, () => { r = read(); }); return r; };

describe('interpolated drawing', () => {
    beforeEach(() => { clearProjectiles(runState); captureStep(runState, []); });

    it('draws table entities and objects between two steps, then restores them', () => {
        const p = shot(100, 100);
        const hero = { x: 0, y: 0, aimAngle: 0 };
        captureStep(runState, [hero]);
        p.x = 110; hero.x = 20; hero.y = -8; hero.aimAngle = 1;
        expect(drawnAt(0.25, () => [p.x, p.y, hero.x, hero.y, hero.aimAngle])).toEqual([102.5, 100, 5, -2, 0.25]);
        expect([p.x, hero.x, hero.y, hero.aimAngle]).toEqual([110, 20, -8, 1]);
    });

    it('restores positions when the draw throws', () => {
        const hero = { x: 0, y: 0 };
        captureStep(runState, [hero]);
        hero.x = 10;
        expect(() => withInterpolation(runState, 0.5, () => { throw new Error('draw'); })).toThrow('draw');
        expect(hero.x).toBe(10);
        expect('aimAngle' in hero).toBe(false);
    });

    it('turns the short way round', () => {
        const hero = { x: 0, y: 0, aimAngle: Math.PI - 0.1 };
        captureStep(runState, [hero]);
        hero.aimAngle = -Math.PI + 0.1;
        expect(Math.abs(Math.cos(drawnAt(0.5, () => hero.aimAngle)))).toBeCloseTo(1, 6);
    });

    it('does not slide teleports or things that did not exist before the step', () => {
        const old = shot(0, 0), hero = { x: 0, y: 0 };
        captureStep(runState, [hero]);
        old.x = 900; hero.x = 900;
        const fresh = shot(500, 500);
        expect(drawnAt(0.5, () => [old.x, hero.x, fresh.x])).toEqual([900, 900, 500]);
    });

    it('keeps the previous position with an entity that a kill moves to another slot', () => {
        shot(0, 0); shot(1000, 0);
        captureStep(runState, []);
        runState.projectileX[1] = 1010;
        killProjectile(runState, 0);
        expect(runState.projectileCount).toBe(1);
        expect(drawnAt(0.5, () => runState.projectileX[0])).toBe(1005);
    });
});

describe('view clock', () => {
    it('moves only with steps, and between them with alpha', () => {
        setViewClock(1000);
        expect(viewNow()).toBe(1000);
        advanceViewClock(16);
        expect(viewNow()).toBe(1016);
        setViewAlpha(0.5);
        expect(viewNow()).toBe(1008);
        advanceViewClock(0); // hit-stop, pause
        expect(viewNow()).toBe(1016);
        setViewAlpha(1);
    });
});
