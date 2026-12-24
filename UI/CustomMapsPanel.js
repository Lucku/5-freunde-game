// Explicit import replaces bare `window.MapManager` global reads.
import { MapManager } from '../Managers/MapManager.js';
import { askConfirm, showMessage } from './dialog.js';
import { MapPanel } from './MapPanel.js';
import { openPage } from './menuKit.js';

// Opened from the main menu: maps on this computer and those of the community.
class CustomMapsPanel extends MapPanel {
    constructor() {
        super({ id: 'custom-maps-panel', title: 'Custom maps', tabs: [['local', 'My maps'], ['popular', 'Community'], ['newest', 'Newest']] });
    }

    open() {
        openPage(this._el.id);
        this._start();
        window.setUIState?.('CUSTOM_MAPS');
    }

    close() {
        this._leave();
        window.initMenu?.();
    }

    _leave() { this._el.style.display = 'none'; }

    _load(append = false) {
        if (this._tab === 'local') this._loadLocal();
        else this._loadFromServer({ sort: this._tab, emptyText: 'No community maps yet.' }, append);
    }

    // ── Maps in the user data folder ─────────────────────────────────────────

    _loadLocal() {
        this._request++;
        if (!MapManager?.isAvailable()) {
            this._empty('Local maps require the desktop app. Use the Map Editor to create and save maps.');
            return;
        }
        const maps = MapManager.listMaps();
        if (!maps.length) {
            this._empty('No saved maps yet. Create one in the Map Editor and click Save.');
            return;
        }
        this._more.hidden = true;
        this._list.replaceChildren(...maps.map(({ name, fileName }) => {
            const data = MapManager.loadMap(fileName), waves = data?.waveConfig;
            return this._row({
                name, biome: data?.biomeType || 'fire',
                note: `${waves?.waveCount ? `${waves.waveCount} waves` : 'Endless'}, ${waves?.enemiesPerWave ?? 30} enemies per wave, ${waves?.enemyPool?.length ?? 6} enemy types`,
                buttons: [
                    ['Upload', 'upload', btn => this._upload(fileName, btn)],
                    ['Delete', 'trash', (btn, row) => this._delete(fileName, name, row)],
                    ['Play', 'play', () => this._playLocal(fileName), ''],
                ],
            });
        }));
    }

    _read(fileName) {
        const data = MapManager.loadMap(fileName);
        if (!data) showMessage('Could not read map file', 'The file may be damaged.');
        return data;
    }

    _playLocal(fileName) {
        const data = this._read(fileName);
        if (data) this._play(data, null);
    }

    async _upload(fileName, btn) {
        if (!this._token()) { showMessage('Sign in first', 'You need an account to upload maps.'); return; }
        const data = this._read(fileName);
        if (!data) return;
        const label = btn.lastElementChild;
        btn.disabled = true;
        label.textContent = 'Uploading…';
        try {
            await this._api('', { method: 'POST', auth: true, body: data });
            label.textContent = 'Uploaded';
        } catch (e) {
            label.textContent = 'Upload';
            btn.disabled = false;
            showMessage('Upload failed', e.message);
        }
    }

    async _delete(fileName, name, row) {
        if (!await askConfirm('Delete map?', `“${name}” will be gone for good.`, { yes: 'Delete map', no: 'Keep it', danger: true })) return;
        if (MapManager.deleteMap(fileName)) row.remove();
        else showMessage('The map could not be deleted');
    }
}

window.customMapsPanel = new CustomMapsPanel();
window.openCustomMaps  = () => window.customMapsPanel.open();
// `window.CustomMapsPanel` class shim retired (no external consumer).
