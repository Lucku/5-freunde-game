// Explicit import replaces bare `CloudSaveManager` global reads.
import { CloudSaveManager } from '../Managers/CloudSaveManager.js';
import { getHeroProfile, getMenuHeroes } from './heroRoster.js';
import { menuIcon } from './menuIcons.js';
import { escapeHTML, heroColor, heroSymbol, openPage, renderHeroTiles, setStatusLine } from './menuKit.js';

class OnlineLobbyUI {
    constructor() {
        this._unsubscribe  = [];   // cleanup functions for NetworkManager handlers
        this._myHero       = 'fire';
        this._partnerHero  = null;
        this._myConfirmed  = false;
        this._partnerConfirmed = false;
        this._partnerName  = null;
        this._isHost       = false;
    }

    // ── Open / close ──────────────────────────────────────────────────────────

    async open() {
        // Block online access if a newer version exists
        try {
            const { ipcRenderer } = require('electron');
            const status = await ipcRenderer.invoke('get-update-status');
            if (status.available) {
                const text = document.getElementById('online-update-required-text');
                if (text) {
                    text.textContent = `Online mode requires version ${status.version}. You are running v${APP_VERSION}. Please download the latest patch to play online.`;
                }
                const btn = document.getElementById('online-update-download-btn');
                if (btn) btn.onclick = () => ipcRenderer.send('open-url', status.url);
                const dlg = document.getElementById('online-update-required-dialog');
                if (dlg) dlg.style.display = 'flex';
                return;
            }
        } catch (e) {
            // Version check unavailable — allow entry
        }

        const account = window.gameConfig?.account || {};
        if (!CloudSaveManager.isLoggedIn()) {
            this._showError('You need to log in first.\nUse the LOGIN button on the main menu.');
            return;
        }

        this._reset();
        this._showPanel('connect');
        this._registerHandlers();
        openPage('online-lobby-screen');
        if (window.setUIState) window.setUIState('ONLINE_LOBBY');

        // Connect (or reconnect) the WebSocket using the shared credentials
        const nm = window.networkManager;
        if (!nm.connected) {
            const serverUrl = (typeof CloudSaveManager !== 'undefined')
                ? CloudSaveManager._baseUrl()
                : (window.gameConfig.serverUrl || 'http://localhost:3001');
            nm.connect(serverUrl, account.token);
        }
        this._pollConnectStatus();
    }

    close() {
        window.networkManager?.leaveLobby();
        this._removeHandlers();
        this._hide();
        clearTimeout(this._returnTimer); // the 10s return-to-lobby fallback could re-open the screen
        window.initMenu?.();
    }

    // ── Lobby actions ─────────────────────────────────────────────────────────

    openGlobalLobby() {
        const nm = window.networkManager;
        if (!nm.connected) { this._setStatus('Not connected to server.', 'err'); return; }
        this._removeHandlers();
        this._hide();
        const hero = window.selectedHeroType || 'fire';
        if (typeof window.openGlobalLobby === 'function') window.openGlobalLobby(hero);
    }

    createGame() {
        const nm = window.networkManager;
        if (!nm.connected) { this._setStatus('Not connected to server.', 'err'); return; }
        this._isHost = true;
        nm.createLobby(this._myHero);
    }

    joinGame() {
        const nm = window.networkManager;
        if (!nm.connected) { this._setStatus('Not connected to server.', 'err'); return; }
        const code = (document.getElementById('ol-join-code')?.value || '').trim().toUpperCase();
        if (code.length !== 6) { this._setStatus('Enter a 6-character lobby code.', 'err'); return; }
        this._isHost = false;
        nm.joinLobby(code, this._myHero);
    }

    selectHero(hero) {
        this._myHero = hero;
        this._myConfirmed = false;
        this._renderParty();
        window.networkManager?.selectHero(hero);
    }

    confirmReady() {
        if (this._myConfirmed) return;
        this._myConfirmed = true;
        window.networkManager?.confirmHero();
        this._renderParty();
        this._updateWaitingMsg();
    }

    // ── NetworkManager event handlers ─────────────────────────────────────────

    _registerHandlers() {
        const nm = window.networkManager;
        const add = (type, fn) => { const unsub = nm.on(type, fn.bind(this)); this._unsubscribe.push(unsub); };

        add('LOBBY_CREATED', msg => {
            document.getElementById('ol-code-value').textContent = msg.code;
            this._showPanel('lobby');
            this._setStatus('Waiting for a partner to join…', 'info');
        });

        add('LOBBY_JOINED', msg => {
            document.getElementById('ol-code-value').textContent = msg.code;
            this._partnerName = msg.hostUsername;
            this._partnerHero = msg.hostHero;
            this._renderParty();
            this._showPanel('lobby');
            this._setStatus('Choose your hero and press Ready.', 'info');
        });

        add('GUEST_JOINED', msg => {
            this._partnerName = msg.guestUsername;
            this._partnerHero = msg.guestHero;
            this._renderParty();
            this._setStatus('Partner connected! Choose your hero and press Ready.', 'ok');
        });

        add('HERO_UPDATE', msg => {
            const isPartner = (this._isHost && msg.player === 'guest') || (!this._isHost && msg.player === 'host');
            if (isPartner) {
                this._partnerHero = msg.hero;
                this._partnerConfirmed = false;
                this._renderParty();
            }
        });

        add('HERO_CONFIRMED', msg => {
            const isPartner = (this._isHost && msg.player === 'guest') || (!this._isHost && msg.player === 'host');
            if (isPartner) {
                this._partnerConfirmed = true;
                this._renderParty();
                this._updateWaitingMsg();
            }
        });

        add('RETURN_TO_LOBBY', msg => {
            clearTimeout(this._returnTimer);
            const nm = window.networkManager;
            this._isHost = nm?.role === 'host';
            const myHero = this._isHost ? msg.hostHero : msg.guestHero;
            const partnerHero = this._isHost ? msg.guestHero : msg.hostHero;
            const partnerName = this._isHost ? msg.guestUsername : msg.hostUsername;
            this._myHero = myHero || this._myHero;
            this._partnerHero = partnerHero || null;
            this._myConfirmed = false;
            this._partnerConfirmed = false;
            this._partnerName = partnerName;
            document.getElementById('ol-code-value').textContent = msg.code || '—';
            this._renderParty();
            this._showPanel('lobby');
            this._setStatus('Choose your hero and press Ready.', 'info');
        });

        add('PRE_GAME', msg => {
            // Hide the lobby screen and hand off to the shared versus pre-game screen
            this._removeHandlers();
            this._hide();
            if (typeof versusMenu !== 'undefined') versusMenu.openOnlinePreGame(msg);
        });

        add('GAME_START', msg => {
            // Fallback: if GAME_START somehow arrives while lobby screen is still open
            this._removeHandlers();
            this._hide();
            if (typeof window.startOnlineGame === 'function') window.startOnlineGame(msg);
        });

        add('PARTNER_DISCONNECTED', () => {
            this._partnerConfirmed = false;
            this._setStatus('Partner disconnected — waiting for reconnect…', 'err');
            this._renderParty();
        });

        add('PARTNER_RECONNECTED', () => {
            this._setStatus('Partner reconnected!', 'ok');
        });

        add('ERROR', msg => {
            this._setStatus(msg.message || 'Server error.', 'err');
        });
    }

    _removeHandlers() {
        this._unsubscribe.forEach(fn => fn());
        this._unsubscribe = [];
    }

    // ── UI helpers ────────────────────────────────────────────────────────────

    _reset() {
        this._myHero = window.selectedHeroType || 'fire';
        this._partnerHero = null;
        this._myConfirmed = false;
        this._partnerConfirmed = false;
        this._partnerName = null;
        this._isHost = false;
        this._renderParty();
        this._setStatus('');
        document.getElementById('ol-code-value').textContent = '—';
        document.getElementById('ol-join-code').value = '';
    }

    _hide() {
        clearTimeout(this._pollTimer); // stop the 1s connect-status poll
        document.getElementById('online-lobby-screen').style.display = 'none';
    }

    _showPanel(which) {
        document.getElementById('ol-connect-panel').hidden = which !== 'connect';
        document.getElementById('ol-lobby-panel').hidden = which !== 'lobby';
    }

    _setStatus(text, kind) {
        setStatusLine(document.getElementById('ol-status-msg'), text, { err: 'is-bad', ok: 'is-good' }[kind]);
    }

    /** Both players, the hero grid and the Ready button. */
    _renderParty() {
        const slot = (id, name, hero, ready) => {
            const el = document.getElementById(id);
            el.style.setProperty('--tile', hero ? heroColor(hero) : 'var(--muted)');
            el.innerHTML = `${hero ? heroSymbol(hero) : menuIcon('account')}<span><b>${escapeHTML(name)}</b>${hero ? escapeHTML(getHeroProfile(hero).name) : 'Nobody has joined yet'}</span>${ready ? `<span class="m-tag is-good">${menuIcon('check')}Ready</span>` : ''}`;
        };
        slot('ol-my-slot', window.gameConfig?.account?.username || 'You', this._myHero, this._myConfirmed);
        slot('ol-partner-slot', this._partnerName || 'Partner', this._partnerHero, this._partnerConfirmed);

        const btn = document.getElementById('ol-ready-btn');
        btn.disabled = this._myConfirmed;
        btn.textContent = this._myConfirmed ? 'You are ready' : 'Ready';

        renderHeroTiles(document.getElementById('ol-hero-grid'), getMenuHeroes(), this._myHero, hero => this.selectHero(hero));
    }

    _updateWaitingMsg() {
        if (this._myConfirmed && this._partnerConfirmed) {
            this._setStatus('Both ready! Starting game…', 'ok');
        } else if (this._myConfirmed) {
            this._setStatus('Waiting for partner to confirm…', 'info');
        } else if (this._partnerConfirmed) {
            this._setStatus('Partner is ready. Press Ready when set!', 'ok');
        }
    }

    _pollConnectStatus() {
        const nm = window.networkManager;
        const statusEl = document.getElementById('ol-connect-status');
        if (statusEl) statusEl.textContent = nm.connected ? '● Connected' : '○ Connecting…';
        clearTimeout(this._pollTimer);
        this._pollTimer = setTimeout(() => this._pollConnectStatus(), 1000);
    }

    _showError(msg) {
        console.warn('[OnlineLobby]', msg);
        if (typeof CloudSaveManager !== 'undefined') CloudSaveManager.showLoginModal();
    }

    // Called after an online game ends — both players click "Play Again Online"
    // Shows lobby screen and waits for server RETURN_TO_LOBBY broadcast
    _awaitReturnToLobby() {
        const nm = window.networkManager;
        this._isHost = nm?.role === 'host';
        this._removeHandlers();
        this._registerHandlers();
        this._showPanel('connect');
        openPage('online-lobby-screen');
        if (window.setUIState) window.setUIState('ONLINE_LOBBY');
        this._setStatus('Returning to lobby…', 'info');
        // Fallback: if RETURN_TO_LOBBY never arrives (e.g., partner quit), open fresh after 10s
        // The RETURN_TO_LOBBY handler in _registerHandlers() clears this._returnTimer
        this._returnTimer = setTimeout(() => {
            this._removeHandlers();
            this.open();
        }, 10000);
    }
}

window.onlineLobby = new OnlineLobbyUI();
window.openOnlineLobby = () => window.onlineLobby.open();

export { OnlineLobbyUI };
export default window.onlineLobby;
