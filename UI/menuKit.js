// Small helpers that every menu uses. The look itself is in menus.css.

import { BASE_HERO_STATS } from '../Constants.js';
import { getHeroProfile, readableColor, luminance } from './heroRoster.js';
import { MenuBackground } from './MenuBackground.js';
import { menuIcon, hasMenuIcon, emojiIcon } from './menuIcons.js';

/** The hero's own symbol, else the emoji the hero brings along, else a neutral one. */
export function heroSymbol(hero) {
    const emoji = BASE_HERO_STATS[hero]?.icon;
    return !hasMenuIcon(hero) && emoji ? emojiIcon(emoji) : menuIcon(hero);
}

/** The hero's colour, light enough to read. */
export function heroColor(hero) {
    return readableColor(BASE_HERO_STATS[hero]?.color || '#b1b9cf');
}

/** Colours a menu (or, without `el`, all of them) for a hero. */
export function setMenuHero(hero, el = document.documentElement) {
    const color = heroColor(hero);
    el.style.setProperty('--hero', color);
    // White and yellow would flood the text with light.
    el.style.setProperty('--glow', `${Math.round(Math.max(0.15, 0.42 - 0.32 * luminance(color)) * 100)}%`);
}

/** Text for use inside innerHTML. */
export function escapeHTML(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}

/** 'BOSS_FIGHT' → 'Boss fight' */
export function sentence(id) {
    const text = String(id).replace(/_/g, ' ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export const fmt = n => Math.round(n || 0).toLocaleString('en-US');

/** One figure of a page header: the value above its label. */
export function fact(value, label) {
    return `<div class="m-fact"><b>${value}</b>${label}</div>`;
}

export function progressBar(share, color) {
    return `<span class="mm-bar"><i style="width:${(Math.min(1, share || 0) * 100).toFixed(1)}%${color ? `;background:${color}` : ''}"></i></span>`;
}

/**
 * Runs `render`, which builds the content of `container` anew, and leaves the
 * keyboard focus on the button at the same place.
 */
export function keepFocus(container, render) {
    const index = Array.from(container.querySelectorAll('button')).indexOf(document.activeElement);
    render();
    if (index !== -1) container.querySelectorAll('button')[index]?.focus();
}

/**
 * Fills a grid with one tile per hero.
 * @param {string[]} heroes hero ids; 'random' is allowed too
 */
export function renderHeroTiles(grid, heroes, chosen, onChoose) {
    keepFocus(grid, () => grid.replaceChildren(...heroes.map(hero => {
        const random = hero === 'random';
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `hero-tile${hero === chosen ? ' is-p1' : ''}`;
        tile.dataset.hero = hero;
        tile.style.setProperty('--tile', random ? '#d3d9e8' : heroColor(hero));
        tile.setAttribute('aria-pressed', hero === chosen);
        tile.innerHTML = `${random ? menuIcon('shuffle') : heroSymbol(hero)}<span class="hero-tile-name">${random ? 'Random' : getHeroProfile(hero).name}</span>`;
        tile.onclick = () => onChoose(hero);
        return tile;
    })));
}

/** The line under a form that says how it went: `look` is '', 'is-good' or 'is-bad'. */
export function setStatusLine(el, text, look = '') {
    if (!el) return;
    el.textContent = text;
    el.className = `m-status ${look}`;
}

/** Shows a page in place of the main menu. initMenu() brings the menu back. */
export function openPage(id) {
    MenuBackground.start(); // it stands still after a run
    document.getElementById('menu-overlay').style.display = 'none';
    document.getElementById(id).style.display = 'flex';
}
