import { describe, it, expect } from 'vitest';
import { findNeighbour } from '../Managers/UIManager.js';

// The main menu in small: a column on the left, a grid, one wide button, a row of
// narrow ones and a row across the whole screen.
const box = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });
const LAYOUT = {
    details: box(0, 380, 100, 40),
    hero1: box(200, 0, 90, 90), hero2: box(300, 0, 90, 90), hero3: box(400, 0, 90, 90), hero4: box(500, 0, 90, 90),
    hero5: box(200, 100, 90, 90), hero6: box(300, 100, 90, 90),
    story: box(200, 220, 390, 80),
    standard: box(200, 310, 123, 60), versus: box(333, 310, 123, 60), online: box(466, 310, 124, 60),
    daily: box(200, 375, 190, 50), weekly: box(400, 375, 190, 50),
    shop: box(0, 440, 90, 30), museum: box(150, 440, 90, 30), manual: box(380, 440, 90, 30), maps: box(500, 440, 90, 30),
};
const names = Object.keys(LAYOUT), rects = Object.values(LAYOUT);
const go = (from, direction) => names[findNeighbour(rects, names.indexOf(from), direction)];

describe('controller navigation in the main menu', () => {
    it('walks the grid like a grid', () => {
        expect(go('hero1', 'right')).toBe('hero2');
        expect(go('hero2', 'down')).toBe('hero6');
        expect(go('hero6', 'up')).toBe('hero2');
    });

    it('never jumps over a wide button', () => {
        for (const hero of ['hero3', 'hero4', 'hero5', 'hero6']) expect(go(hero, 'down')).toBe('story');
        expect(go('story', 'down')).toBe('versus');
        for (const mode of ['standard', 'versus', 'online']) expect(go(mode, 'up')).toBe('story');
    });

    it('stays in a row of buttons with different widths', () => {
        expect(go('daily', 'right')).toBe('weekly');
        expect(go('details', 'right')).toBe('daily');
        expect(go('daily', 'left')).toBe('details');
    });

    it('takes the smallest detour when nothing lies straight ahead', () => {
        expect(go('hero1', 'left')).toBe('details');
    });

    it('stops at the edge of the screen', () => {
        expect(go('hero1', 'up')).toBeUndefined();
        expect(go('maps', 'right')).toBeUndefined();
        expect(go('museum', 'down')).toBeUndefined();
    });

    it('reaches every control from the first hero', () => {
        const seen = new Set(['hero1']);
        for (const at of seen) for (const d of ['up', 'down', 'left', 'right']) if (go(at, d)) seen.add(go(at, d));
        expect(names.filter(n => !seen.has(n))).toEqual([]);
    });
});
