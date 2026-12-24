// What Custom maps and the Workshop share: a page with tabs, and lines for the maps
// on the server with likes and scores.

import { CloudSaveManager } from '../Managers/CloudSaveManager.js';
import { showMessage } from './dialog.js';
import { getHeroProfile } from './heroRoster.js';
import { hasMenuIcon, menuIcon, fillIcons } from './menuIcons.js';
import { escapeHTML, fmt } from './menuKit.js';
import { BIOME_META } from './VersusMenu.js';

const PER_PAGE = 20;
const BIOME_ICONS = { rock: 'earth', chaos: 'gravity', generic: 'museum' };

export class MapPanel {
    /**
     * @param {{ id: string, title: string, tabs: [string, string][] }} options tabs as [id, label]
     */
    constructor({ id, title, tabs }) {
        this._tabs = tabs;
        this._tab = tabs[0][0];
        this._offset = 0;
        this._request = 0; // answers to an older request are dropped

        document.getElementById(id)?.remove(); // the lobby builds its panel anew on every visit
        const el = this._el = document.createElement('div');
        el.id = id;
        el.className = 'menu menu-page';
        el.style.setProperty('--page', '62em');
        el.innerHTML = `
            <div class="page-head">
                <button type="button" class="m-btn page-back" data-icon="back" data-back>Back</button>
                <div class="page-title"><h1>${title}</h1><p></p></div>
            </div>
            <div class="page-body page-split">
                <nav class="m-nav m-scroll" aria-label="Lists"></nav>
                <div class="m-scroll">
                    <div class="m-rows"></div>
                    <button type="button" class="m-btn map-more" hidden>Load more</button>
                </div>
            </div>`;
        fillIcons(el);
        this._nav = el.querySelector('nav');
        this._list = el.querySelector('.m-rows');
        this._more = el.querySelector('.map-more');
        this._more.onclick = () => this._load(true);
        el.querySelector('[data-back]').onclick = () => this.close();
        document.body.appendChild(el);
    }

    /** Shows the first tab. */
    _start() {
        const { username } = window.gameConfig?.account || {};
        this._el.querySelector('.page-title p').textContent = username ? `Signed in as ${username}` : 'Not signed in';
        this._openTab(this._tabs[0][0]);
    }

    _openTab(tab) {
        this._tab = tab;
        this._offset = 0;
        this._nav.replaceChildren(...this._tabs.map(([id, label]) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = id === tab ? 'active' : '';
            btn.textContent = label;
            btn.onclick = () => this._openTab(id);
            return btn;
        }));
        this._load();
    }

    _empty(text) {
        this._list.innerHTML = `<p class="m-empty">${escapeHTML(text)}</p>`;
        this._more.hidden = true;
    }

    // ── Maps on the server ───────────────────────────────────────────────────

    _token() { return window.gameConfig?.account?.token || null; }

    /** Talks to the map server. Throws with the server's reason. */
    async _api(path, { method, body, auth } = {}) {
        const headers = {};
        if (body) headers['Content-Type'] = 'application/json';
        if (auth && this._token()) headers['Authorization'] = `Bearer ${this._token()}`;
        const r = await fetch(`${CloudSaveManager._baseUrl()}/api/maps${path}`, { method, headers, body: body && JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.error) throw new Error(j.error || `HTTP ${r.status}`);
        return j;
    }

    /** @param {{ sort: 'popular'|'newest', mine?: boolean, emptyText: string }} query */
    async _loadFromServer({ sort, mine, emptyText }, append) {
        const request = ++this._request;
        if (!append) this._empty('Loading…');
        const params = new URLSearchParams({ sort, limit: PER_PAGE, offset: this._offset });
        if (mine) params.set('mine', '1');
        try {
            const { maps = [] } = await this._api(`?${params}`, { auth: mine });
            if (request !== this._request) return;
            this._offset += maps.length;
            if (!append) this._list.replaceChildren();
            if (!append && !maps.length) { this._empty(emptyText); return; }
            this._list.append(...maps.map(map => this._serverRow(map)));
            this._more.hidden = maps.length < PER_PAGE;
        } catch (e) {
            if (!append && request === this._request) this._empty(`The maps could not be loaded: ${e.message}`);
        }
    }

    /** One map: symbol, name, note and its buttons, given as [label, icon, action, look]. */
    _row({ name, biome, note, buttons }) {
        const { rgb } = BIOME_META[biome] || BIOME_META.generic;
        const icon = BIOME_ICONS[biome] || (hasMenuIcon(biome) ? biome : 'maps');
        const row = document.createElement('article');
        row.className = 'm-card map';
        row.innerHTML = `<div class="map-line" style="--dot: rgb(${rgb})">${menuIcon(icon)}<span class="m-row-text"><b>${escapeHTML(name)}</b><small>${escapeHTML(note)}</small></span></div>`;
        row.firstChild.append(...buttons.map(([label, symbol, action, look = 'is-quiet']) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `m-btn ${look}`;
            btn.innerHTML = `${menuIcon(symbol)}<span>${label}</span>`;
            btn.onclick = () => action(btn, row);
            return btn;
        }));
        return row;
    }

    /** @returns {{ name: string, biome: string, note: string, buttons: Array }} */
    _describe(map) {
        return {
            name: map.name, biome: map.biomeType,
            note: `by ${map.author}, played ${fmt(map.playCount)} ${map.playCount === 1 ? 'time' : 'times'}`,
            buttons: [
                [fmt(map.likeCount), 'heart', btn => this._like(map.id, btn)],
                ['Scores', 'trophy', (btn, row) => this._toggleScores(map.id, btn, row)],
                ['Play', 'play', btn => this._playFromServer(map.id, btn), ''],
            ],
        };
    }

    _serverRow(map) {
        const row = this._row(this._describe(map));
        row.querySelector('button').setAttribute('aria-label', `Like, ${map.likeCount} so far`);
        return row;
    }

    async _playFromServer(mapId, btn) {
        btn.disabled = true;
        try {
            const { mapData } = await this._api(`/${mapId}`);
            this._play(mapData, mapId);
        } catch (e) {
            showMessage('Could not load map', e.message);
        }
        btn.disabled = false;
    }

    _play(mapData, mapId) {
        window.pendingCustomMap = mapData;
        window.currentCustomMapId = mapId;
        this._leave();
        window.startGame?.('WORKSHOP');
    }

    async _like(mapId, btn) {
        if (!this._token()) { showMessage('Sign in first', 'You need an account to like maps.'); return; }
        btn.disabled = true;
        try {
            const { liked, likeCount } = await this._api(`/${mapId}/like`, { method: 'POST', auth: true });
            btn.lastElementChild.textContent = fmt(likeCount);
            btn.classList.toggle('is-liked', liked);
            btn.setAttribute('aria-label', `${liked ? 'Liked' : 'Like'}, ${likeCount} so far`);
        } catch { /* the number stays as it is */ }
        btn.disabled = false;
    }

    async _toggleScores(mapId, btn, row) {
        const open = row.querySelector('.map-scores');
        if (open) { open.remove(); return; }
        const area = document.createElement('div');
        area.className = 'map-scores';
        area.textContent = 'Loading scores…';
        row.append(area);
        try {
            const { entries = [] } = await this._api(`/${mapId}/leaderboard?limit=10`);
            if (!entries.length) { area.textContent = 'No scores yet.'; return; }
            const time = s => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '—');
            area.innerHTML = `<table class="m-table"><tr><th>Player</th><th>Hero</th><th>Wave</th><th>Time</th><th>Score</th></tr>${entries.map((e, i) =>
                `<tr><td>${i + 1}. ${escapeHTML(e.username)}</td><td>${escapeHTML(getHeroProfile(e.hero || '?').name)}</td><td>${fmt(e.wave)}</td><td>${time(e.timeSec)}</td><td>${fmt(e.score)}</td></tr>`).join('')}</table>`;
        } catch {
            area.textContent = 'The scores could not be loaded.';
        }
    }
}
