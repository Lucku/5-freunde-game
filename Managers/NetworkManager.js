/**
 * NetworkManager — client-side WebSocket layer for online co-op.
 *
 * Roles:
 *   host  — created the lobby; runs the authoritative simulation; sends state snapshots
 *   guest — joined with a code; sends inputs; receives state snapshots and renders them
 *
 * Usage:
 *   networkManager.connect(serverUrl, token)
 *   networkManager.on('GAME_START', handler)
 *   networkManager.createLobby(hero)
 *   networkManager.joinLobby(code, hero)
 *   networkManager.relay(payload)     // send any in-game message to partner
 *   networkManager.disconnect()
 */
import { CloudSaveManager } from './CloudSaveManager.js';

const DEAD_SOCKET_MS = 10_000;

class NetworkManager {
    constructor() {
        this._ws            = null;
        this._handlers      = {};   // type → [fn, ...]
        this._serverUrl     = '';
        this._token         = '';
        this._reconnectTimer = null;
        this._reconnectDelay = 1000;
        this._intentionalClose = false;
        this._pingInterval  = null;
        this._lastPingSent   = 0;
        this._lastRecvAt     = 0;    // any inbound message — liveness signal

        this.latencyMs      = 0;
        this.connected      = false;
        this.role           = null;  // 'host' | 'guest' | null
        this.lobbyCode      = null;
        this.phase          = null;  // 'waiting' | 'hero_select' | 'in_game' | null

        // In-game input latch — host reads this for P2; guest writes from local controller
        this.pendingInput   = { x: 0, y: 0, aimAngle: 0, shoot: false, melee: false, dash: false, special: false };

        // Server-issued anti-cheat token for the current online match (set on GAME_START).
        this._gameSessionToken = null;

        // Global lobby — remote player state (userId → { x, y, angle, hero, username })
        this.remotePlayers  = {};
        this._inGlobalLobby  = false;
        this._globalLobbyHero = null;
        this._lastMoveSent  = 0;
        this._lastMoveX     = null;
        this._lastMoveY     = null;
        this._lastMoveAngle = null;
    }

    // ── Connection ─────────────────────────────────────────────────────────────

    connect(serverUrl, token) {
        this._serverUrl = serverUrl.replace(/^http/, 'ws').replace(/\/$/, '');
        this._token     = token;
        this._intentionalClose = false;
        this._open();
    }

    _open() {
        if (this._ws) { try { this._ws.close(); } catch {} }
        const url = `${this._serverUrl}/ws?token=${encodeURIComponent(this._token)}`;
        try {
            this._ws = new WebSocket(url);
        } catch (e) {
            console.warn('[Network] WebSocket constructor failed:', e.message);
            this._scheduleReconnect();
            return;
        }

        this._ws.onopen = () => {
            this.connected = true;
            this._lastRecvAt = Date.now();
            this._reconnectDelay = 1000;
            clearTimeout(this._reconnectTimer);
            this._startPing();
            console.log('[Network] Connected');
            // Re-announce global-lobby presence after a reconnect (the server
            // dropped us from it on the socket close).
            if (this._inGlobalLobby) {
                this.remotePlayers = {};
                this.send({ type: 'JOIN_GLOBAL_LOBBY', hero: this._globalLobbyHero });
            }
        };

        this._ws.onmessage = (ev) => {
            this._lastRecvAt = Date.now();
            let msg;
            try { msg = JSON.parse(ev.data); } catch { return; }
            this._dispatch(msg);
        };

        this._ws.onclose = () => {
            this.connected = false;
            this._stopPing();
            console.log('[Network] Disconnected');
            if (!this._intentionalClose) this._scheduleReconnect();
        };

        this._ws.onerror = () => {
            // onerror always fires before onclose, so just let onclose handle reconnect
        };
    }

    _scheduleReconnect() {
        clearTimeout(this._reconnectTimer);
        if (this._intentionalClose) return;
        const delay = Math.min(this._reconnectDelay, 30_000);
        this._reconnectDelay = Math.min(this._reconnectDelay * 2, 30_000);
        console.log(`[Network] Reconnecting in ${delay}ms…`);
        this._reconnectTimer = setTimeout(() => this._open(), delay);
    }

    disconnect() {
        this._intentionalClose = true;
        this._stopPing();
        clearTimeout(this._reconnectTimer);
        if (this._ws) { try { this._ws.close(); } catch {} }
        this.connected  = false;
        this.role       = null;
        this.lobbyCode  = null;
        this.phase      = null;
    }

    // ── Messaging ──────────────────────────────────────────────────────────────

    send(msg) {
        if (this._ws && this._ws.readyState === WebSocket.OPEN) {
            this._ws.send(JSON.stringify(msg));
        }
    }

    _dispatch(msg) {
        // Internal bookkeeping
        if (msg.type === 'PONG') {
            this.latencyMs = Math.round((Date.now() - this._lastPingSent) / 2);
            return;
        }
        if (msg.type === 'LOBBY_CREATED') {
            this.lobbyCode = msg.code;
            this.role      = 'host';
            this.phase     = 'waiting';
        }
        if (msg.type === 'LOBBY_JOINED') {
            this.lobbyCode = msg.code;
            this.role      = 'guest';
            this.phase     = 'hero_select';
        }
        if (msg.type === 'GUEST_JOINED') {
            this.phase = 'hero_select';
        }
        if (msg.type === 'PRE_GAME') {
            const myUsername = window.gameConfig?.account?.username;
            if (myUsername) {
                this.role = msg.hostUsername === myUsername ? 'host' : 'guest';
            }
            if (msg.lobbyCode) this.lobbyCode = msg.lobbyCode;
            this.phase = 'pre_game';
        }
        if (msg.type === 'GAME_START') {
            this.phase = 'in_game';
            // Server-issued anti-cheat token — included on leaderboard POST so
            // the server can clamp client-claimed score against authoritative state.
            if (msg.sessionToken) this._gameSessionToken = msg.sessionToken;
            // Server-authoritative run seed. Stamp on window so
            // `game.js startGame()` installs `runState.rng = mulberry32(seed)`
            // with the same value the server (+ peer client) uses.
            if (typeof msg.runSeed === 'number') {
                window._onlineRunSeed = msg.runSeed | 0;
            }
        }
        if (msg.type === 'REJOINED') {
            this.lobbyCode = msg.code;
            this.role      = msg.role;
            this.phase     = 'in_game';
        }
        if (msg.type === 'GAME_OVER') {
            // Keep lobbyCode and role so client can send RETURN_TO_LOBBY afterward
            this.phase = 'finished';
        }
        if (msg.type === 'RETURN_TO_LOBBY') {
            this.phase = 'hero_select';
        }
        // Server-pushed in-game messages arrive as direct (non-RELAY) messages;
        // they are forwarded to registered handlers below without extra unwrapping.
        if (msg.type === 'WEBRTC_OFFER')  { window.voiceChatManager?.handleOffer(msg.data); }
        if (msg.type === 'WEBRTC_ANSWER') { window.voiceChatManager?.handleAnswer(msg.data); }
        if (msg.type === 'WEBRTC_ICE')    { window.voiceChatManager?.handleIce(msg.data); }
        if (msg.type === 'VOICE_MUTE')    { window.voiceChatManager?.handlePartnerMute(msg.muted); }

        if (msg.type === 'GLOBAL_LOBBY_STATE') {
            this.remotePlayers = {};
            (msg.players || []).forEach(p => { this.remotePlayers[p.userId] = p; });
        }
        if (msg.type === 'GLOBAL_PLAYER_JOINED') {
            this.remotePlayers[msg.userId] = { userId: msg.userId, username: msg.username, x: msg.x, y: msg.y, angle: msg.angle, hero: msg.hero };
        }
        if (msg.type === 'GLOBAL_PLAYER_LEFT') {
            delete this.remotePlayers[msg.userId];
        }
        if (msg.type === 'GLOBAL_PLAYER_UPDATE') {
            const p = this.remotePlayers[msg.userId];
            if (p) { p.x = msg.x; p.y = msg.y; p.angle = msg.angle; p.hero = msg.hero; }
        }

        // The server answers a dead login token with this ERROR, then closes
        // the socket. Retrying with the same token can never succeed: stop,
        // drop the saved login, and show handlers why instead of "Unauthorized".
        if (msg.type === 'ERROR' && msg.message === 'Unauthorized') {
            this._intentionalClose = true;
            CloudSaveManager.expireSession();
            msg = { ...msg, message: CloudSaveManager.SESSION_EXPIRED_MSG };
        }

        // Fan out to registered handlers
        const list = this._handlers[msg.type];
        if (list) list.forEach(fn => fn(msg));
        const any = this._handlers['*'];
        if (any) any.forEach(fn => fn(msg));
    }

    on(type, fn) {
        if (!this._handlers[type]) this._handlers[type] = [];
        this._handlers[type].push(fn);
        return () => { this._handlers[type] = this._handlers[type].filter(f => f !== fn); };
    }

    off(type, fn) {
        if (!this._handlers[type]) return;
        this._handlers[type] = this._handlers[type].filter(f => f !== fn);
    }

    // ── Lobby operations ───────────────────────────────────────────────────────

    createLobby(hero) {
        this.send({ type: 'CREATE_LOBBY', hero });
    }

    joinLobby(code, hero) {
        this.send({ type: 'JOIN_LOBBY', code: code.toUpperCase().trim(), hero });
    }

    selectHero(hero) {
        this.send({ type: 'HERO_SELECT', hero });
    }

    confirmHero() {
        this.send({ type: 'HERO_CONFIRM' });
    }

    selectMode(mode) {
        this.send({ type: 'MODE_SELECT', mode });
    }

    startOnlineMatch(mode) {
        this.send({ type: 'START_ONLINE_GAME', mode });
    }

    leaveLobby() {
        this.send({ type: 'LEAVE_LOBBY' });
        this.lobbyCode = null;
        this.role      = null;
        this.phase     = null;
    }

    // ── In-game relay ──────────────────────────────────────────────────────────

    /** Send any payload to the partner (server relays it). */
    relay(payload) {
        this.send({ type: 'RELAY', payload });
    }

    signalGameOver(quit = false) {
        this.send({ type: 'GAME_OVER' });
        this.phase = 'finished';
        if (quit) {
            // Quitting mid-game — server will cleanupLobby via LEAVE_LOBBY
            this.lobbyCode = null;
            this.role      = null;
            this.phase     = null;
        }
    }

    returnToLobby() {
        this.send({ type: 'RETURN_TO_LOBBY' });
    }

    storyContinue() {
        this.send({ type: 'STORY_CONTINUE' });
    }

    // ── Input accumulation (guest-side) ────────────────────────────────────────

    /** Called by RecordingInputController every frame on the guest. */
    latchInput(input) {
        this.pendingInput.x        = input.x;
        this.pendingInput.y        = input.y;
        this.pendingInput.aimAngle = input.aimAngle;
        if (input.shoot)   this.pendingInput.shoot   = true;
        if (input.melee)   this.pendingInput.melee   = true;
        if (input.dash)    this.pendingInput.dash     = true;
        if (input.special) this.pendingInput.special  = true;
    }

    /** A key press that acts at once instead of going through the controller. */
    latchAction(action) { this.pendingInput[action] = true; }

    /** Consume latched input and reset action flags, then send directly to server. */
    flushInput() {
        const inp = { ...this.pendingInput };
        this.pendingInput.shoot   = false;
        this.pendingInput.melee   = false;
        this.pendingInput.dash    = false;
        this.pendingInput.special = false;
        // Send as a first-class INPUT message — server reads it directly (no relay)
        // `beat`: Sound's shots are timed to the music this client plays
        this.send({ type: 'INPUT', t: Date.now(), ...inp, beat: !!window.SYMPHONY_STATE?.onBeat });
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    isHost()   { return this.role === 'host'; }
    isGuest()  { return this.role === 'guest'; }
    isInGame() { return this.phase === 'in_game'; }

    // ── Global Lobby ───────────────────────────────────────────────────────────

    joinGlobalLobby(hero) {
        this.remotePlayers = {};
        // Remember membership so a reconnect can re-announce presence — the
        // server drops the user from the global lobby on any socket drop and
        // only auto-rejoins in_game lobbies, so otherwise the player becomes an
        // invisible ghost after a blip in the museum.
        this._inGlobalLobby  = true;
        this._globalLobbyHero = hero;
        this.send({ type: 'JOIN_GLOBAL_LOBBY', hero });
    }

    leaveGlobalLobby() {
        this._inGlobalLobby = false;
        this.send({ type: 'LEAVE_GLOBAL_LOBBY' });
        this.remotePlayers = {};
    }

    sendPlayerMove(x, y, angle, hero) {
        const now = Date.now();
        // Skip the dedup on the very first move (baselines still null) — otherwise
        // `x - null` coerces to `x - 0` and the thresholds compare against garbage.
        if (this._lastMoveX !== null) {
            const dx = Math.abs(x - this._lastMoveX);
            const dy = Math.abs(y - this._lastMoveY);
            const da = Math.abs(angle - this._lastMoveAngle);
            if (now - this._lastMoveSent < 50 && dx < 2 && dy < 2 && da < 0.05) return;
        }
        this._lastMoveSent  = now;
        this._lastMoveX     = x;
        this._lastMoveY     = y;
        this._lastMoveAngle = angle;
        this.send({ type: 'PLAYER_MOVE', x, y, angle, hero });
    }

    sendEmote(emoteType) {
        this.send({ type: 'GLOBAL_EMOTE', emoteType });
    }

    sendGameInvite(targetUserId) {
        this.send({ type: 'GAME_INVITE', targetUserId });
    }

    respondToInvite(inviteId, accept) {
        this.send({ type: 'GAME_INVITE_RESPONSE', inviteId, accept });
    }

    // ── Friends ────────────────────────────────────────────────────────────────

    async fetchFriends() {
        if (!this._token) return null;
        const base = this._serverUrl.replace(/^ws/, 'http');
        try {
            const res = await fetch(`${base}/api/friends`, {
                headers: { Authorization: `Bearer ${this._token}` },
            });
            return res.ok ? res.json() : null;
        } catch { return null; }
    }

    async sendFriendRequest(username) {
        if (!this._token) return null;
        const base = this._serverUrl.replace(/^ws/, 'http');
        try {
            const res = await fetch(`${base}/api/friends/request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this._token}` },
                body: JSON.stringify({ username }),
            });
            return res.json();
        } catch { return null; }
    }

    async respondFriendRequest(requestId, accept) {
        if (!this._token) return null;
        const base = this._serverUrl.replace(/^ws/, 'http');
        try {
            const res = await fetch(`${base}/api/friends/respond`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this._token}` },
                body: JSON.stringify({ requestId, accept }),
            });
            return res.json();
        } catch { return null; }
    }

    async removeFriend(userId) {
        if (!this._token) return null;
        const base = this._serverUrl.replace(/^ws/, 'http');
        try {
            const res = await fetch(`${base}/api/friends/${userId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${this._token}` },
            });
            return res.json();
        } catch { return null; }
    }

    _startPing() {
        this._stopPing();
        this._pingInterval = setInterval(() => {
            // Half-open socket (Wi-Fi drop, sleep): the browser may not fire
            // onclose for minutes. The server answers every PING and streams
            // snapshots in-game, so 10 s of silence means the link is dead.
            if (Date.now() - this._lastRecvAt > DEAD_SOCKET_MS) { this._dropDeadSocket(); return; }
            this._lastPingSent = Date.now();
            this.send({ type: 'PING', t: this._lastPingSent });
        }, 3000);
    }

    _dropDeadSocket() {
        console.warn('[Network] No traffic for 10 s — reconnecting');
        const ws = this._ws;
        this._ws = null;
        if (ws) {
            // Detach first so the dead socket's late onclose can't tear down the
            // replacement connection.
            ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
            try { ws.close(); } catch { /* noop */ }
        }
        this.connected = false;
        this._stopPing();
        this._scheduleReconnect();
    }

    _stopPing() {
        clearInterval(this._pingInterval);
        this._pingInterval = null;
    }
}

window.networkManager = new NetworkManager();

export { NetworkManager };
export default window.networkManager;
