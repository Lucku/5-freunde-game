import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

// The main menu's hero list. Player 2's cursor walks the same list, so whoever
// is in it can be picked, and whoever is not can't.

const FRIENDS = ['fire', 'water', 'ice', 'plant', 'metal'];
const ORDER = [
    ...FRIENDS, 'earth', 'lightning', 'gravity', 'void', 'air', 'spirit', 'chance', 'sound', 'poison',
    'time', 'psycho', 'mirror', 'smoke', 'light', 'thorn', 'dream',
];

// `BASE_HERO_STATS['earth'] = { … color: '#…'` in the DLC files.
const dlcColors = {};
for (const file of execSync("git ls-files 'dlc/*.js'", { encoding: 'utf8' }).trim().split('\n')) {
    for (const [, hero, color] of readFileSync(file, 'utf8').matchAll(/BASE_HERO_STATS\['(\w+)'\]\s*=\s*\{[^}]*?color:\s*'(#[0-9a-fA-F]{6})'/g)) dlcColors[hero] = color;
}

const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

describe('main menu hero list', () => {
    let roster, icons, STATS, original;

    beforeAll(async () => {
        globalThis.window = globalThis.window || {};
        ({ BASE_HERO_STATS: STATS } = await import('../Constants.js'));
        const { DLCManager } = await import('../dlc/DLCManager.js');
        window.dlcManager = new DLCManager();
        roster = await import('../UI/heroRoster.js');
        icons = await import('../UI/menuIcons.js');
    });
    beforeEach(() => { original = { ...STATS }; window.saveData = {}; });
    afterEach(() => { for (const h of Object.keys(STATS)) if (!original[h]) delete STATS[h]; });

    const load = heroes => heroes.forEach(h => { STATS[h] = { color: dlcColors[h] || '#808080' }; });
    const dlcHeroes = Object.keys(dlcColors);

    it('finds the heroes of all DLCs', () => {
        expect(dlcHeroes.sort()).toEqual([...ORDER.slice(5), 'love'].sort());
    });

    it('shows the five friends without DLCs', () => {
        expect(roster.getMenuHeroes()).toEqual(FRIENDS);
        expect(roster.countHeroesInOtherDLCs()).toBe(ORDER.length - 5);
    });

    it('keeps the same order whichever DLC loads first', () => {
        load([...dlcHeroes].sort());
        expect(roster.getMenuHeroes()).toEqual(ORDER);
        expect(roster.countHeroesInOtherDLCs()).toBe(0);
        dlcHeroes.forEach(h => delete STATS[h]);
        load([...dlcHeroes].sort().reverse());
        expect(roster.getMenuHeroes()).toEqual(ORDER);
    });

    it('never offers the debug hero or the villains', () => {
        load([...dlcHeroes, 'black', 'green_goblin', 'makuta']);
        window.saveData = { love: { unlocked: true } };
        for (const h of ['black', 'green_goblin', 'makuta']) expect(roster.getMenuHeroes()).not.toContain(h);
    });

    it('shows Love only after it was found', () => {
        load(dlcHeroes);
        expect(roster.getMenuHeroes()).not.toContain('love');
        window.saveData = { love: { unlocked: 1 } };
        expect(roster.getMenuHeroes()).toEqual(ORDER.toSpliced(ORDER.indexOf('time') + 1, 0, 'love'));
    });

    it('puts heroes it does not know last and still describes them', () => {
        load([...dlcHeroes, 'zebra', 'acid']);
        STATS.acid.description = 'Burns.';
        expect(roster.getMenuHeroes().slice(-2)).toEqual(['acid', 'zebra']);
        expect(roster.getHeroProfile('acid')).toEqual({ name: 'Acid', difficulty: '', text: 'Burns.' });
        expect(icons.hasMenuIcon('acid')).toBe(false);
        expect(icons.menuIcon('acid')).toBe(icons.menuIcon('hero'));
    });

    it('has a symbol of its own and a text for every hero', () => {
        const heroes = [...ORDER, 'love'];
        expect(heroes.filter(h => !icons.hasMenuIcon(h))).toEqual([]);
        expect(new Set(heroes.map(icons.menuIcon)).size).toBe(heroes.length);
        load(dlcHeroes);
        expect(heroes.filter(h => !roster.getHeroProfile(h).text)).toEqual([]);
    });

    it('makes every hero colour readable', () => {
        load(dlcHeroes);
        const dark = roster.luminance('#0b0d18');
        const tile = roster.luminance('#1a1c26'); // a tile on the menu background
        for (const h of [...ORDER, 'love']) {
            const l = roster.luminance(roster.readableColor(STATS[h].color));
            expect(contrast(l, dark), `${h}: dark text on the colour`).toBeGreaterThanOrEqual(4.5);
            expect(contrast(l, tile), `${h}: the colour on a tile`).toBeGreaterThanOrEqual(4.5);
        }
        expect(roster.readableColor('#f1c40f')).toBe('#f1c40f'); // bright colours stay as they are
    });

    it('needs at most three rows for 30 heroes', () => {
        for (let n = 1; n <= 30; n++) expect(Math.ceil(n / roster.rosterColumns(n))).toBeLessThanOrEqual(3);
        expect(roster.rosterColumns(5)).toBe(5);
        expect(roster.rosterColumns(21)).toBe(8);
    });
});
