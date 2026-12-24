// Fields are built as projectiles, and walls end projectiles. A shot stops at a
// wall; a field that stands around its hero (Poison's Miasma, Sound's CRESCENDO
// ring) goes on, or most arenas would swallow these abilities.
import { afterEach, describe, it, expect } from 'vitest';
import { openArena } from './support/simArena.js';

const open = [];
/** The host stands at 1500/1500 with a wall 100 px to the right. */
const walled = (hero) => {
    const a = openArena({ heroes: [hero, 'fire'] });
    open.push(a);
    a.within(() => a.gs.setArenaLayout({ biomeType: 'fire', obstacles: [{ x: 1600, y: 1400, w: 60, h: 200 }], biomeZones: [], traps: [] }));
    expect(a.gs._world.arena.checkCollision(1610, 1500, 5)).toBe(true);
    Object.assign(a.host, { x: 1500, y: 1500 });
    return a;
};
afterEach(() => { for (const a of open.splice(0).reverse()) a.close(); });

describe('fields next to a wall', () => {
    it("Poison's Miasma poisons for its 8 s", () => {
        const a = walled('poison');
        const e = a.dummy(-90, 0);
        a.special().step(60);
        const early = e.poisonStacks;
        a.step(300);
        expect(early).toBeGreaterThan(0);
        expect(e.poisonStacks).toBeGreaterThan(early);
    });

    it("Sound's CRESCENDO ring reaches enemies behind it", () => {
        const a = walled('sound');
        const e = a.dummy(500, 0);
        a.special().step(120);
        expect(e.hp).toBeLessThan(e.maxHp);
    });

    it('a shot still ends at the wall', () => {
        const a = walled('fire');
        const e = a.dummy(300, 0);
        a.step(60, { shoot: true, aimAngle: 0 });
        expect(e.hp).toBe(e.maxHp);
    });
});
