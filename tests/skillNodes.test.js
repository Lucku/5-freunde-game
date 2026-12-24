// Every kind of skill node of every hero has a text and does something:
// played twice from the same seed, with none and with 20 of these nodes, the
// outcome is better by what the text promises. Love's tree once gave nothing at
// all and Air crashed at its fifth node.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { openArena } from './support/simArena.js';
import { DEFAULTS, HEROES } from './support/skillNodeScenarios.js';

const g = globalThis;
// Through require, like the simulation, so that both share one runState.
createRequire(import.meta.url)('../dlc/symphony_of_sickness/index.js');
const SymphonyDLC = g.DLC_REGISTRY.symphony_of_sickness;
const realTree = g.generateHeroSkillTree;
const HERO_TYPES = Object.keys(g.BASE_HERO_STATS).filter(t => !['green_goblin', 'makuta'].includes(t));
const NODES = 20;

afterEach(() => { g.generateHeroSkillTree = realTree; g.invalidateHeroStatsCache(); });

/** Run `script` for a hero with `count` nodes of the given tree. */
function play(hero, tree, count, script) {
    g.generateHeroSkillTree = () => tree;
    g.invalidateHeroStatsCache();
    const a = openArena({ heroes: [hero, hero === 'water' ? 'fire' : 'water'], save: { [hero]: { level: count, unlocked: count, prestige: 0 } } });
    try { return script(a); } finally { a.close(); }
}

const numbers = (value) => (Array.isArray(value) ? value : [value]);

describe('skill nodes', () => {
    it('covers all heroes', () => expect(HERO_TYPES.length).toBe(23));

    // The beat is the client's: the pack's own clock, not the simulation's.
    it('sound Beat Window: the beat stays open longer', () => {
        const node = realTree('sound').find(n => n.type === 'BEAT_WINDOW');
        const openFor = (count) => play('sound', Array(NODES).fill(node), count, a => a.within(() => {
            const state = g.SYMPHONY_STATE;
            vi.useFakeTimers();
            try {
                g.SYMPHONY_STATE = { bpm: 120, lastBeatTime: 0, onBeat: false };
                SymphonyDLC.updateBeat();
                expect(g.SYMPHONY_STATE.onBeat).toBe(true);
                let ms = 0;
                while (g.SYMPHONY_STATE.onBeat && ms < 1000) { vi.advanceTimersByTime(1); ms++; }
                return ms;
            } finally { vi.useRealTimers(); g.SYMPHONY_STATE = state; }
        }));
        expect(openFor(0)).toBe(150);
        expect(openFor(NODES)).toBe(150 + NODES * node.value);
    });

    for (const hero of HERO_TYPES) {
        const tree = realTree(hero);
        for (const type of [...new Set(tree.map(n => n.type))]) {
            const node = tree.find(n => n.type === type && !n.desc.startsWith('MAJOR'));
            const own = HEROES[hero]?.[type];

            it(`${hero} ${type}: ${node?.desc}`, () => {
                expect(node, 'only major nodes?').toBeTruthy();
                expect(node.value).toBeGreaterThan(0);
                expect(node.desc).toMatch(/\d/);
                if (own === null) return;
                const script = own || DEFAULTS[type];
                expect(script, 'no scenario').toBeTypeOf('function');
                const repeated = Array(NODES).fill(node);
                const before = numbers(play(hero, repeated, 0, script));
                const after = numbers(play(hero, repeated, NODES, script));
                after.forEach((v, i) => expect(v, `with ${v}, without ${before[i]}`).toBeGreaterThan(before[i]));
            });
        }

        it(`${hero} plays with the full tree`, () => {
            play(hero, tree, 100, a => {
                const e = a.dummy(150, 0, { hp: 1e9, speed: 1 });
                a.step(120, { x: 1, shoot: true, melee: true, aimAngle: 0 });
                a.special().step(60);
                for (const v of [a.host.x, a.host.hp, a.host.rangeCooldown, a.host.meleeCooldown, a.host.specialCooldown, e.x, e.hp]) expect(v).toBeTypeOf('number');
                for (const v of [a.host.x, a.host.hp, e.x, e.hp]) expect(Number.isFinite(v)).toBe(true);
                expect(a.host.hp).toBeGreaterThan(0);
            });
        });
    }
});
