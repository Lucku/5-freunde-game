// Every hero rune (Rune I to III of all 22 heroes) does what its text says,
// measured like the convergences: played twice from the same seed, with and
// without the rune. 39 of the 66 once had a text and no effect.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { compare } from './support/simArena.js';
import { check } from './support/runeCheck.js';
import { HERO_SCENARIOS } from './support/heroRuneScenarios.js';

const SOURCES = ['AltarData.js', ...readdirSync('dlc').map(d => `dlc/${d}/index.js`).filter(f => existsSync(f))];
const RUNE = /\bid:\s*'([a-z0-9]+)',\s*req:\s*\d[^}]*?desc:\s*(['"])((?:\\.|(?!\2).)*)\2/g;
const runes = SOURCES.flatMap(file => [...readFileSync(file, 'utf8').matchAll(RUNE)].map(m => ({ id: m[1], text: m[3] })));

describe('hero runes', () => {
    it('are 66, and no two heroes share an id', () => {
        expect(runes.length).toBe(66);
        expect(new Set(runes.map(r => r.id)).size).toBe(66);
    });

    it('all have a scenario', () => {
        expect(Object.keys(HERO_SCENARIOS).sort()).toEqual(runes.map(r => r.id).sort());
    });

    for (const { id, text } of runes) {
        it(`${id}: ${text}`, () => {
            expect.hasAssertions();
            const { hero, also, want, run } = HERO_SCENARIOS[id];
            const result = compare(run, { heroes: [hero], runes: [id], also });
            check(want, result.with, result.without);
        });
    }
});
