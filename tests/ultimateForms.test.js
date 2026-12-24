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

describe('an enemy shot', () => {
    const shootAt = (p) => a.enemyShot(p.x - a.host.x + 5, p.y - a.host.y, 0, 0);

    it.each(['fire', 'earth'])('ends the form of %s, for whichever player it hits', (hero) => {
        a = openArena({ heroes: [hero, hero] });
        for (const p of [a.host, a.partner]) a.transform(p);
        shootAt(a.partner);
        a.step(2);
        expect([inForm(a.host), inForm(a.partner)]).toEqual([true, false]);
        shootAt(a.host);
        a.step(2);
        expect(inForm(a.host)).toBe(false);
    });

    it("online, does not decide about the partner's form: the server does", () => {
        a = openArena({ heroes: ['fire', 'fire'] });
        a.transform(a.partner);
        a.partner._ghost = true;
        shootAt(a.partner);
        a.step(2);
        expect(a.enemyShots().length).toBe(0); // it did hit
        expect(inForm(a.partner)).toBe(true);
    });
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
