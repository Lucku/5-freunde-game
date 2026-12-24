// The main menu: hero grid, the chosen hero's panel, and the labels of the play
// buttons. Layout and colours are in main-menu.css, the markup is in game.html.

import { drawHeroSprite } from '../Utils.js';
import { getMenuHeroes, countHeroesInOtherDLCs, getHeroProfile, rosterColumns, readableColor, luminance } from './heroRoster.js';
import { menuIcon, hasMenuIcon } from './menuIcons.js';

// Base values of the chosen hero: [label, stat, value that fills the bar].
const STATS = [['Health', 'hp', 120], ['Speed', 'speed', 5.5], ['Ranged', 'rangeDmg', 45], ['Melee', 'meleeDmg', 150]];
const SPRITE_RADIUS = 20; // as in the arena

const $ = id => document.getElementById(id);
const saveOf = hero => window.saveData?.[hero];
const selectedHero = () => window.selectedHeroType || 'fire';

function heroSymbol(hero) {
    const emoji = BASE_HERO_STATS[hero]?.icon;
    return !hasMenuIcon(hero) && emoji ? `<span class="mm-icon">${emoji}</span>` : menuIcon(hero);
}

class MainMenuUI {
    constructor() {
        this._tiles = new Map(); // hero → its button
        this._shownHero = null;
        if (typeof document === 'undefined') return;
        document.querySelectorAll('#start-screen [data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', menuIcon(el.dataset.icon)));
        document.fonts?.load('1em Archivo').catch(() => {}); // ready before the loading screen ends
    }

    renderHeroSelect() {
        if (!$('hero-select-container')) return;
        const heroes = getMenuHeroes();
        this._createMissingSaves(heroes);
        if (heroes.join() !== [...this._tiles.keys()].join()) this._buildTiles(heroes);
        this._markTiles(heroes);
        this._renderHero(selectedHero());

        const more = countHeroesInOtherDLCs();
        $('menu-dlc-label').textContent = more ? `${more} more heroes in DLCs` : 'DLCs';

        this.updateStoryButton();
        this.updateSkillTreeBadge();
    }

    _createMissingSaves(heroes) {
        const missing = heroes.filter(h => !window.saveData[h]);
        for (const h of missing) {
            window.saveData[h] = { level: 0, unlocked: h === 'earth' ? 1 : 0, highScore: 0, prestige: 0, maxWinPrestige: -1, storyCompleted: false, bestSpeedrunSec: null };
        }
        if (missing.length) window.saveGame?.();
    }

    _buildTiles(heroes) {
        const grid = $('hero-select-container'), columns = rosterColumns(heroes.length);
        grid.style.setProperty('--columns', columns);
        grid.style.setProperty('--rows', Math.ceil(heroes.length / columns));
        grid.classList.toggle('is-few', heroes.length <= 8);
        grid.replaceChildren();
        this._tiles.clear();
        for (const h of heroes) {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'hero-tile';
            tile.dataset.hero = h;
            tile.style.setProperty('--tile', readableColor(BASE_HERO_STATS[h].color));
            tile.innerHTML = `${heroSymbol(h)}<span class="hero-tile-name">${getHeroProfile(h).name}</span><span class="hero-tile-marks"></span>`;
            tile.onclick = () => this.selectHero(h);
            // Start loading the hero's DLC while the pointer is still on the way.
            tile.onmouseenter = () => {
                const owner = window.dlcManager?.getHeroOwnerDLC?.(h);
                if (owner) window.dlcManager.ensureDLCLoaded(owner).catch(() => {});
            };
            this._tiles.set(h, tile);
            grid.append(tile);
        }
    }

    selectHero(hero) {
        if (window.isCoopMode && window.coopP2Confirmed && hero === window.coopP2HeroType) return; // taken by player 2
        window.selectedHeroType = hero;
        this.renderHeroSelect();
        window.updateCoopUI?.();
    }

    _markTiles(heroes) {
        const coop = !!window.isCoopMode;
        const p2 = !coop ? null : window.coopP2Confirmed ? window.coopP2HeroType : heroes[window.coopP2CursorIndex];
        for (const [h, tile] of this._tiles) {
            const isP1 = h === selectedHero(), isP2 = h === p2;
            tile.classList.toggle('is-p1', isP1);
            tile.classList.toggle('is-p2', isP2);
            tile.setAttribute('aria-pressed', isP1);
            tile.lastElementChild.innerHTML = (coop && isP1 ? '<span class="mm-mark">P1</span>' : '')
                + (isP2 ? `<span class="mm-mark mm-mark-p2">P2${window.coopP2Confirmed ? ' ✓' : ''}</span>` : '');
        }
    }

    // ── The chosen hero ──────────────────────────────────────────────────────

    _renderHero(hero) {
        const stats = BASE_HERO_STATS[hero], profile = getHeroProfile(hero), save = saveOf(hero) || {};
        const color = readableColor(stats.color);
        const menu = $('start-screen');
        menu.style.setProperty('--hero', color);
        // White and yellow would flood the text with light.
        menu.style.setProperty('--glow', `${Math.round(Math.max(0.15, 0.42 - 0.32 * luminance(color)) * 100)}%`);

        $('menu-hero-name').textContent = profile.name;
        $('menu-hero-origin').textContent = [this._storyDLC(hero)?.name || 'One of the five friends', profile.difficulty].filter(Boolean).join(', ');
        $('menu-hero-text').textContent = profile.text;
        $('menu-hero-stats').innerHTML = STATS.map(([label, key, full]) => {
            const value = stats[key] || 0;
            return `<span>${label}</span><span class="mm-bar"><i style="width:${Math.min(100, value / full * 100)}%"></i></span><b>${value}</b>`;
        }).join('');

        const records = [['High score', (save.highScore || 0).toLocaleString('en-US')]];
        if (save.bestSpeedrunSec != null) records.push(['Best speedrun', this.formatSpeedrunTime(save.bestSpeedrunSec)]);
        if (save.prestige > 0) records.push(['Hard mode', save.prestige]);
        $('menu-hero-records').innerHTML = records.map(([label, value]) => `<div><b>${value}</b>${label}</div>`).join('');

        if (hero === this._shownHero) return;
        const first = this._shownHero === null;
        this._shownHero = hero;
        this._drawFigure(stats.color);
        const still = window.gameConfig?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!first && !still) {
            $('menu-hero-figure').animate([{ transform: 'scale(0.9)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.3, 1.7, 0.5, 1)' });
        }
    }

    /** The figure from the arena, large and looking at the player. */
    _drawFigure(color) {
        const canvas = $('menu-hero-canvas'), ctx = canvas.getContext('2d');
        const scale = canvas.width / (SPRITE_RADIUS * 2.6);
        ctx.reset();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(scale, scale);
        ctx.rotate(Math.PI / 2);
        drawHeroSprite(ctx, color, SPRITE_RADIUS);
    }

    updateSkillTreeBadge() {
        const badge = $('skill-tree-badge');
        if (!badge) return;
        const save = saveOf(selectedHero());
        const points = save ? (save.level || 0) - (save.unlocked || 0) : 0;
        badge.style.display = points > 0 ? '' : 'none';
        badge.textContent = points;
    }

    // ── Play buttons ─────────────────────────────────────────────────────────

    isSpeedrunUnlocked(heroType) {
        if (!heroType) return false;
        const sd = window.saveData;
        if (!sd) return false;
        const BASE    = ['fire', 'water', 'ice', 'plant', 'metal'];
        const CHAOS   = ['gravity', 'void'];
        const FORTUNE = ['spirit', 'chance'];
        let group;
        if (BASE.includes(heroType))    group = BASE;
        else if (CHAOS.includes(heroType))   group = CHAOS;
        else if (FORTUNE.includes(heroType)) group = FORTUNE;
        else group = [heroType];
        return group.some(h => !!(sd[h] && sd[h].storyCompleted === true));
    }

    formatSpeedrunTime(totalSec) {
        if (totalSec == null || !isFinite(totalSec) || totalSec < 0) return '--:--';
        const m = Math.floor(totalSec / 60);
        const s = Math.floor(totalSec % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    /** The loaded DLC a hero belongs to, if any. */
    _storyDLC(hero) {
        const dlcs = window.gameContext.registries.dlcs || {};
        return Object.values(dlcs).find(dlc => dlc && dlc.name && (dlc.hero === hero || dlc.heroes?.includes(hero))) || null;
    }

    setButton(id, title, note) {
        const btn = $(id);
        if (!btn) return;
        btn.querySelector('b').textContent = title;
        btn.querySelector('small').textContent = note;
    }

    updateStoryButton() {
        const btn = $('btn-story-mode');
        if (!btn) return;
        const hero = selectedHero(), dlc = this._storyDLC(hero);
        // Character packs have no story: the main button starts a standard run
        // and the separate Standard button would be the same thing twice.
        const noStory = !!dlc?.noStoryMode;
        this.setButton('btn-story-mode', noStory ? 'Standard run' : 'Story mode', noStory ? 'This hero has no story' : dlc?.name || 'The five friends');
        btn.setAttribute('onclick', noStory ? "checkNewGame('STANDARD')" : "checkNewGame('STORY')");
        $('btn-standard-run').style.display = noStory ? 'none' : '';

        // Unlocked per hero by the first story victory. Solo only.
        const speedrun = this.isSpeedrunUnlocked(hero) && !noStory && !window.isCoopMode && !window.isOnlineMode;
        $('btn-speedrun-mode').style.display = speedrun ? '' : 'none';
        const best = saveOf(hero)?.bestSpeedrunSec;
        this.setButton('btn-speedrun-mode', 'Story speedrun', best != null ? `Your best: ${this.formatSpeedrunTime(best)}` : 'Against the clock');
    }

    /** Daily and weekly challenge: playable once per period. */
    updateChallenges({ dailyDone, weeklyDone }) {
        this.setButton('daily-challenge-btn', 'Daily challenge', dailyDone ? 'Done for today' : 'New rules every day');
        this.setButton('weekly-challenge-btn', 'Weekly challenge', weeklyDone ? 'Done for this week' : 'Longer and harder');
        $('daily-challenge-btn').disabled = dailyDone;
        $('weekly-challenge-btn').disabled = weeklyDone;
    }
}

const mainMenuUI = new MainMenuUI();
window.renderHeroSelect = () => mainMenuUI.renderHeroSelect();
window.updateStoryButton = () => mainMenuUI.updateStoryButton();
window.isSpeedrunUnlocked = (heroType) => mainMenuUI.isSpeedrunUnlocked(heroType);

export { MainMenuUI, mainMenuUI };
export default mainMenuUI;
