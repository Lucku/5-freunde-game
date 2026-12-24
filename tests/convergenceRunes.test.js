// Every altar convergence does what its text says: played twice from the same
// seed on the shared simulation, with and without the rune, the outcome differs
// by what the text promises. A rune without a scenario fails, so none can ship
// with a text and no effect (67 of them once did).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { compare } from './support/simArena.js';
import { check } from './support/runeCheck.js';
import { SCENARIOS } from './support/runeScenarios.js';

const SOURCES = ['AltarData.js', ...readdirSync('dlc').map(d => `dlc/${d}/index.js`).filter(f => existsSync(f))];
const RUNE = /\bid:\s*'([a-z0-9_]+)',\s*req:\s*\{([^}]*)\}([^}]*?)\bdesc:\s*(['"])((?:\\.|(?!\4).)*)\4([^}]*)\}/g;

/** id → { text, team } of every convergence the altar can offer. */
const runes = new Map(SOURCES.flatMap(file =>
    [...readFileSync(file, 'utf8').matchAll(RUNE)].map(m => [m[1], {
        heroes: [...m[2].matchAll(/(\w+):/g)].map(h => h[1]),
        text: m[5],
        team: /\bteam:\s*true/.test(m[3] + m[6]),
    }])));

const scenariosOf = (id) => Object.entries(SCENARIOS).filter(([key, s]) => (s.id || key) === id).map(([, s]) => s);

describe('altar convergences', () => {
    it('finds them all in the sources', () => {
        expect(runes.size).toBe(149);
    });

    it('has a scenario for every one, and none for a rune that is gone', () => {
        const tested = new Set(Object.entries(SCENARIOS).map(([key, s]) => s.id || key));
        expect([...runes.keys()].filter(id => !tested.has(id))).toEqual([]);
        expect([...tested].filter(id => !runes.has(id))).toEqual([]);
    });

    // The altar card says "Needs both heroes in play" for these.
    it('marks the ones that need a second hero in play', () => {
        const pairs = [...runes.keys()].filter(id => scenariosOf(id).every(s => s.heroes.length > 1));
        const marked = [...runes].filter(([, rune]) => rune.team).map(([id]) => id);
        // Gravity Lull also works alone; its scenario measures the Lucidity Dream gets back.
        expect(marked.sort()).toEqual(pairs.filter(id => id !== 'cv_ror_drm_gravity').sort());
    });

    it('each belongs to a hero that plays its scenario', () => {
        for (const [id, rune] of runes) {
            for (const s of scenariosOf(id)) expect(rune.heroes, id).toContain(s.heroes[0]);
        }
    });

    for (const [id, rune] of runes) {
        it(`${id}: ${rune.text}`, () => {
            expect.hasAssertions();
            for (const { run, heroes, also, want } of scenariosOf(id)) {
                const result = compare(run, { heroes, runes: [id], also });
                check(want, result.with, result.without);
            }
        });
    }
});
