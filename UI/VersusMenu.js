import { BASE_HERO_STATS } from '../Constants.js';
import { showMessage } from './dialog.js';
import { getHeroProfile, getMenuHeroes } from './heroRoster.js';
import { heroColor, heroSymbol, openPage, renderHeroTiles } from './menuKit.js';

const BIOME_META = {
    random:  { name: 'Random',    rgb: '180,180,180' },
    fire:    { name: 'Volcano',   rgb: '231,76,60'   },
    water:   { name: 'Ocean',     rgb: '52,152,219'  },
    ice:     { name: 'Tundra',    rgb: '200,220,240' },
    plant:   { name: 'Forest',    rgb: '46,204,113'  },
    metal:   { name: 'Factory',   rgb: '149,165,166' },
    rock:    { name: 'Canyon',    rgb: '180,120,60'  },
    cloud:   { name: 'Sky',       rgb: '64,224,208'  },
    chaos:   { name: 'Void',      rgb: '155,89,182'  },
    sound:   { name: 'Harmonic',  rgb: '129,212,250' },
    poison:  { name: 'Bog',       rgb: '139,195,74'  },
    generic: { name: 'Ruins',     rgb: '140,130,120' },
    time:    { name: 'Continuum', rgb: '160,100,240' },
    love:    { name: 'Heartlands', rgb: '240,100,150' },
};
const VILLAINS = ['green_goblin', 'makuta'];
const MODES = { NORMAL: 'vs-online-standard-btn', STORY: 'vs-online-story-btn', VERSUS: 'vs-online-versus-btn' };

const $ = id => document.getElementById(id);

// One page, three uses: against the computer, two players at this computer, and
// hero and mode before an online match.
class VersusMenuUI {
    constructor() {
        this.opponent = 'random';
        this.biome = 'random';
        this.is2PVersus = false;
        this._isOnline = false;
        this._isOnlineHost = false;
        this._onlineMode = 'NORMAL';
    }

    /** @param {string} heroesLabel heading above the heroes; without it there are none to choose */
    _show({ title, text, heroesLabel, arenas = true, start }) {
        $('vs-title').textContent = title;
        $('vs-text').textContent = text;
        $('vs-heroes').hidden = !heroesLabel;
        $('vs-heroes-label').textContent = heroesLabel || '';
        $('vs-arenas').hidden = !arenas;
        $('vs-online-info').hidden = !this._isOnline;
        $('vs-back').hidden = this._isOnline; // the match is set up, nobody can back out
        $('versus-start-btn').hidden = !start;
        $('versus-start-btn').textContent = start || '';
        this.renderOpponents();
        this.renderBiomes();
        openPage('versus-selection-screen');
        window.setUIState?.('VERSUS');
    }

    _hide() {
        $('versus-selection-screen').style.display = 'none';
        this.is2PVersus = false;
    }

    open() {
        this._show({ title: 'Versus', text: 'Choose your opponent and the arena', heroesLabel: 'Opponent', start: 'Fight' });
    }

    /** Both heroes were already chosen in the main menu. */
    open2PVersus() {
        this.is2PVersus = true;
        this._show({ title: 'Versus', text: 'Choose the arena, then fight each other', start: 'Fight' });
    }

    close() {
        this._hide();
        window.initMenu?.();
    }

    _heroes() {
        const villains = !this._isOnline && window.saveData?.global?.evil_mode_beaten > 0;
        return [...getMenuHeroes(), ...(villains ? VILLAINS.filter(h => BASE_HERO_STATS[h]) : [])];
    }

    renderOpponents() {
        const heroes = this._isOnline ? this._heroes() : ['random', ...this._heroes()];
        renderHeroTiles($('versus-opponent-grid'), heroes, this.opponent, hero => this.selectOpponent(hero));
    }

    renderBiomes() {
        const eoeActive = !!window.dlcManager?.isDLCActive('echos_of_eternity');
        const biomes = ['random', 'fire', 'water', 'ice', 'plant', 'metal', 'rock', 'cloud', 'chaos', 'sound', 'poison', 'generic',
            ...(eoeActive ? ['time'] : []), ...(eoeActive && window.saveData?.love?.unlocked ? ['love'] : [])];
        $('versus-biome-grid').replaceChildren(...biomes.map(id => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.id = id;
            btn.style.setProperty('--dot', `rgb(${BIOME_META[id].rgb})`);
            btn.textContent = BIOME_META[id].name;
            btn.onclick = () => this.selectBiome(id);
            return btn;
        }));
        this._markBiome();
    }

    _markBiome() {
        for (const btn of $('versus-biome-grid').children) {
            btn.classList.toggle('active', btn.dataset.id === this.biome);
            btn.setAttribute('aria-pressed', btn.dataset.id === this.biome);
        }
    }

    /** The opponent, or online the player's own hero. */
    selectOpponent(id) {
        this.opponent = id;
        this.renderOpponents();
        if (this._isOnline) window.networkManager?.selectHero(id);
    }

    selectBiome(id) {
        this.biome = id;
        this._markBiome();
    }

    start() {
        if (this._isOnline) { this.startOnlineGame(); return; }
        if (this.is2PVersus) {
            const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
            if (pads.length < 2) {
                showMessage('Connect two controllers', 'In this mode both players need one.');
                return;
            }
            window.is2PlayerVersus = true;
        } else {
            const heroes = this._heroes();
            window.selectedOpponent = this.opponent === 'random' ? heroes[Math.floor(Math.random() * heroes.length)] : this.opponent;
        }
        window.selectedBiome = this.biome;
        this._hide();
        window.startGame?.('VERSUS');
    }

    // ── Online pre-game (hero pick + mode select) ─────────────────────────────

    openOnlinePreGame(msg) {
        const nm = window.networkManager;
        const host = nm.isHost();
        this._isOnline = true;
        this._isOnlineHost = host;
        this._onlineMode = 'NORMAL';
        this._onlinePartnerHero = host ? msg.guestHero : msg.hostHero;
        this._onlinePartnerName = host ? msg.guestUsername : msg.hostUsername;
        this._offlineOpponent = this.opponent;
        this.opponent = host ? msg.hostHero : msg.guestHero;

        const add = (type, fn) => this._onlineUnsubscribe.push(nm.on(type, fn));
        this._onlineUnsubscribe = [];
        add('HERO_UPDATE', m => {
            if (m.player !== (host ? 'guest' : 'host')) return;
            this._onlinePartnerHero = m.hero;
            this._updateOnlinePartner();
        });
        add('MODE_UPDATE', m => { this._onlineMode = m.mode || 'NORMAL'; this._updateOnlineMode(); });
        add('GAME_START', m => { this.closeOnline(); window.startOnlineGame?.(m); });

        $('vs-online-mode-btns').hidden = !host;
        $('vs-online-guest-mode-label').hidden = host;
        this._updateOnlinePartner();
        this._updateOnlineMode();
        this._show({
            title: 'Online', heroesLabel: 'Your hero', arenas: false,
            text: host ? 'Choose your hero and the mode, then start the match' : 'Choose your hero. The host starts the match',
            start: host ? 'Start' : null,
        });
    }

    selectOnlineMode(mode) {
        if (!this._isOnlineHost) return;
        this._onlineMode = mode;
        this._updateOnlineMode();
        window.networkManager?.selectMode(mode);
    }

    startOnlineGame() {
        if (!this._isOnlineHost) return;
        window.networkManager?.startOnlineMatch(this._onlineMode);
    }

    _updateOnlinePartner() {
        const hero = this._onlinePartnerHero;
        $('vs-online-partner-symbol').innerHTML = heroSymbol(hero);
        $('vs-online-partner-symbol').style.setProperty('--tile', heroColor(hero));
        $('vs-online-partner-name').textContent = `${this._onlinePartnerName || 'Partner'}, ${getHeroProfile(hero || '?').name}`;
    }

    _updateOnlineMode() {
        for (const [mode, id] of Object.entries(MODES)) {
            $(id).classList.toggle('active', mode === this._onlineMode);
            $(id).setAttribute('aria-pressed', mode === this._onlineMode);
        }
    }

    closeOnline() {
        this._onlineUnsubscribe?.forEach(fn => fn());
        this._onlineUnsubscribe = [];
        this._isOnline = false;
        this._isOnlineHost = false;
        this._onlineMode = 'NORMAL';
        this.opponent = this._offlineOpponent || 'random';
        this._hide();
    }
}

const versusMenu = new VersusMenuUI();
window.versusMenu       = versusMenu;
window.openVersusMenu   = () => versusMenu.open();
window.open2PVersusMenu = () => versusMenu.open2PVersus();
window.closeVersusMenu  = () => versusMenu.close();
window.startVersusMatch = () => versusMenu.start();

export { VersusMenuUI, versusMenu, BIOME_META };
export default versusMenu;
