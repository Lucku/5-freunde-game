// What an online client sends each frame. Key presses for melee, dash and
// special act in the key handler, past the controller whose input is recorded:
// for a long time the server never heard of them.
import { afterAll, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';

let nm, sent;
beforeAll(async () => {
    vi.stubGlobal('window', { gameConfig: {}, SYMPHONY_STATE: { onBeat: false } });
    const { NetworkManager } = await import('../Managers/NetworkManager.js');
    nm = new NetworkManager();
    nm.send = (msg) => sent.push(msg);
});
beforeEach(() => { sent = []; });
afterAll(() => vi.unstubAllGlobals());

const idle = { x: 0, y: 0, aimAngle: 0, shoot: false, melee: false, dash: false, special: false };

describe('online input', () => {
    it.each(['melee', 'dash', 'special'])('sends a %s key press exactly once', (action) => {
        nm.latchAction(action);
        nm.latchInput(idle); // the controller reports nothing in the same frame
        nm.flushInput();
        nm.flushInput();
        expect(sent.map(m => m[action])).toEqual([true, false]);
    });

    it('goes through that path for every action key', () => {
        const handler = readFileSync('game.js', 'utf8').split('inputManager.onKeyDown = e => {')[1].split('// --- DEBUG KEYS')[0];
        for (const [action, call] of [['melee', 'melee()'], ['dash', 'dash()'], ['special', 'useSpecial()']]) {
            expect(handler).toContain(`_playerKey('${action}', () => runState.player.${call})`);
        }
    });

    it('tells the server when Sound is on the beat', () => {
        nm.flushInput();
        window.SYMPHONY_STATE.onBeat = true;
        nm.flushInput();
        expect(sent.map(m => m.beat)).toEqual([false, true]);
    });
});
