// The zones of the base biomes: every normal arena has them, they do what the
// guide says, and online the server decides about enemies and dark energy.

import { describe, it, expect, afterEach } from 'vitest';
import { createSmokeSession, loadBiomes } from './smoke/_testkit.js';
import { openArena } from './support/simArena.js';

const ROSTER = loadBiomes();
const ZONES = { fire: ['LAVA', 4], ice: ['ICE', 2], plant: ['MUD', 2], water: ['WATER', 1], metal: ['MAGNET', 3], black: ['DARK_ENERGY', 8] };

let open = null;
afterEach(() => { open?.close(); open = null; });

/** A match on an empty floor with one zone around the host. */
function on(type, hero = 'spirit', partner) {
    const a = open = openArena({ heroes: [hero, partner] });
    a.within(() => a.gs.setArenaLayout({ biomeType: 'metal', obstacles: [], traps: [], biomeZones: [{ x: 1300, y: 1300, w: 400, h: 400, type }] }));
    a.host.x = 1400; a.host.y = 1500;
    return a;
}

describe('zones of the base biomes', () => {
    it('has the art of all base biomes loaded, as the game does', () => {
        expect(ROSTER.map(r => r.id)).toEqual(expect.arrayContaining(Object.keys(ZONES)));
    });

    for (const [biome, [type, count]] of Object.entries(ZONES)) {
        it(`${biome}: ${count} × ${type} in every layout`, () => {
            const ctx = createSmokeSession('fire');
            try {
                for (const layout of [0, 1, 2, 3, 4, 5, 6, 7]) {
                    const a = new globalThis.Arena(3000, 3000);
                    a.generate(biome, layout);
                    expect(a.biomeZones.map(z => z.type)).toEqual(Array(count).fill(type));
                    for (const z of a.biomeZones) expect(z.x >= 0 && z.y >= 0 && z.x + z.w <= 3000 && z.y + z.h <= 3000).toBe(true);
                }
            } finally { ctx.teardown(); }
        });
    }

    it('slow, speed up, pull and burn whoever is not at home in them', () => {
        const speed = (type, hero) => { const a = on(type, hero); a.step(2); const v = a.host.biomeSpeedMod; a.close(); return v; };
        expect(speed('MUD')).toBe(0.5); expect(speed('MUD', 'plant')).toBe(1);
        expect(speed('ICE')).toBe(1.3); expect(speed('ICE', 'ice')).toBe(1);
        expect(speed('WATER')).toBe(0.7); expect(speed('WATER', 'water')).toBe(1);

        const pulled = hero => { const a = on('MAGNET', hero), x = a.host.x; a.step(5); const d = a.host.x - x; a.close(); return d; };
        expect(pulled('spirit')).toBeCloseTo(10, 0); expect(pulled('metal')).toBeCloseTo(0, 5);
    });

    it('leave enemies that belong to the server alone, and move and burn the others', () => {
        for (const type of ['MAGNET', 'LAVA']) {
            for (const ghost of [false, true]) {
                const a = on(type), e = a.dummy(250, 0, { hp: 500 });
                e._ghost = ghost;
                const x = e.x, hp = e.hp;
                a.step(60);
                expect({ type, ghost, touched: type === 'LAVA' ? e.hp < hp : e.x < x - 1 }).toEqual({ type, ghost, touched: !ghost });
                a.close();
            }
        }
    });

    it('dark energy heals the Black hero until it is used up, and both clients hear when', () => {
        const a = on('DARK_ENERGY', 'black'), { host, gs } = a;
        host.hp = 1;
        const zone = gs._world.arena.biomeZones[0];
        zone.maxHealthYield = 3;
        const heard = [], events = gs._events; // sent and emptied within the step
        events.push = (...all) => { heard.push(...all.filter(e => e.type === 'zone_dry')); return Array.prototype.push.apply(events, all); };
        let healed = 0;
        for (let i = 0; i < 400 && gs._world.arena.biomeZones.length; i++) { const hp = host.hp; a.step(1); healed += Math.max(0, host.hp - hp); }
        expect(gs._world.arena.biomeZones).toHaveLength(0);
        expect(healed).toBeCloseTo(3, 5);
        a.step(5);
        expect(heard).toEqual([{ type: 'zone_dry', x: 1300, y: 1300 }]);
    });
});
