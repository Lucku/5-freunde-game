import { showMessage } from '../UI/dialog.js';

/**
 * Persisted save management — HMAC-signed encode/decode, ring-buffer backups,
 * schema migrations. Top-level shape is documented in `types/schemas.js` as
 * `SaveData`; bump `SCHEMA_VERSION` + add a `MIGRATIONS[]` entry whenever that
 * shape changes.
 *
 * @typedef {import('../types/schemas.js').SaveData} SaveData
 */
class SaveManager {
    // Secret used to derive the HMAC signing key.
    // Lives in client-side JS — a determined attacker can find it — but this stops
    // all casual save editing and makes tampering detectable at load time.
    static _SECRET = 'FriendeSecretKey_v2__7!zQ#pL9rW$mX@nK3&hJ6^tY8*cB0-vN1=aD4+sF5~gH2';

    // Cached CryptoKey so we only import once per session.
    static _keyPromise = null;

    // Serializes save writes. saveGame is async (awaits encode), so two
    // overlapping calls (autosave + user action, or a cloud apply during an
    // autosave) could interleave read-prev → rotate-backup → write and corrupt a
    // backup slot or write the main file out of order. All saves chain here.
    static _saveChain = Promise.resolve();

    // Schema version. Bump when adding a migration that changes structure.
    // Saves without a `version` field are treated as v0 (pre-migration era).
    static SCHEMA_VERSION = 2;

    // Sequential migrations applied on load when stored version < SCHEMA_VERSION.
    // Each entry: { from, to, fn(data) -> data }. Pure transforms only; do not
    // touch disk / network. Backup blob is written before any migration runs.
    /** @type {Array<{ from: number, to: number, fn: (data: SaveData) => SaveData }>} */
    static MIGRATIONS = [
        {
            from: 0, to: 1, fn(data) {
                // v0 → v1: stamp version field on legacy saves. Defensive merge in
                // loadGame backfills missing top-level keys (story, altar, weekly),
                // so no structural changes are needed here.
                return data;
            }
        },
        {
            from: 1, to: 2, fn(data) {
                // v1 → v2: Plant and Psycho shared the rune ids p1–p3, Love and
                // Lightning l1–l3, so one switch turned on both. Psycho now has
                // py1–py3 and Lightning lg1–lg3. A rune that was on stays on for
                // each of the two heroes that has earned it.
                const active = data.altar && data.altar.active;
                if (!Array.isArray(active)) return data;
                const earned = (hero, level) => ((data[hero] && data[hero].prestige) || 0) >= level;
                const split = (id) => {
                    const m = /^([pl])([123])$/.exec(id);
                    if (!m) return [id];
                    const level = m[2] * 2 - 1; // runes 1, 2, 3 need hard mode 1, 3, 5
                    const [oldHero, newHero, prefix] = m[1] === 'p' ? ['plant', 'psycho', 'py'] : ['love', 'lightning', 'lg'];
                    return [...(earned(oldHero, level) ? [id] : []), ...(earned(newHero, level) ? [prefix + m[2]] : [])];
                };
                data.altar.active = active.flatMap(split);
                return data;
            }
        }
    ];

    // Per-DLC schema migrations, keyed by DLC id. Lets each DLC own its
    // own version line (`dlcVersion` in its manifest) instead of bolting every
    // DLC change onto the monolithic top-level MIGRATIONS table. Each entry:
    // `{ from, to, migrate(saveData) }` — pure transform, ascending order.
    // Empty today; the framework (`applyDLCVersion`) is what establishes.
    /** @type {Record<string, Array<{ from: number, to: number, migrate: (data: SaveData) => void }>>} */
    static DLC_MIGRATIONS = {};

    /**
     * Record the version a DLC's content was last reconciled to in this
     * save, running any pending per-DLC migrations between the recorded and
     * current version. Called by DLCManager when a DLC activates.
     *
     * - First sighting (no recorded version): stamp `currentVersion`, run no
     *   migration — already-unlocked content is assumed at the current shape.
     * - recorded < current: run `DLC_MIGRATIONS[id]` entries in (recorded, current],
     *   then stamp current.
     * - recorded >= current: no-op (up to date, or a downgrade we won't touch).
     *
     * @param {SaveData} saveData  the live save object (mutated in place)
     * @param {string} id          DLC id
     * @param {number} currentVersion  the DLC manifest's `dlcVersion`
     * @returns {SaveData}
     */
    static applyDLCVersion(saveData, id, currentVersion) {
        if (!saveData || typeof currentVersion !== 'number') return saveData;
        if (!saveData.dlcVersions || typeof saveData.dlcVersions !== 'object') {
            saveData.dlcVersions = {};
        }
        const recorded = saveData.dlcVersions[id];
        if (typeof recorded !== 'number') {
            saveData.dlcVersions[id] = currentVersion;
            return saveData;
        }
        if (recorded >= currentVersion) return saveData;
        const migrations = SaveManager.DLC_MIGRATIONS[id] || [];
        for (const m of migrations) {
            if (m.from >= recorded && m.to <= currentVersion) {
                try {
                    m.migrate(saveData);
                    console.log(`Save: DLC ${id} migrated v${m.from} → v${m.to}`);
                } catch (e) {
                    console.error(`Save: DLC ${id} migration v${m.from}→v${m.to} failed:`, e);
                }
            }
        }
        saveData.dlcVersions[id] = currentVersion;
        return saveData;
    }

    static _getKey() {
        if (!this._keyPromise) {
            this._keyPromise = crypto.subtle.importKey(
                'raw',
                new TextEncoder().encode(this._SECRET),
                { name: 'HMAC', hash: 'SHA-256' },
                false,
                ['sign', 'verify']
            );
        }
        return this._keyPromise;
    }

    static async _sign(plaintext) {
        const key = await this._getKey();
        const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(plaintext));
        return btoa(String.fromCharCode(...new Uint8Array(sig)));
    }

    static async _verify(plaintext, b64Sig) {
        const key = await this._getKey();
        const sigBytes = Uint8Array.from(atob(b64Sig), c => c.charCodeAt(0));
        return crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(plaintext));
    }

    /**
     * Encode + sign a SaveData blob. Outer envelope is `btoa(JSON({d, s}))`
     * where `d` = base64(JSON(data)) and `s` = base64(HMAC-SHA256(d)).
     * @param {SaveData} data
     * @returns {Promise<string|null>} encoded blob, or null on encode failure
     */
    static async encodeSaveData(data) {
        try {
            const json = JSON.stringify(data);
            const b64 = btoa(unescape(encodeURIComponent(json)));
            const sig = await this._sign(b64);
            // Outer envelope: { d: base64-data, s: base64-hmac }
            return btoa(JSON.stringify({ d: b64, s: sig }));
        } catch (e) {
            console.error('Failed to encode save data:', e);
            return null;
        }
    }

    /**
     * Decode + HMAC-verify a save blob. Returns the parsed SaveData on success
     * or null on tamper / parse failure. Transparently migrates legacy formats
     * (plain JSON, unsigned base64).
     * @param {string} raw
     * @returns {Promise<SaveData|null>}
     */
    static async decodeSaveData(raw) {
        // Once a signed save has been written on this install, unsigned formats
        // can only reappear via a manual file swap — i.e. tampering — so reject
        // them instead of accepting the downgrade. Genuine legacy saves (flag not
        // yet set) still migrate transparently exactly once.
        const _legacyBlocked = SaveManager._signedEstablished();
        try {
            // Legacy format 1: plain JSON (migrate transparently)
            if (raw.trim().startsWith('{')) {
                if (_legacyBlocked) { console.error('Save: rejecting unsigned plain-JSON blob (downgrade/tamper)'); return null; }
                console.warn('Save: migrating from plain-JSON format');
                return JSON.parse(raw);
            }

            let envelope;
            try {
                envelope = JSON.parse(atob(raw));
            } catch (_) {
                // base64 decoded to something that isn't JSON at all — try the
                // old encode path: btoa(unescape(encodeURIComponent(json)))
                if (_legacyBlocked) { console.error('Save: rejecting unsigned base64 blob (downgrade/tamper)'); return null; }
                console.warn('Save: migrating from unsigned base64 format');
                const json = decodeURIComponent(escape(atob(raw)));
                return JSON.parse(json);
            }

            // New format: { d, s }
            if (typeof envelope.d === 'string' && typeof envelope.s === 'string') {
                // Correct — fall through to HMAC verification below.
            } else if (envelope && (envelope.global !== undefined || envelope.fire !== undefined)) {
                // Legacy format: base64 decoded directly to a save object (all-ASCII save data).
                if (_legacyBlocked) { console.error('Save: rejecting unsigned ASCII blob (downgrade/tamper)'); return null; }
                console.warn('Save: migrating from unsigned base64 format (ASCII path)');
                return envelope;
            } else {
                console.error('Save: unrecognised envelope structure');
                return null;
            }

            const valid = await this._verify(envelope.d, envelope.s);
            if (!valid) {
                console.error('Save: HMAC verification failed — save file may have been tampered with');
                return null;
            }

            const json = decodeURIComponent(escape(atob(envelope.d)));
            return JSON.parse(json);
        } catch (e) {
            console.error('Failed to decode save data:', e);
            return null;
        }
    }

    // Ring-buffer backup count. Bumping is non-breaking — older slots
    // beyond the new cap remain on disk until overwritten in their turn.
    // Sourced from GAMEPLAY constants when available; falls back to 5 to
    // keep SaveManager loadable before Constants.js (Phase 1 leaf-file ESM order).
    static BACKUP_COUNT = (typeof window !== 'undefined' && window.GAMEPLAY)
        ? window.GAMEPLAY.SAVE_BACKUP_SLOTS : 5;

    // Rotate the previous encoded blob into a numbered backup slot before
    // overwriting. Single-slot rotation: oldest slot wins next write.
    static _rotateBackup(prevEncoded) {
        if (!prevEncoded) return;
        // Pick the slot whose mtime is oldest (or empty); deterministic fallback
        // is slot 1 → 2 → … → N round-robin if mtime unavailable.
        try {
            if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined' && typeof saveFilePath !== 'undefined') {
                let pickSlot = 1;
                let oldest = Infinity;
                for (let i = 1; i <= SaveManager.BACKUP_COUNT; i++) {
                    const p = `${saveFilePath}.bak${i}`;
                    if (!fs.existsSync(p)) { pickSlot = i; break; }
                    const mt = fs.statSync(p).mtimeMs;
                    if (mt < oldest) { oldest = mt; pickSlot = i; }
                }
                fs.writeFileSync(`${saveFilePath}.bak${pickSlot}`, prevEncoded);
            } else {
                let pickSlot = 1;
                let oldest = Infinity;
                for (let i = 1; i <= SaveManager.BACKUP_COUNT; i++) {
                    const k = `5FreundeSave.bak${i}`;
                    const v = localStorage.getItem(k);
                    if (!v) { pickSlot = i; break; }
                    const tsKey = `${k}.ts`;
                    const ts = Number(localStorage.getItem(tsKey)) || 0;
                    if (ts < oldest) { oldest = ts; pickSlot = i; }
                }
                const k = `5FreundeSave.bak${pickSlot}`;
                localStorage.setItem(k, prevEncoded);
                localStorage.setItem(`${k}.ts`, String(Date.now()));
            }
        } catch (e) {
            console.error('Save: failed to rotate backup:', e);
        }
    }

    // List existing backups newest-first. Each entry: { slot, ts, size, source }.
    static listBackups() {
        const out = [];
        try {
            if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined' && typeof saveFilePath !== 'undefined') {
                for (let i = 1; i <= SaveManager.BACKUP_COUNT; i++) {
                    const p = `${saveFilePath}.bak${i}`;
                    if (!fs.existsSync(p)) continue;
                    const st = fs.statSync(p);
                    out.push({ slot: i, ts: st.mtimeMs, size: st.size, source: 'disk', path: p });
                }
            } else {
                for (let i = 1; i <= SaveManager.BACKUP_COUNT; i++) {
                    const k = `5FreundeSave.bak${i}`;
                    const v = localStorage.getItem(k);
                    if (!v) continue;
                    const ts = Number(localStorage.getItem(`${k}.ts`)) || 0;
                    out.push({ slot: i, ts, size: v.length, source: 'localStorage', path: k });
                }
            }
        } catch (e) {
            console.error('Save: failed to list backups:', e);
        }
        out.sort((a, b) => b.ts - a.ts);
        return out;
    }

    // Restore a backup slot to the main save path. Returns true on success.
    static async restoreBackup(slot) {
        try {
            let encoded = null;
            if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined' && typeof saveFilePath !== 'undefined') {
                const p = `${saveFilePath}.bak${slot}`;
                if (!fs.existsSync(p)) return false;
                encoded = fs.readFileSync(p, 'utf8');
                // Rotate current save into a fresh backup slot before clobbering.
                const cur = fs.existsSync(saveFilePath) ? fs.readFileSync(saveFilePath, 'utf8') : null;
                if (cur) this._rotateBackup(cur);
                fs.writeFileSync(saveFilePath, encoded);
            } else {
                const k = `5FreundeSave.bak${slot}`;
                encoded = localStorage.getItem(k);
                if (!encoded) return false;
                const cur = localStorage.getItem('5FreundeSave');
                if (cur) this._rotateBackup(cur);
                localStorage.setItem('5FreundeSave', encoded);
            }
            // Decode to verify integrity. If HMAC fails, decodeSaveData returns null.
            const data = await this.decodeSaveData(encoded);
            if (!data) {
                console.error('Save: restored blob failed HMAC verification');
                return false;
            }
            return true;
        } catch (e) {
            console.error('Save: failed to restore backup:', e);
            return false;
        }
    }

    /**
     * Persist a SaveData object to disk (Electron) or localStorage (web), with
     * ring-buffer backup rotation. Stamps the current SCHEMA_VERSION before
     * encoding so older blobs auto-fix on next write.
     * @param {SaveData} data
     * @returns {Promise<string|null>} encoded blob written, or null on failure
     */
    static saveGame(data) {
        // Chain onto the in-flight save so writes never interleave. The chain
        // must not reject, or a single failed save would wedge all later ones.
        const run = SaveManager._saveChain.then(() => SaveManager._saveGameImpl(data));
        SaveManager._saveChain = run.catch(() => {});
        return run;
    }

    // Persisted flag: has a signed save ever been written on this install?
    // Gates one-time acceptance of legacy unsigned formats in decodeSaveData.
    static _signedEstablished() {
        try { return typeof localStorage !== 'undefined' && localStorage.getItem('5FreundeSaveSigned') === '1'; }
        catch (_) { return false; }
    }
    static _markSignedEstablished() {
        try { if (typeof localStorage !== 'undefined') localStorage.setItem('5FreundeSaveSigned', '1'); } catch (_) { /* ignore */ }
    }

    static async _saveGameImpl(data) {
        if (!data) return null;

        // Always stamp current schema version before encoding so out-of-date
        // saves get fixed on the next write without an explicit migration step.
        data.version = SaveManager.SCHEMA_VERSION;

        const encoded = await this.encodeSaveData(data);
        if (!encoded) return null;

        // Ring-buffer the previous blob before overwriting.
        const prev = this.getRawBlob();
        if (prev && prev !== encoded) this._rotateBackup(prev);

        if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined') {
            try {
                fs.writeFileSync(saveFilePath, encoded);
                SaveManager._markSignedEstablished();
            } catch (e) {
                console.error('Failed to save game to disk:', e);
            }
        } else {
            localStorage.setItem('5FreundeSave', encoded);
            SaveManager._markSignedEstablished();
        }

        console.log('Game Saved Successfully');
        return encoded;
    }

    // Write a one-shot backup of the current encoded blob before a migration runs.
    // Single slot (not a ring buffer) — overwrites on each migration boundary.
    static _writePreMigrationBackup(encoded, fromVersion) {
        if (!encoded) return;
        const tag = `pre_v${fromVersion}_to_v${SaveManager.SCHEMA_VERSION}`;
        try {
            if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined' && typeof saveFilePath !== 'undefined') {
                fs.writeFileSync(saveFilePath + `.${tag}.bak`, encoded);
            } else {
                localStorage.setItem(`5FreundeSave.${tag}.bak`, encoded);
            }
            console.log(`Save: pre-migration backup written (${tag})`);
        } catch (e) {
            console.error('Save: failed to write pre-migration backup:', e);
        }
    }

    /**
     * Run all applicable MIGRATIONS in order. Returns the migrated SaveData.
     * @param {SaveData} data
     * @returns {SaveData}
     */
    static _migrate(data) {
        const stored = (typeof data.version === 'number' && data.version >= 0) ? data.version : 0;
        if (stored >= SaveManager.SCHEMA_VERSION) {
            // Same or newer (newer = forward-compat scenario; leave as-is)
            data.version = SaveManager.SCHEMA_VERSION;
            return data;
        }
        let cur = stored;
        for (const m of SaveManager.MIGRATIONS) {
            if (m.from < cur) continue;
            if (m.from !== cur) {
                console.warn(`Save: migration gap — no path from v${cur} to v${m.from}, aborting`);
                break;
            }
            try {
                data = m.fn(data) || data;
                cur = m.to;
                console.log(`Save: migrated v${m.from} → v${m.to}`);
            } catch (e) {
                console.error(`Save: migration v${m.from}→v${m.to} threw:`, e);
                break;
            }
        }
        data.version = cur;
        return data;
    }

    // Returns the raw encoded save blob from disk/localStorage without decoding.
    static getRawBlob() {
        try {
            if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined') {
                if (fs.existsSync(saveFilePath)) return fs.readFileSync(saveFilePath, 'utf8');
            } else {
                return localStorage.getItem('5FreundeSave') || null;
            }
        } catch (e) {
            console.error('Failed to read raw save blob:', e);
        }
        return null;
    }

    /**
     * Load + migrate + defensive-merge the on-disk save. Falls back to a fresh
     * clone of `defaultSaveData` when no save exists or HMAC verification fails.
     * @param {SaveData} defaultSaveData
     * @returns {Promise<SaveData>}
     */
    static async loadGame(defaultSaveData) {
        let data = null;
        let rawBlob = null;

        try {
            if (typeof isElectron !== 'undefined' && isElectron && typeof fs !== 'undefined') {
                if (fs.existsSync(saveFilePath)) {
                    rawBlob = fs.readFileSync(saveFilePath, 'utf8');
                    data = await this.decodeSaveData(rawBlob);
                }
            } else {
                rawBlob = localStorage.getItem('5FreundeSave');
                if (rawBlob) data = await this.decodeSaveData(rawBlob);
            }
        } catch (e) {
            console.error('Failed to load save file:', e);
        }

        if (data) {
            const storedVersion = (typeof data.version === 'number') ? data.version : 0;
            if (storedVersion < SaveManager.SCHEMA_VERSION) {
                this._writePreMigrationBackup(rawBlob, storedVersion);
                data = this._migrate(data);
            }

            const merged = {
                ...defaultSaveData, ...data,
                global: { ...defaultSaveData.global, ...data.global }
            };

            // Defensive merge for new top-level keys (idempotent — also covers
            // partial migrations / hand-edited saves).
            if (!merged.story) merged.story = { unlockedChapters: [], enabled: true };
            else if (merged.story.enabled === undefined) merged.story.enabled = true;
            if (!merged.altar)  merged.altar  = { active: [] };
            if (!merged.weekly) merged.weekly = { lastCompleted: null };

            merged.version = SaveManager.SCHEMA_VERSION;
            return merged;
        }

        const fresh = structuredClone(defaultSaveData);
        fresh.version = SaveManager.SCHEMA_VERSION;
        return fresh;
    }

    static exportSave(data) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'freunde_savegame.json';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }

    static importSave(file, callback) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (e) {
            try {
                const json = JSON.parse(e.target.result);
                // Validate against keys the schema actually has — the old check
                // required `json.unlocks`, which never existed, so every export
                // failed to re-import.
                if (json.global && json.metaUpgrades) {
                    callback(SaveManager._migrate(json)); // saving stamps the current version
                } else {
                    showMessage('Invalid save file', 'This file is not a 5 Freunde save.');
                }
            } catch (err) {
                console.error(err);
                showMessage('Failed to read save file', 'The file may be damaged.');
            }
        };
        reader.readAsText(file);
    }
}

// `window.SaveManager` shim retired; CloudSaveManager + game.js import directly.
export { SaveManager };
export default SaveManager;
