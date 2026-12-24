import { askConfirm, showMessage } from './dialog.js';
import { MapPanel } from './MapPanel.js';

// Opened at the board in the walkable lobby, which stays visible behind it.
class WorkshopPanel extends MapPanel {
    constructor() {
        super({ id: 'workshop-panel', title: 'Map Workshop', tabs: [['popular', 'Popular'], ['newest', 'Newest'], ['mine', 'My maps']] });
        this._el.classList.add('is-over-scene');
        this._prevState = null;
    }

    open() {
        this._prevState = window.uiState || 'GLOBAL_LOBBY';
        this._el.style.display = 'flex';
        this._start();
        window.setUIState?.('WORKSHOP_PANEL');
    }

    close() {
        this._el.style.display = 'none';
        window.setUIState?.(this._prevState || 'GLOBAL_LOBBY');
    }

    _load(append = false) {
        const mine = this._tab === 'mine';
        this._loadFromServer({
            sort: this._tab === 'newest' ? 'newest' : 'popular', mine,
            emptyText: mine ? 'No maps uploaded yet. Use the map editor to create one!' : 'No community maps yet. Be the first to upload!',
        }, append);
    }

    _describe(map) {
        const row = super._describe(map);
        row.note += `, ${map.arenaWidth} × ${map.arenaHeight}`;
        const { token, username } = window.gameConfig?.account || {};
        if (token && map.author === username) row.buttons.splice(2, 0, ['Delete', 'trash', (btn, el) => this._delete(map, el)]);
        return row;
    }

    /** A run starts: the walkable lobby closes first. */
    _leave() {
        const lobby = window.globalLobbyScene;
        if (lobby) {
            if (window.networkManager?.connected) window.networkManager.leaveGlobalLobby?.();
            lobby._cleanup?.();
            window.globalLobbyScene = null;
        }
        this.close();
    }

    async _delete(map, row) {
        if (!await askConfirm('Delete map?', `“${map.name}” and its scores will be gone for good.`, { yes: 'Delete map', no: 'Keep it', danger: true })) return;
        try {
            await this._api(`/${map.id}`, { method: 'DELETE', auth: true });
            row.remove();
        } catch (e) {
            showMessage('Delete failed', e.message);
        }
    }
}

// `window.WorkshopPanel` shim retired; GlobalLobbyScene imports directly.
export { WorkshopPanel };
