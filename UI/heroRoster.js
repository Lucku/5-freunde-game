// The heroes of the main menu: who is shown, in which order, and what the menu
// says about them. Player 2's cursor (game.js) walks the same list.

import { BASE_HERO_STATS } from '../Constants.js';

const FRIENDS = ['fire', 'water', 'ice', 'plant', 'metal'];
const HIDDEN = new Set(['black', 'green_goblin', 'makuta']); // debug hero, Evil Mode villains
const SECRET = 'love'; // found in the Maze of Time
const NAMES = { green_goblin: 'Goblin' }; // where the id is not the name
const DIFFICULTY = ['', 'Very easy', 'Easy', 'Medium', 'Hard', 'Very hard'];

// [difficulty as in the manual, playstyle in one line]
const PROFILES = {
    fire:      [2, 'Balanced all-rounder. Good speed, good damage, and explosions that clear a crowd.'],
    water:     [2, 'Keeps enemies at bay with heavy knockback and rapid fire.'],
    ice:       [3, 'Freezes the whole screen, then shatters what stands still.'],
    plant:     [3, 'Holds its ground, heals, and grows turrets that fight along.'],
    metal:     [3, 'Slow, tough and hard-hitting. Walk in and slam.'],
    earth:     [5, 'Turns into a rolling boulder that hits harder the longer it rolls straight.'],
    lightning: [2, 'Moving builds up charge. A charged shot jumps through the whole field.'],
    gravity:   [3, 'Every kill adds mass. Spend it on a black hole that swallows the wave.'],
    void:      [4, 'A melee assassin. Dashes into weakened enemies and executes them.'],
    air:       [0, 'Never stands still. Throws chakrams that curve back.'],
    spirit:    [4, 'Stand still to gather peace, then become untouchable.'],
    chance:    [4, 'Every attack is a roll of the dice. More luck, better odds.'],
    sound:     [5, 'Attack on the beat. In sync, damage and speed soar.'],
    poison:    [5, 'Stacks poison and mixes flasks. Weak hits, deadly over time.'],
    time:      [4, 'Slows the battlefield, but every use fractures the timeline further.'],
    love:      [0, 'Found at the end of the Maze of Time.'],
    psycho:    [4, 'A glass cannon. The more it hurts, the wilder he gets.'],
    mirror:    [3, 'Raises a mirror shield and sends every shot back.'],
    smoke:     [3, 'Each dash leaves a cloud where enemies slow down and lose you.'],
    light:     [4, 'Strong while the mask holds. Every attack cracks it.'],
    thorn:     [5, 'Every attack costs blood. Every kill gives some back.'],
    dream:     [4, 'Fast and fragile. Slows everyone nearby and slips past death.'],
};

const dlcHeroes = () => Object.values(globalThis.window?.dlcManager?.availableDLCs || {}).flatMap(dlc => dlc.heroes || []);

/** Heroes the player can choose. The order never depends on which DLC loaded first. */
export function getMenuHeroes() {
    const loveFound = !!globalThis.window?.saveData?.[SECRET]?.unlocked;
    const order = [...FRIENDS, ...dlcHeroes()];
    const place = h => { const i = order.indexOf(h); return i === -1 ? order.length : i; };
    return Object.keys(BASE_HERO_STATS)
        .filter(h => !HIDDEN.has(h) && (h !== SECRET || loveFound))
        .sort((a, b) => place(a) - place(b) || a.localeCompare(b));
}

/** How many heroes wait in DLCs that are switched off. The secret one is not given away. */
export function countHeroesInOtherDLCs() {
    return dlcHeroes().filter(h => PROFILES[h] && h !== SECRET && !BASE_HERO_STATS[h]).length;
}

export function getHeroProfile(hero) {
    const [difficulty, text] = PROFILES[hero] || [0, BASE_HERO_STATS[hero]?.description || ''];
    return { name: NAMES[hero] || hero.charAt(0).toUpperCase() + hero.slice(1), difficulty: DIFFICULTY[difficulty], text };
}

/** Columns of the hero grid: one row for a few heroes, never more than three rows for up to 30. */
export function rosterColumns(count) {
    if (count <= 8) return Math.max(count, 1);
    return count <= 24 ? 8 : 10;
}

const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** WCAG luminance of `#rrggbb`, 0 to 1. */
export function luminance(hex) {
    const [r, g, b] = toRgb(hex).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const MIN_LUMINANCE = 0.23; // 4.5 : 1 on a tile, and for dark text on the colour

/** The hero's colour, lighter where needed (Void, Thorn, Mirror) but with the same hue. */
export function readableColor(hex) {
    const [r, g, b] = toRgb(hex).map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let hue = 0;
    if (d) hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    let light = (max + min) / 2;
    const saturation = d ? d / (1 - Math.abs(2 * light - 1)) : 0;
    let color = hex.toLowerCase();
    while (luminance(color) < MIN_LUMINANCE && light < 1) {
        light += 0.01;
        const a = saturation * Math.min(light, 1 - light);
        const channel = n => {
            const k = (n + hue * 2) % 12;
            return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
        };
        color = `#${channel(0)}${channel(8)}${channel(4)}`;
    }
    return color;
}
