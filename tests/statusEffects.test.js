// The shared status module (core/systems/statusEffects.js) on the real
// simulation: what adds up, what is capped, when it ends and who gets the kill.
import fs from 'node:fs';
import { afterEach, describe, it, expect } from 'vitest';
import { openArena, fx } from './support/simArena.js';

let a;
const arena = (heroes = ['water'], more = {}) => (a = openArena({ heroes, ...more }));
afterEach(() => { a?.close(); a = null; });

describe('damage taken', () => {
    it('is untouched without a status', () => {
        const e = arena().dummy(300, 0);
        a.step(5);
        expect(a.hitFor100(e)).toBe(100);
    });

    it('adds bonuses up instead of multiplying them, and never scales healing', () => {
        const e = arena().dummy(300, 0);
        a.reveal(e);
        fx.dreaming(e, 60);
        fx.weaken(e, 0.25, 60);
        a.step(1);
        expect(a.hitFor100(e)).toBeCloseTo(180, 3);
        const before = e.hp;
        e.hp += 50;
        expect(e.hp - before).toBe(50);
    });

    it('goes back to normal when the status runs out', () => {
        const e = arena().dummy(300, 0);
        a.reveal(e, 10);
        a.step(5);
        expect(a.hitFor100(e)).toBeCloseTo(130, 3);
        a.step(10);
        expect(a.hitFor100(e)).toBe(100);
        expect(fx.statusBits(e)).toBe(0);
    });

    it('does not stay behind in the slot of a dead enemy', () => {
        arena();
        a.reveal(a.dummy(300, 0));
        a.step(2);
        for (const e of a.gs.enemies) e.hp = 0;
        a.step(3);
        const next = a.dummy(300, 0);
        a.step(2);
        expect(a.hitFor100(next)).toBe(100);
    });
});

describe('slows', () => {
    it('take the strongest one, not the product', () => {
        const free = arena().dummy(400, -200, { speed: 2 }), e = a.dummy(400, 200, { speed: 2 });
        fx.slow(e, 0.5, 600);
        fx.slow(e, 0.8, 600);
        a.step(1);
        expect(a.walked(e, 60) / 60).toBeCloseTo(1, 1);
        expect(a.walked(free, 30) / 30).toBeCloseTo(2, 1);
    });

    it('stop a stunned enemy, which cannot fire either', () => {
        const e = arena().dummy(200, 0, { type: 'SHOOTER', speed: 2 });
        fx.stun(e, 600);
        a.step(1);
        expect(a.walked(e, 200)).toBeCloseTo(0, 3);
        expect(a.enemyShots()).toHaveLength(0);
    });

    it('hold a boss back half as much', () => {
        arena();
        const boss = a.within(() => new globalThis.Boss('TANK'));
        expect(boss.isBoss).toBe(true);
        a.within(() => globalThis.enemies.push(boss));
        fx.slow(boss, 0.4, 60);
        a.step(1);
        expect(boss._moveFactor).toBeCloseTo(0.7, 5);
        fx.freeze(boss, 60);
        expect(boss.frozenTimer || 0).toBe(0);
    });
});

describe('Bleed and Drowsy', () => {
    it('stop at five stacks and tick once a second', () => {
        const e = arena(['thorn']).dummy(300, 0);
        a.bleed(e, a.host, 9);
        expect(e._thornBleedStacks).toBe(5);
        a.step(61);
        expect(e.maxHp - e.hp).toBeCloseTo(5 * 4, 3);
        a.step(400);
        expect(e._thornBleedStacks).toBe(0);
    });

    it('credit the player who applied them', () => {
        const e = arena(['water', 'thorn']).dummy(300, 0, { hp: 3 });
        let kills = 0;
        const onKill = a.partner.onKill;
        a.partner.onKill = function (...args) { kills++; return onKill.apply(this, args); };
        a.bleed(e, a.partner, 1);
        a.step(70);
        expect(a.alive()).toBe(0);
        expect(kills).toBe(1);
    });

    it('tick poison without the Poison hero in play', () => {
        const e = arena(['water']).dummy(300, 0);
        fx.applyPoison(e, a.host, 10);
        a.step(65);
        expect(e.hp).toBeLessThan(e.maxHp);
        expect(e.poisonStacks).toBeLessThan(10);
    });
});

describe('burning', () => {
    const burned = (e, owner, frames = 120) => { const { hp } = e; fx.burn(e, frames, owner); a.step(125); return hp - e.hp; };

    it('ticks 3 a second with the damage bonus of whoever lit it', () => {
        const e = arena(['fire']).dummy(300, 0);
        a.host.damageMultiplier = 1;
        expect(burned(e, a.host)).toBeCloseTo(6, 3);
        a.host.damageMultiplier = 2;
        expect(burned(e, a.host)).toBeCloseTo(12, 3);
        expect(e.burnTimer).toBe(0);
    });

    it('works on bosses', () => {
        arena(['fire']);
        const boss = a.within(() => new globalThis.Boss('TANK'));
        a.within(() => globalThis.enemies.push(boss));
        expect(burned(boss, a.host)).toBeGreaterThan(0);
    });

    it('credits the kill', () => {
        const e = arena(['water', 'fire']).dummy(300, 0, { hp: 2 });
        let kills = 0;
        const onKill = a.partner.onKill;
        a.partner.onKill = function (...args) { kills++; return onKill.apply(this, args); };
        burned(e, a.partner);
        expect(kills).toBe(1);
    });
});

describe('a hero that answers to damage', () => {
    it('hears of a lasting touch twice a second, with everything added up', () => {
        arena();
        const heard = [];
        a.host.onDamaged = dmg => heard.push(dmg);
        a.host.hp = a.host.maxHp = 1e6;
        a.each = () => a.within(() => fx.tookHit(a.host, 1));
        a.step(91);
        expect(heard).toEqual([1, 30, 30, 30]);
    });

    it('hears of shots and touches alike, for both players', () => {
        arena();
        a.partnerSafe = false;
        for (const [p, side] of [[a.host, 'host'], [a.partner, 'partner']]) {
            const heard = [];
            p.onDamaged = dmg => heard.push(dmg);
            a.enemyShot(p.x - a.host.x, p.y - a.host.y, 0.1, 0, 7);
            a.step(3);
            expect(heard, `${side}: shot`).toHaveLength(1);
            a.step(40);
            const e = a.dummy(p.x - a.host.x, p.y - a.host.y);
            a.step(3);
            expect(heard.length, `${side}: touch`).toBeGreaterThan(1);
            e.hp = 0;
        }
    });

    it('hears nothing of a hit that did not hurt', () => {
        arena();
        const heard = [];
        a.host.onDamaged = dmg => heard.push(dmg);
        a.within(() => { fx.tookHit(a.host, 0); fx.tookHit(a.host, NaN); });
        expect(heard).toEqual([]);
    });
});

describe('a touch on the partner', () => {
    const touched = (hero, prepare) => {
        arena(['water', hero]);
        a.partnerSafe = false;
        prepare(a.partner);
        const e = a.dummy(a.partner.x - a.host.x, a.partner.y - a.host.y), { hp } = a.partner;
        a.step(1);
        return { lost: hp - a.partner.hp, enemyLost: e.maxHp - e.hp };
    };

    it('hurts', () => expect(touched('fire', () => {}).lost).toBeGreaterThan(0));
    it('is held off by the Void hero\'s Realm Shift', () =>
        expect(touched('void', p => { p.inRealmShift = true; p.realmShiftTimer = 60; }).lost).toBe(0));
    it('meets Thornmail', () => expect(touched('plant', p => { p.thornmailTimer = 60; }).enemyLost).toBe(20));
});

describe('more damage for a while (The Unveiling)', () => {
    it('ends by itself, does not add up and leaves other bonuses alone', () => {
        arena();
        const base = a.host.damageMultiplier;
        a.host.empower(1.5, 60);
        a.host.empower(1.5, 90);
        expect(a.host.damageMultiplier).toBeCloseTo(base * 1.5, 6);
        a.host.damageMultiplier *= 1.1; // a level-up in the meantime
        a.step(91);
        expect(a.host.damageMultiplier).toBeCloseTo(base * 1.1, 6);
    });
});

describe('runes', () => {
    it('are read from the list of the player who uses them', () => {
        arena(['thorn', 'thorn'], { runes: ['cv_ror_thr_ice'], partnerRunes: [] });
        const mine = a.dummy(300, 0), theirs = a.dummy(-300, 0);
        a.bleed(mine, a.host, 5);
        a.bleed(theirs, a.partner, 5);
        expect(mine.frozenTimer).toBeGreaterThan(0);
        expect(theirs.frozenTimer || 0).toBe(0);
    });

    it('that link two heroes work from either list', () => {
        for (const lists of [{ runes: ['cv_ror_drm_poison'] }, { partnerRunes: ['cv_ror_drm_poison'] }]) {
            const e = arena(['poison', 'dream'], lists).dummy(300, 0);
            a.drowse(e, a.partner, 1);
            expect(a.within(() => fx.poisonMult(e))).toBe(1.5);
            a.close();
        }
    });
});

describe('heroes that slip past harm', () => {
    it('Lucid Step saves Dream once per wave, from any damage', () => {
        arena(['dream']);
        a.host.hp = 0;
        a.step(1);
        expect(a.host.hp).toBeGreaterThan(0);
        expect(a.host.lucidStepPhase).toBe(true);
        a.host.lucidStepTimer = 1;
        a.step(3);
        a.host.hp = 0;
        a.step(2);
        expect(a.host.hp).toBeLessThanOrEqual(0);
    });

    it('Monolith holds Spirit only while attacking', () => {
        arena(['spirit'], { runes: ['cv_s_e'] });
        const pushed = () => { const { x } = a.host; a.each = () => { a.host.x += 5; }; a.step(5); a.each = null; return a.host.x - x; };
        expect(pushed()).toBeGreaterThan(20);
        a.press({ shoot: true, aimAngle: 0 });
        expect(pushed()).toBeLessThan(10);
    });
});

describe('online', () => {
    it('keeps the altar runes of the DLC heroes and drops anything that is no id', () => {
        arena(['water'], { runes: ['cv_ror_lit_fire', 'c1', 'py1', 'no_such_rune', '<b>', 42, 'x'.repeat(99)] });
        expect(a.host._save.altar.active).toEqual(['cv_ror_lit_fire', 'c1', 'py1']);
    });

    it('knows the achievements and cards of every pack', () => {
        const { ACHIEVEMENTS, COLLECTOR_CARDS, DLC_REGISTRY } = globalThis;
        const packs = fs.readdirSync('dlc').filter(d => fs.existsSync(`dlc/${d}/index.js`));
        expect(Object.keys(DLC_REGISTRY).sort()).toEqual(packs.sort());
        expect(ACHIEVEMENTS.length).toBeGreaterThan(200);
        expect(Object.keys(COLLECTOR_CARDS).length).toBeGreaterThan(150);
        // The last entries are a pack's; the server used to throw both away.
        const card = Object.keys(COLLECTOR_CARDS).at(-1);
        const ach  = ACHIEVEMENTS.at(-1).id;
        arena(['water'], { save: { collection: [card, 'nope'], global: { unlockedAchievements: [ach, 'nope'] } } });
        expect(a.host._save.collection).toEqual([card]);
        expect(a.host._save.global.unlockedAchievements).toEqual([ach]);
    });

    it('starts nothing else of a pack: no timers, no bosses the server does not play', () => {
        expect(globalThis._DLC_BOSS_REGISTRY).toBeUndefined();
    });

    it('does not carry the save of the last match into the next', () => {
        arena(['time'], { runes: ['ct4'] }).close();
        arena(['time']);
        expect(a.host._mutCt4).toBeFalsy();
        expect(a.partner._save.altar.active).toEqual([]);
    });

    it('builds a hero from their own runes, not from the partner\'s', () => {
        arena(['time', 'time'], { runes: [], partnerRunes: ['ct4'] });
        expect(!!a.host._mutCt4).toBe(false);
        expect(!!a.partner._mutCt4).toBe(true);
    });

    it('lets a plain melee swing hit', () => {
        const e = arena(['fire']).dummy(60, 0);
        a.press({ melee: true, aimAngle: 0 }).step(10);
        expect(e.hp).toBeLessThan(e.maxHp);
    });

    it('hears the beat from the client: four times the damage of a shot beside it', () => {
        const shot = (beat) => {
            const e = arena(['sound']).dummy(150, 0);
            a.press({ shoot: true, aimAngle: 0, beat }).step(30);
            a.close();
            return e.maxHp - e.hp;
        };
        expect(shot(true) / shot(false)).toBeCloseTo(4, 1);
    });

    it('leaves another match alone when a wave ends', () => {
        const light = arena(['light']).host;
        const otherMatch = openArena({ heroes: ['water'] });
        light.integrity = 10;
        otherMatch.within(() => globalThis.eventBus.emit('wave:advance', 2));
        expect(light.integrity).toBe(10);
        otherMatch.close();
    });

    it('sends the marks and Dream\'s state only while there are any', () => {
        const sent = [];
        const e = arena(['dream']).dummy(300, 0);
        a.gs._emitSnapshot = (ws, msg) => sent.push(structuredClone(msg));
        const snapshot = () => { sent.length = 0; a.within(() => a.gs._sendSnapshot()); return sent[0]; };
        expect(snapshot().enemies[0].fx).toBeUndefined();
        a.bleed(e, a.host, 3);
        a.reveal(e);
        a.host.hp = 0;
        a.step(1);
        const s = snapshot();
        expect(s.enemies[0].fx).toBe(3 | 1 << 7);
        const mine = [s.p1, s.p2].find(p => p.ls);
        expect(mine.ls).toBeGreaterThan(0);
    });
});
