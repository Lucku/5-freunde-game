import { ALTAR_TREE } from './AltarData.js';
import { getHeroProfile } from './UI/heroRoster.js';
import { menuIcon } from './UI/menuIcons.js';
import { heroColor, heroSymbol, keepFocus, openPage } from './UI/menuKit.js';

const RUNE_NAMES = { 1: 'Rune I', 3: 'Rune II', 5: 'Rune III' };

class Altar {
    constructor() {
        this.selectorEl = null;
        this.contentEl  = null;
        this.selected   = null;
    }

    _initEls() {
        this.selectorEl = document.getElementById('altar-hero-selector');
        this.contentEl  = document.getElementById('altar-content');
    }

    _active() {
        if (!saveData.altar) saveData.altar = { active: [] };
        return saveData.altar.active;
    }

    _prestige(hero) {
        return (saveData[hero] && saveData[hero].prestige) ? saveData[hero].prestige : 0;
    }

    getEligibleHeroes() {
        return Object.keys(ALTAR_TREE)
            .filter(h => h !== 'convergence' && this._prestige(h) >= 1);
    }

    render() {
        this._initEls();
        if (!this.selectorEl || !this.contentEl) return;

        const heroes = this.getEligibleHeroes();
        if (!heroes.includes(this.selected)) this.selected = heroes[0] || null; // keep selection valid

        keepFocus(this.selectorEl, () => this.selectorEl.replaceChildren(...heroes.map(hero => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = hero === this.selected ? 'active' : '';
            btn.style.setProperty('--hero', heroColor(hero));
            btn.innerHTML = `${heroSymbol(hero)}${getHeroProfile(hero).name}<small>Hard mode ${this._prestige(hero)}</small>`;
            btn.onclick = () => this.selectHero(hero);
            return btn;
        })));
        keepFocus(this.contentEl, () => this.renderContent());
    }

    selectHero(hero) {
        this.selected = hero;
        this.render();
    }

    renderContent() {
        const hero = this.selected;
        if (!hero) {
            this.contentEl.innerHTML = '<p class="m-empty">Unlock hard mode 1 with any hero to get their first rune. You do that in the skill tree.</p>';
            return;
        }
        this.contentEl.style.setProperty('--hero', heroColor(hero));

        const runes = ALTAR_TREE[hero].map(node =>
            this._rune(node, RUNE_NAMES[node.req] || 'Rune', this._prestige(hero) >= node.req, `Needs hard mode ${node.req}`));

        // Runes that need several heroes, this one among them.
        const shared = ALTAR_TREE.convergence.filter(node => hero in node.req).map(node => {
            const needs = Object.entries(node.req);
            return this._rune(node, needs.map(([h, level]) =>
                `<span class="rune-need${this._prestige(h) >= level ? ' is-met' : ''}" style="--hero: ${heroColor(h)}">${heroSymbol(h)}${getHeroProfile(h).name} ${level}</span>`).join(''),
            needs.every(([h, level]) => this._prestige(h) >= level), 'Needs these hard modes');
        });

        this.contentEl.innerHTML = '<div class="runes"></div>' + (shared.length ? '<h2 class="m-h2">Convergence runes</h2><div class="runes"></div>' : '');
        const [own, convergence] = this.contentEl.querySelectorAll('.runes');
        own.append(...runes);
        convergence?.append(...shared);
    }

    _rune(node, heading, unlocked, need) {
        const on = this._active().includes(node.id);
        const [name, text] = node.desc.includes(': ') ? node.desc.split(/: (.*)/s) : [node.name, node.desc];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `rune m-card${on && unlocked ? ' is-on' : ''}`;
        btn.innerHTML = `
            <span class="rune-heading">${heading}</span>
            ${name ? `<b>${name}</b>` : ''}
            <span>${text}</span>
            ${node.team ? `<span class="rune-team">${menuIcon('users')}Needs both heroes in play</span>` : ''}
            ${unlocked ? `<span class="m-toggle${on ? ' active' : ''}">${on ? 'On' : 'Off'}</span>` : `<span class="rune-locked">${menuIcon('lock')}${need}</span>`}
        `;
        if (unlocked) {
            btn.setAttribute('aria-pressed', on);
            btn.onclick = () => this.toggleNode(node.id);
        } else {
            btn.setAttribute('aria-disabled', true);
        }
        return btn;
    }

    toggleNode(id) {
        const active = this._active();
        const index  = active.indexOf(id);
        if (index === -1) active.push(id);
        else              active.splice(index, 1);
        saveGame();
        this.render();
    }
}

const altarUI = new Altar();

window.openAltar = function () {
    openPage('altar-screen');
    altarUI.render();
    if (window.setUIState) window.setUIState('ALTAR');
};

window.closeAltar = function () {
    document.getElementById('altar-screen').style.display = 'none';
    if (window.initMenu) window.initMenu();
};

export { Altar };
export default Altar;
if (typeof window !== 'undefined') {
    window.Altar = Altar;
    window.altarUI = altarUI;
}
