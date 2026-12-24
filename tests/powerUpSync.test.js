import { describe, it, expect, beforeEach } from 'vitest';
import { createRunState } from '../RunState.js';
import { mulberry32 } from '../Utils.js';
import { spawnPowerUp, killPowerUp, syncPowerUps } from '../core/systems/powerUpSystem.js';

// Online co-op: the server owns power-ups and names them by a stable id in
// snapshots; clients mirror that set (core/systems/powerUpSystem.js).

describe('power-up ids + online mirror', () => {
    let rs;
    beforeEach(() => {
        rs = createRunState();
        rs.rng = () => 0.5;
        globalThis.arena = { width: 3000, height: 3000, checkCollision: () => false };
    });

    it('every spawn gets a fresh id that follows its slot on swap-with-last', () => {
        spawnPowerUp(rs); spawnPowerUp(rs); spawnPowerUp(rs);
        expect([...rs.powerUpId.slice(0, 3)]).toEqual([1, 2, 3]);
        const x3 = rs.powerUpX[2];
        killPowerUp(rs, 0); // last (id 3) moves into slot 0
        expect(rs.powerUpCount).toBe(2);
        expect(rs.powerUpId[0]).toBe(3);
        expect(rs.powerUpX[0]).toBe(x3);
        spawnPowerUp(rs);
        expect(rs.powerUpId[2]).toBe(4); // ids are never reused
    });

    it('syncPowerUps mirrors the server list, skipping locally picked ids', () => {
        spawnPowerUp(rs); // a stale local one is replaced
        syncPowerUps(rs, [[7, 100, 200, 2], [9, 300, 400, 4], [11, 500, 600, 0]], new Map([[9, {}]]));
        expect(rs.powerUpCount).toBe(2);
        expect([rs.powerUpId[0], rs.powerUpX[0], rs.powerUpY[0], rs.powerUpType[0]]).toEqual([7, 100, 200, 2]);
        expect([rs.powerUpId[1], rs.powerUpType[1]]).toEqual([11, 0]);
        const bob = rs.powerUpOscill[0];
        syncPowerUps(rs, [[7, 100, 200, 2]]);
        expect(rs.powerUpOscill[0]).toBe(bob); // stable bob phase per id across snapshots
        syncPowerUps(rs, []);
        expect(rs.powerUpCount).toBe(0);
    });
});

describe('power-up places', () => {
    const places = (seed, math) => {
        const real = Math.random;
        Math.random = math;
        try {
            const rs = createRunState();
            let draws = 0;
            const rng = mulberry32(seed);
            rs.rng = () => { draws++; return rng(); };
            for (let i = 0; i < 3; i++) spawnPowerUp(rs);
            return { draws, at: [0, 1, 2].map(i => [rs.powerUpX[i], rs.powerUpY[i], rs.powerUpType[i]]) };
        } finally {
            Math.random = real;
        }
    };

    it('follow the run, not Math.random', () => {
        expect(places(7, () => 0.1)).toEqual(places(7, () => 0.9));
        expect(places(7, () => 0.1).at).not.toEqual(places(8, () => 0.1).at);
    });

    it('take one of the run\'s random numbers each, however often a spot is blocked', () => {
        const free = places(7, Math.random);
        const { checkCollision } = globalThis.arena;
        let n = 0;
        globalThis.arena.checkCollision = () => n++ % 3 !== 2;
        const blocked = places(7, Math.random);
        globalThis.arena.checkCollision = checkCollision;
        expect(free.draws).toBe(3);
        expect(blocked.draws).toBe(3);
        expect(blocked.at.map(p => p[2])).toEqual(free.at.map(p => p[2]));
    });
});
