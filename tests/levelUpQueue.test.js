import { describe, it, expect, beforeEach, vi } from 'vitest';

// A boss pays both players in the same step, and a kill can follow in that step.
// Every level-up needs its own choice, and the game waits until all are made.

const element = () => ({
    style: { setProperty() {} }, children: [], innerHTML: '', textContent: '',
    appendChild(c) { this.children.push(c); },
});

let screen, cards, prompt, levelUpUI;

beforeEach(async () => {
    vi.resetModules();
    screen = element(); prompt = element(); cards = element();
    Object.defineProperty(cards, 'innerHTML', { set() { cards.children.length = 0; } });
    const byId = { 'levelup-screen': screen, 'levelup-prompt': prompt, 'upgrade-options': cards };
    vi.stubGlobal('document', { getElementById: id => byId[id] ?? element(), createElement: element, documentElement: element() });
    vi.stubGlobal('window', globalThis);
    Object.assign(globalThis, {
        uiState: 'GAME', setUIState(s) { globalThis.uiState = s; },
        isCoopMode: true, isOnlineMode: false, isLevelingUp: false,
        gameContext: { registries: { callHero() {}, getHero() {} } },
        _afterUpgradeChosen: undefined, currentRunStats: undefined,
        player: { type: 'fire', runBuffs: { speed: 0 }, speedMultiplier: 1 },
        player2: { type: 'water', runBuffs: { speed: 0 }, speedMultiplier: 1 },
    });
    levelUpUI = (await import('../UI/LevelUp.js')).levelUpUI;
});

const OPTIONS = [{ id: 'speed', title: 'Swiftness', desc: '', icon: '👟' }];
const levelUp = p => { globalThis.isLevelingUp = true; levelUpUI.showLevelUp(p, OPTIONS); };
const choose = () => cards.children[0].onclick();

describe('level-ups in the same step', () => {
    it('are chosen one after the other, each by its player', () => {
        levelUp(player);
        levelUp(player2);
        expect(prompt.textContent).toContain('Player 1');
        expect(levelingUpPlayer).toBe(player);

        choose();
        expect(player.speedMultiplier).toBeCloseTo(1.1);
        expect(player2.speedMultiplier).toBe(1);
        expect(prompt.textContent).toContain('Player 2');
        expect(levelingUpPlayer).toBe(player2);
        expect([uiState, isLevelingUp]).toEqual(['LEVELUP', true]); // the game still waits

        choose();
        expect(player2.speedMultiplier).toBeCloseTo(1.1);
        expect([uiState, isLevelingUp, screen.style.display]).toEqual(['GAME', false, 'none']);
    });

    it('count twice for the same player', () => {
        levelUp(player);
        levelUp(player);
        choose();
        choose();
        expect(player.speedMultiplier).toBeCloseTo(1.2);
        expect(uiState).toBe('GAME');
    });

    it('online, a repeated prompt replaces the open one', () => {
        globalThis.isOnlineMode = true;
        globalThis.networkManager = { send: vi.fn() };
        levelUp(player);
        levelUp(player); // after a reconnect
        choose();
        expect(uiState).toBe('GAME');
        expect(networkManager.send).toHaveBeenCalledTimes(1);
    });
});
