// An enemy takes aim before it shoots. The picture is made from its cooldown
// (render/rigs.js); online the snapshots carry the last steps of it. The bomb's
// circle on the ground is the reach of the rule.
import { afterEach, expect, it } from 'vitest';
import { openArena } from './support/simArena.js';
import { BOMB, WINDUP_STEPS } from '../core/systems/enemySystem.js';

let a;
afterEach(() => a?.close());

function snapshots() {
    const sent = [];
    a.gs._emitSnapshot = (ws, msg) => sent.push(structuredClone(msg));
    return () => { sent.length = 0; a.within(() => a.gs._sendSnapshot()); return sent[0].enemies; };
}

it('sends the cooldown of a shooter and of a boss only in the last steps before a shot', () => {
    a = openArena({ heroes: ['fire'] });
    const shooter = a.dummy(200, 0, { type: 'SHOOTER' }), other = a.dummy(-200, 0, { type: 'TOXIC' });
    const boss = a.within(() => { const b = new globalThis.Boss('TANK'); globalThis.enemies.unshift(b); return b; });
    const ids = { shooter: shooter._id, boss: boss._id, other: other._id }, take = snapshots();
    const wu = (name, cooldown) => {
        shooter.shootCooldown = other.shootCooldown = boss.attackCooldown = cooldown;
        return take().find(e => e._id === ids[name]).wu;
    };
    for (const name of ['shooter', 'boss']) {
        expect(wu(name, WINDUP_STEPS + 1), name).toBeUndefined();
        expect(wu(name, WINDUP_STEPS), name).toBe(WINDUP_STEPS);
        expect(wu(name, 5), name).toBe(5);
        expect(wu(name, 0), name).toBeUndefined();
    }
    expect(wu('other', 10)).toBeUndefined(); // its cooldown is no aim: it drips poison
});

it('a bomber hurts everybody inside its circle and nobody outside, online too', () => {
    const lost = distance => {
        a = openArena({ heroes: ['fire'] });
        a.partnerSafe = false;
        const e = a.dummy(BOMB.trigger - 5, 0, { type: 'BOMBER' }), life = a.partner.hp;
        a.each = () => { a.partner.x = e.x + distance; a.partner.y = e.y; };
        a.step(1);
        const hurt = life - a.partner.hp;
        a.close();
        return hurt;
    };
    expect(lost(BOMB.reach - 3)).toBeGreaterThan(0);
    expect(lost(BOMB.reach + 3)).toBe(0);
});
