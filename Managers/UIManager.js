import { setMenuHero } from '../UI/menuKit.js';

/**
 * Where a controller moves in a layout that mixes wide and narrow buttons. The
 * nearest control straight ahead (their edges overlap) wins. If there is none, the
 * one with the smallest detour.
 * @param {DOMRect[]} rects
 * @param {number} from index of the current control
 * @param {'up'|'down'|'left'|'right'} direction
 * @returns {number} index, or -1 at the edge of the screen
 */
function findNeighbour(rects, from, direction) {
    const cur = rects[from];
    const vertical = direction === 'up' || direction === 'down';
    const [near, far] = vertical ? ['top', 'bottom'] : ['left', 'right'];
    const [sideA, sideB] = vertical ? ['left', 'right'] : ['top', 'bottom'];
    let best = -1, bestCost = Infinity;
    rects.forEach((r, i) => {
        const ahead = direction === 'down' || direction === 'right' ? r[near] - cur[far] : cur[near] - r[far];
        if (i === from || ahead < -1) return;
        const detour = Math.max(0, r[sideA] - cur[sideB], cur[sideA] - r[sideB]);
        const offCentre = Math.abs(r[sideA] + r[sideB] - cur[sideA] - cur[sideB]) / 2;
        const cost = ahead + offCentre / 100 + (detour && 1e5 + detour * 4);
        if (cost < bestCost) { bestCost = cost; best = i; }
    });
    return best;
}

// Where the controller moves in each state.
const SCREENS = {
    MENU: 'start-screen', LEVELUP: 'levelup-screen', SHOP: 'shop-screen', PERMSHOP: 'perm-shop-screen',
    PAUSE: 'pause-screen', GAMEOVER: 'game-over-screen', VICTORY: 'victory-screen',
    ACHIEVEMENTS: 'achievements-screen', HIGHSCORE: 'highscore-screen', SKILLTREE: 'skill-tree-screen',
    STATS: 'stats-screen', COLLECTION: 'collection-screen', STORY: 'story-screen', ALTAR: 'altar-screen',
    CHAOSSHOP: 'chaos-shop-screen', TUTORIAL: 'tutorial-screen', COMPLETION: 'completion-screen',
    DLC: 'dlc-screen', OPTIONS: 'options-screen', ONLINE_LOBBY: 'online-lobby-screen',
    GLOBAL_LOBBY_MENU: 'global-lobby-menu', CUSTOM_MAPS: 'custom-maps-panel', WORKSHOP_PANEL: 'workshop-panel',
    VERSUS: 'versus-selection-screen', CHAOS_GAMBLE: 'chaos-selection-screen',
};

// States in which the menus wear the colour of the hero in play, not the chosen one.
const RUN_STATES = ['LEVELUP', 'SHOP', 'CHAOS_GAMBLE', 'PAUSE', 'GAMEOVER', 'VICTORY', 'STORY'];

// Lists that are read, not pressed, are also stops, so that the page scrolls along.
const FOCUSABLE = 'button, input:not([type="hidden"]), textarea, .upgrade-card, .skill-node, .coll-set, .achievement-row, .stat-row';

class UIManager {
    constructor() {
        this.uiState = 'MENU';
        this.uiSelectionIndex = 0;
        this.uiDebounce = 0;
        this._root = null;          // what has the focus
        this._marked = null;        // the control that shows it
        this._leftAt = new Map();   // screen under a dialog → position to return to
    }

    setUIState(newState) {
        this.uiState = newState;
        if (typeof document !== 'undefined') {
            const hero = RUN_STATES.includes(newState) ? window.player?.type : window.selectedHeroType || 'fire';
            if (hero && newState !== 'GAME') setMenuHero(hero);
        }
        this._root = this.getFocusRoot();
        this._leftAt.clear();
        this.uiSelectionIndex = this.getStartIndex();
        this.uiDebounce = 20; // Delay to prevent instant input
        this.updateUIHighlight();
        // Museum mode — hide in-game HUD overlays via body class.
        if (typeof document !== 'undefined' && document.body) {
            document.body.classList.toggle('museum-mode', newState === 'MUSEUM');
        }
        // Announce state changes for screen readers (silent when disabled).
        if (typeof window !== 'undefined' && typeof window.a11yAnnounce === 'function') {
            const labels = {
                MENU: 'Main menu', PAUSE: 'Paused', GAME: 'In game',
                LEVELUP: 'Level up — choose an upgrade', SHOP: 'Shop',
                OPTIONS: 'Options', GAMEOVER: 'Game over', VICTORY: 'Victory',
                SKILLTREE: 'Skill tree', ACHIEVEMENTS: 'Achievements',
                STATS: 'Statistics', COLLECTION: 'Collection', ALTAR: 'Altar'
            };
            const msg = labels[newState];
            if (msg) window.a11yAnnounce(msg);
        }
    }

    /** The open dialog that lies on top: the last one in game.html. */
    getTopDialog() {
        if (typeof document === 'undefined') return null;
        this._dialogs ??= document.getElementsByClassName('menu-dialog'); // live
        for (let i = this._dialogs.length - 1; i >= 0; i--) {
            if (this._dialogs[i].style.display === 'flex') return this._dialogs[i];
        }
        return null;
    }

    /** What the controller operates: the top dialog, else the screen of the current state. */
    getFocusRoot() {
        if (typeof document === 'undefined') return null;
        return this.getTopDialog() || (SCREENS[this.uiState] ? document.getElementById(SCREENS[this.uiState]) : null);
    }

    /** Many dialogs open without a state of their own. Moves the focus there and back. */
    syncFocusRoot() {
        const root = this.getFocusRoot();
        if (root === this._root) {
            if (this._marked && !this._marked.isConnected) this.updateUIHighlight(); // the list was built anew
            else if (this._marked && this._marked.offsetParent === null) { // its part of the screen closed
                this.uiSelectionIndex = this.getStartIndex();
                this.updateUIHighlight();
            }
            return;
        }
        if (this._root) this._leftAt.set(this._root, this.uiSelectionIndex);
        this._root = root;
        this.uiSelectionIndex = this._leftAt.get(root) ?? this.getStartIndex();
        this._leftAt.delete(root);
        this.uiDebounce = 20;
        this.updateUIHighlight();
    }

    /** The control to start on: a marked one, the chosen hero, the next skill, else the first below the header. */
    getStartIndex() {
        const all = this.getFocusables();
        for (const wanted of ['[data-focus]', '.is-p1', '.skill-node.available', ':not(.page-head *)']) {
            const i = all.findIndex(el => el.matches(wanted));
            if (i !== -1) return i;
        }
        return 0;
    }

    getFocusables() {
        const root = this.getFocusRoot();
        if (!root) return [];
        return Array.from(root.querySelectorAll(FOCUSABLE))
            .filter(el => el.offsetParent !== null && !el.classList.contains('coop-disabled'));
    }

    /** Moves the controller to a certain control. */
    focusControl(el) {
        const index = this.getFocusables().indexOf(el);
        if (index === -1) return;
        this.uiSelectionIndex = index;
        this.updateUIHighlight();
    }

    /** The button that B on the controller presses, if there is one. */
    getBackButton() {
        return Array.from(this.getFocusRoot()?.querySelectorAll('[data-back]') || []).find(el => el.offsetParent !== null) || null;
    }

    updateUIHighlight() {
        if (this.uiState === 'GAME') return;

        const focusables = this.getFocusables();
        // Remove selected class from all
        document.querySelectorAll('.selected').forEach(el => el.classList.remove('selected'));
        this._marked = null;

        // Check InputManager for lastInputType
        // We assume `window.inputManager` exists or we check `window.keys` (legacy hack)
        // Ideally we pass inputManager in constructor, but let's check strict global
        if (typeof inputManager !== 'undefined' && inputManager.lastInputType !== 'GAMEPAD') return;

        if (focusables.length > 0) {
            // Clamp index
            if (this.uiSelectionIndex >= focusables.length) this.uiSelectionIndex = 0;
            if (this.uiSelectionIndex < 0) this.uiSelectionIndex = focusables.length - 1;

            const el = focusables[this.uiSelectionIndex];
            el.classList.add('selected');
            this._marked = el;

            if (this.uiState !== 'LEVELUP') el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
    }
}

export { UIManager, findNeighbour };
export default UIManager;
