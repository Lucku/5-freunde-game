// What ends an ultimate form before its time: touching an enemy or being shot.
// Earth's Obsidian Golem is built to ram, so touching enemies does not end it.
import { afterEach, describe, it, expect } from 'vitest';
import { openArena } from './support/simArena.js';

let a;
afterEach(() => { a?.close(); a = null; });

const inForm = (p) => p.transformActive && p.currentForm !== 'NONE';

describe('touching an enemy', () => {
    it.each(['fire', 'lightning'])('ends the form of %s, for both players', (hero) => {
        a = openArena({ heroes: [hero, hero] });
        for (const p of [a.host, a.partner]) {
            a.transform(p);
            expect(inForm(p)).toBe(true);
            a.dummy(p.x - a.host.x, p.y - a.host.y);
        }
        a.step(3);
        expect(inForm(a.host)).toBe(false);
        expect(inForm(a.partner)).toBe(false);
    });

    it("does not end Earth's golem, for both players: it rams for its 15 s", () => {
        a = openArena({ heroes: ['earth', 'earth'] });
        a.each = () => { a.host.hp = a.host.maxHp; };
        let rammed = 0;
        for (const p of [a.host, a.partner]) a.transform(p);
        for (let i = 0; i < 14; i++) { // enemies are pushed away, so new ones come
            for (const p of [a.host, a.partner]) {
                const e = a.dummy(p.x - a.host.x + 10, p.y - a.host.y);
                a.step(30);
                rammed += e.maxHp - e.hp;
                expect(inForm(p)).toBe(true);
            }
        }
        expect(rammed).toBeGreaterThan(0);
        a.step(900 - 14 * 60 + 5);
        expect(a.host.transformActive).toBe(false);
        expect(a.partner.transformActive).toBe(false);
    });
});

it.each(['fire', 'earth'])('an enemy shot ends the form of %s', (hero) => {
    a = openArena({ heroes: [hero, 'water'] });
    a.transform();
    a.enemyShot(5, 0, 0, 0);
    a.step(2);
    expect(inForm(a.host)).toBe(false);
});

it("a golem that was shot down leaves nothing for the next one, which has its full 15 s", () => {
    a = openArena({ heroes: ['earth', 'water'] });
    a.transform();
    a.step(800);
    a.enemyShot(5, 0, 0, 0);
    a.step(2);
    expect(inForm(a.host)).toBe(false);
    a.transform();
    a.step(880);
    expect(inForm(a.host)).toBe(true);
});
