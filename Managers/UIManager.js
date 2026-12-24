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

class UIManager {
    constructor() {
        this.uiState = 'MENU';
        this.uiSelectionIndex = 0;
        this.uiDebounce = 0;
    }

    setUIState(newState) {
        this.uiState = newState;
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

    /** Controllers start on the chosen hero in the main menu, elsewhere on the first control. */
    getStartIndex() {
        if (this.uiState !== 'MENU' || typeof document === 'undefined') return 0;
        return Math.max(0, this.getFocusables().findIndex(el => el.classList.contains('is-p1')));
    }

    getFocusables() {
        let screenId = '';
        if (this.uiState === 'MENU') screenId = 'start-screen';
        else if (this.uiState === 'LEVELUP') screenId = 'levelup-screen';
        else if (this.uiState === 'SHOP') screenId = 'shop-screen';
        else if (this.uiState === 'PERMSHOP') screenId = 'perm-shop-screen';
        else if (this.uiState === 'PAUSE') screenId = 'pause-screen';
        else if (this.uiState === 'GAMEOVER') screenId = 'game-over-screen';
        else if (this.uiState === 'VICTORY')  screenId = 'victory-screen';
        else if (this.uiState === 'ACHIEVEMENTS') screenId = 'achievements-screen';
        else if (this.uiState === 'HIGHSCORE') screenId = 'highscore-screen';
        else if (this.uiState === 'SKILLTREE') screenId = 'skill-tree-screen';
        else if (this.uiState === 'STATS') screenId = 'stats-screen';
        else if (this.uiState === 'COLLECTION') screenId = 'collection-screen';
        else if (this.uiState === 'STORY') screenId = 'story-screen';
        else if (this.uiState === 'DAILY_INFO') screenId = 'daily-info-modal';
        else if (this.uiState === 'ALTAR') screenId = 'altar-screen';
        else if (this.uiState === 'CHAOSSHOP') screenId = 'chaos-shop-screen';
        else if (this.uiState === 'TUTORIAL') screenId = 'tutorial-screen';
        else if (this.uiState === 'COMPLETION') screenId = 'completion-screen';
        else if (this.uiState === 'DLC') screenId = 'dlc-screen';
        else if (this.uiState === 'OPTIONS') screenId = 'options-screen';
        else if (this.uiState === 'INFO_DIALOGUE') screenId = 'info-dialogue-screen';
        else if (this.uiState === 'ONLINE_LOBBY')  screenId = 'online-lobby-screen';
        else if (this.uiState === 'SIGN_IN') screenId = 'cloud-login-modal';
        else if (this.uiState === 'CHANGE_SERVER') screenId = 'server-config-modal';
        else if (this.uiState === 'GLOBAL_LOBBY_MENU') screenId = 'global-lobby-menu';
        else if (this.uiState === 'CLOUD_CONFLICT') screenId = 'cloud-conflict-modal';
        else if (this.uiState === 'CUSTOM_MAPS') screenId = 'custom-maps-panel';

        if (!screenId) return [];
        const screen = document.getElementById(screenId);
        if (!screen) return [];

        // For text-entry modals and options, inputs are also navigable so the gamepad can reach them
        const inputStates = ['SIGN_IN', 'OPTIONS', 'CHANGE_SERVER', 'ONLINE_LOBBY'];
        const inputSelector = inputStates.includes(this.uiState)
            ? ', input[type="text"], input[type="password"], input[type="url"]'
            : '';

        const elements = Array.from(screen.querySelectorAll(
            'button, .upgrade-card, .shop-item, .skill-node,' +
            '.collection-card, .coll-set,' +
            '.switch, .altar-node, .altar-pill, .altar-rune, .altar-conv-item,' +
            '.achievement-row, .stat-row, .summary-card, .dlc-card' + inputSelector
        ));
        return elements.filter(el => el.offsetParent !== null && !el.classList.contains('coop-disabled'));
    }

    updateUIHighlight() {
        if (this.uiState === 'GAME') return;

        const focusables = this.getFocusables();
        // Remove selected class from all
        document.querySelectorAll('.selected').forEach(el => el.classList.remove('selected'));

        // Check InputManager for lastInputType
        // We assume `window.inputManager` exists or we check `window.keys` (legacy hack)
        // Ideally we pass inputManager in constructor, but let's check strict global
        if (typeof inputManager !== 'undefined' && inputManager.lastInputType !== 'GAMEPAD') return;

        if (focusables.length > 0) {
            // Auto-select first available node in Skill Tree if at start
            if (this.uiState === 'SKILLTREE' && this.uiSelectionIndex === 0) {
                const firstAvailable = focusables.findIndex(el => el.classList.contains('available'));
                if (firstAvailable !== -1) this.uiSelectionIndex = firstAvailable;
            }

            // Clamp index
            if (this.uiSelectionIndex >= focusables.length) this.uiSelectionIndex = 0;
            if (this.uiSelectionIndex < 0) this.uiSelectionIndex = focusables.length - 1;

            const el = focusables[this.uiSelectionIndex];
            el.classList.add('selected');

            const scrollableStates = ['MENU', 'ACHIEVEMENTS', 'SKILLTREE', 'SHOP', 'PERMSHOP', 'COLLECTION', 'HIGHSCORE', 'ALTAR', 'COMPLETION', 'STATS', 'CHAOSSHOP', 'TUTORIAL', 'DAILY_INFO', 'OPTIONS', 'DLC', 'INFO_DIALOGUE'];
            if (scrollableStates.includes(this.uiState)) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
            }
        }
    }
}

export { UIManager, findNeighbour };
export default UIManager;
