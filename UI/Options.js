import { applyOneHandedScheme } from '../Config.js';
// Explicit imports replace bare `CloudSaveManager` / `window.HUDLayout` reads.
import { CloudSaveManager } from '../Managers/CloudSaveManager.js';
import { HUDLayout } from '../Managers/HUDLayout.js';

class OptionsUI {
    openOptions() {
        if (window.setUIState) window.setUIState('OPTIONS');
        const screen = document.getElementById('options-screen');
        if (screen) screen.style.display = 'flex';
        this.updateOptionButtons();
    }

    closeOptions() {
        if (window.setUIState) window.setUIState('MENU');
        const screen = document.getElementById('options-screen');
        if (screen) screen.style.display = 'none';
    }

    toggleOption(key) {
        if (typeof window.gameConfig === 'undefined') return;

        // toggleSetting is in Config.js
        if (typeof window.toggleSetting === 'function') {
            window.toggleSetting(key);
        } else {
            // Fallback if toggleSetting is explicitly local to game.js (unlikely for config)
            window.gameConfig[key] = !window.gameConfig[key];
            if (localStorage) {
                localStorage.setItem('5FreundeConfig', JSON.stringify(window.gameConfig));
            }
        }
        // Toggling telemetry from Options also marks consent as seen,
        // otherwise the first-launch modal would re-prompt on next boot.
        if (key === 'telemetryEnabled') {
            window.gameConfig.telemetryConsentSeen = true;
            if (typeof window.saveConfig === 'function') window.saveConfig();
            else if (localStorage) {
                try { localStorage.setItem('5FreundeConfig', JSON.stringify(window.gameConfig)); } catch (_) {}
            }
        }
        this.updateOptionButtons();
    }

    updateOptionButtons() {
        if (typeof window.gameConfig === 'undefined') return;

        const map = {
            'damageNumbers':           'opt-dmg-btn',
            'minimapEnabled':          'opt-minimap-btn',
            'screenShake':             'opt-shake-btn',
            'postFX':                  'opt-postfx-btn',
            'gpuRenderer':             'opt-gpu-btn',
            'controllerVibration':     'opt-vibration-btn',
            'showIntroScreens':        'opt-intro-btn',
            'subtitlesEnabled':        'opt-subtitles-btn',
            'reducedMotion':           'opt-reduced-motion-btn',
            'crashReportsEnabled':     'opt-crash-btn',
            'telemetryEnabled':        'opt-telemetry-btn',
            'cloudSaveEnabled':        'opt-cloud-btn',
            'highContrast':            'opt-highcontrast-btn',
            'screenReaderHints':       'opt-screenreader-btn',
            'holdToFireToggle':        'opt-holdtofire-btn',
            'pauseOnFocusLoss':        'opt-pausefocus-btn',
            'pauseOnGamepadDisconnect': 'opt-pausegamepad-btn'
        };

        for (const k in map) {
            const btn = document.getElementById(map[k]);
            if (btn) {
                const isActive = window.gameConfig[k];
                btn.innerText = isActive ? "ON" : "OFF";
                btn.className = isActive ? "opt-toggle-btn active" : "opt-toggle-btn";
            }
        }

        // Volume sliders rendered as percent buttons.
        const volMap = {
            'musicVolume': 'opt-musicvol-btn',
            'sfxVolume':   'opt-sfxvol-btn',
            'voiceVolume': 'opt-voicevol-btn',
            'uiVolume':    'opt-uivol-btn'
        };
        for (const key in volMap) {
            const btn = document.getElementById(volMap[key]);
            if (!btn) continue;
            const pct = Math.round((Number(window.gameConfig[key]) || 0) * 100);
            btn.innerText = pct === 0 ? 'MUTE' : `${pct}%`;
            btn.className = (pct === 0) ? 'opt-toggle-btn' : 'opt-toggle-btn active';
        }

        // Colorblind cycles through 4 modes — render label rather than ON/OFF
        const cbBtn = document.getElementById('opt-colorblind-btn');
        if (cbBtn) {
            const mode = window.gameConfig.colorblindMode || 'off';
            const labels = { off: 'OFF', deuteranopia: 'DEUTAN', protanopia: 'PROTAN', tritanopia: 'TRITAN' };
            cbBtn.innerText = labels[mode] || 'OFF';
            cbBtn.className = (mode === 'off') ? 'opt-toggle-btn' : 'opt-toggle-btn active';
        }

        const scaleBtn = document.getElementById('opt-renderscale-btn');
        if (scaleBtn) {
            const scale = Number(window.gameConfig.renderScale);
            scaleBtn.innerText = scale ? `${scale * 100}%` : 'AUTO';
            scaleBtn.className = scale ? 'opt-toggle-btn active' : 'opt-toggle-btn';
        }
        const lightBtn = document.getElementById('opt-lighting-btn');
        if (lightBtn) {
            const level = window.gameConfig.lighting || 'auto';
            lightBtn.innerText = level.toUpperCase();
            lightBtn.className = level === 'auto' || level === 'off' ? 'opt-toggle-btn' : 'opt-toggle-btn active';
        }

        // Font scale: cycle through preset sizes — render label.
        const fontBtn = document.getElementById('opt-fontscale-btn');
        if (fontBtn) {
            const scale = Number(window.gameConfig.fontScale) || 1.0;
            const labels = [
                { v: 0.8,  label: 'SMALL' },
                { v: 1.0,  label: 'NORMAL' },
                { v: 1.25, label: 'LARGE' },
                { v: 1.5,  label: 'X-LARGE' }
            ];
            const match = labels.find(l => Math.abs(l.v - scale) < 0.01) || labels[1];
            fontBtn.innerText = match.label;
            fontBtn.className = (Math.abs(match.v - 1.0) < 0.01) ? 'opt-toggle-btn' : 'opt-toggle-btn active';
        }

        // Aim assist: percent label.
        const aimBtn = document.getElementById('opt-aimassist-btn');
        if (aimBtn) {
            const pct = Math.round((Number(window.gameConfig.aimAssist) || 0) * 100);
            aimBtn.innerText = pct === 0 ? 'OFF' : `${pct}%`;
            aimBtn.className = (pct === 0) ? 'opt-toggle-btn' : 'opt-toggle-btn active';
        }

        // One-handed scheme: label.
        const oneHandBtn = document.getElementById('opt-onehand-btn');
        if (oneHandBtn) {
            const scheme = window.gameConfig.oneHandedScheme || 'off';
            const labels = { off: 'OFF', leftHand: 'LEFT', rightHand: 'RIGHT' };
            oneHandBtn.innerText = labels[scheme] || 'OFF';
            oneHandBtn.className = (scheme === 'off') ? 'opt-toggle-btn' : 'opt-toggle-btn active';
        }

        this._updateCloudAccountRow();
    }

    cycleColorblindMode() {
        if (typeof window.gameConfig === 'undefined') return;
        const order = ['off', 'deuteranopia', 'protanopia', 'tritanopia'];
        const cur = window.gameConfig.colorblindMode || 'off';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        window.gameConfig.colorblindMode = next;
        if (typeof saveConfig === 'function') saveConfig();
        this.updateOptionButtons();
    }

    cycleVolume(key) {
        if (typeof window.gameConfig === 'undefined') return;
        const order = [0, 0.25, 0.5, 0.75, 1.0];
        const cur = Number(window.gameConfig[key]);
        let idx = order.findIndex(v => Math.abs(v - cur) < 0.01);
        if (idx < 0) idx = order.length - 1;
        window.gameConfig[key] = order[(idx + 1) % order.length];
        if (typeof saveConfig === 'function') saveConfig();
        if (typeof window.audioManager !== 'undefined') window.audioManager.updateSettings();
        this.updateOptionButtons();
    }

    cycleRenderScale() {
        if (typeof window.gameConfig === 'undefined') return;
        const order = ['auto', 0.75, 1, 1.5, 2];
        window.gameConfig.renderScale = order[(order.indexOf(window.gameConfig.renderScale) + 1) % order.length];
        if (typeof saveConfig === 'function') saveConfig();
        this.updateOptionButtons();
    }

    cycleLighting() {
        if (typeof window.gameConfig === 'undefined') return;
        const order = ['auto', 'off', 'low', 'medium', 'high', 'ultra'];
        window.gameConfig.lighting = order[(order.indexOf(window.gameConfig.lighting) + 1) % order.length];
        if (typeof saveConfig === 'function') saveConfig();
        this.updateOptionButtons();
    }

    cycleFontScale() {
        if (typeof window.gameConfig === 'undefined') return;
        const order = [0.8, 1.0, 1.25, 1.5];
        const cur = Number(window.gameConfig.fontScale) || 1.0;
        let idx = order.findIndex(v => Math.abs(v - cur) < 0.01);
        if (idx < 0) idx = 1;
        window.gameConfig.fontScale = order[(idx + 1) % order.length];
        if (typeof saveConfig === 'function') saveConfig();
        this.updateOptionButtons();
    }

    cycleAimAssist() {
        if (typeof window.gameConfig === 'undefined') return;
        const order = [0, 0.25, 0.5, 0.75, 1.0];
        const cur = Number(window.gameConfig.aimAssist) || 0;
        let idx = order.findIndex(v => Math.abs(v - cur) < 0.01);
        if (idx < 0) idx = 0;
        window.gameConfig.aimAssist = order[(idx + 1) % order.length];
        if (typeof saveConfig === 'function') saveConfig();
        this.updateOptionButtons();
    }

    cycleOneHandedScheme() {
        if (typeof window.gameConfig === 'undefined') return;
        const order = ['off', 'leftHand', 'rightHand'];
        const cur = window.gameConfig.oneHandedScheme || 'off';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        // Direct import; was `window.applyOneHandedScheme(next)`
        applyOneHandedScheme(next);
        this.updateOptionButtons();
        // Rebuild remap rows in case modal is open.
        if (typeof this.renderRemapRows === 'function') this.renderRemapRows();
    }

    openRemap() {
        const modal = document.getElementById('remap-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        this.renderRemapRows();
    }

    closeRemap() {
        const modal = document.getElementById('remap-modal');
        if (modal) modal.style.display = 'none';
        if (window.inputManager && window.inputManager._remapAction) {
            window.inputManager.cancelRemap();
        }
    }

    openGamepadRemap() {
        const modal = document.getElementById('gamepad-remap-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        this.renderGamepadRemapRows();
    }

    closeGamepadRemap() {
        const modal = document.getElementById('gamepad-remap-modal');
        if (modal) modal.style.display = 'none';
        if (window.inputManager && window.inputManager._gpRemapAction) {
            window.inputManager.cancelGamepadRemap();
        }
    }

    renderRemapRows() {
        const list = document.getElementById('remap-list');
        if (!list) return;
        const cfg = window.gameConfig || {};
        const bindings = cfg.keyBindings || {};
        const ACTIONS = [
            { id: 'moveUp',    label: 'Move Up' },
            { id: 'moveDown',  label: 'Move Down' },
            { id: 'moveLeft',  label: 'Move Left' },
            { id: 'moveRight', label: 'Move Right' },
            { id: 'shoot',     label: 'Shoot (key)' },
            { id: 'melee',     label: 'Melee' },
            { id: 'dash',      label: 'Dash' },
            { id: 'special',   label: 'Special' },
            { id: 'pause',     label: 'Pause' }
        ];
        list.innerHTML = '';
        for (const a of ACTIONS) {
            const row = document.createElement('div');
            row.className = 'options-row';
            const labelKeys = (bindings[a.id] || []).map(k => k === ' ' ? 'Space' : k.toUpperCase()).join(' / ') || '—';
            row.innerHTML = `
                <div class="options-row-left">
                    <span class="options-icon">⌨</span>
                    <span class="options-label">${a.label}</span>
                </div>
                <button class="opt-toggle-btn" data-action="${a.id}">${labelKeys}</button>
            `;
            const btn = row.querySelector('button');
            btn.addEventListener('click', () => {
                btn.innerText = 'PRESS KEY...';
                btn.classList.add('active');
                window.inputManager.beginRemap(a.id, () => {
                    this.renderRemapRows();
                });
            });
            list.appendChild(row);
        }
    }

    renderGamepadRemapRows() {
        const list = document.getElementById('gamepad-remap-list');
        if (!list) return;
        const cfg = window.gameConfig || {};
        const bindings = cfg.gamepadBindings || {};
        const ACTIONS = [
            { id: 'shoot',   label: 'Shoot' },
            { id: 'melee',   label: 'Melee' },
            { id: 'dash',    label: 'Dash' },
            { id: 'special', label: 'Special' },
            { id: 'pause',   label: 'Pause' }
        ];
        const BUTTON_NAMES = {
            0: 'A', 1: 'B', 2: 'X', 3: 'Y',
            4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
            8: 'Back', 9: 'Start', 10: 'LS', 11: 'RS',
            12: 'DPad↑', 13: 'DPad↓', 14: 'DPad←', 15: 'DPad→'
        };
        const labelFor = (idx) => BUTTON_NAMES[idx] !== undefined ? BUTTON_NAMES[idx] : `Btn ${idx}`;
        list.innerHTML = '';
        for (const a of ACTIONS) {
            const row = document.createElement('div');
            row.className = 'options-row';
            const ids = bindings[a.id] || [];
            const labelBtns = ids.length ? ids.map(labelFor).join(' / ') : '—';
            row.innerHTML = `
                <div class="options-row-left">
                    <span class="options-icon">🎮</span>
                    <span class="options-label">${a.label}</span>
                </div>
                <button class="opt-toggle-btn" data-action="${a.id}">${labelBtns}</button>
            `;
            const btn = row.querySelector('button');
            btn.addEventListener('click', () => {
                btn.innerText = 'PRESS BUTTON...';
                btn.classList.add('active');
                window.inputManager.beginGamepadRemap(a.id, () => {
                    this.renderGamepadRemapRows();
                });
            });
            list.appendChild(row);
        }
    }

    announce(message) {
        if (!window.gameConfig || !window.gameConfig.screenReaderHints) return;
        let live = document.getElementById('a11y-live-region');
        if (!live) {
            live = document.createElement('div');
            live.id = 'a11y-live-region';
            live.setAttribute('aria-live', 'polite');
            live.setAttribute('aria-atomic', 'true');
            live.style.cssText = 'position:absolute; left:-10000px; width:1px; height:1px; overflow:hidden;';
            document.body.appendChild(live);
        }
        live.textContent = '';
        // Force reflow before re-setting so SR re-announces on repeats.
        void live.offsetWidth;
        live.textContent = message;
    }

    _updateCloudAccountRow() {
        const hostLabel = document.getElementById('opt-server-host-label');
        if (hostLabel) {
            hostLabel.textContent = (typeof CloudSaveManager !== 'undefined')
                ? CloudSaveManager._displayHost()
                : (window.gameConfig?.serverUrl || 'localhost');
        }

        const label = document.getElementById('cloud-account-label');
        const btn   = document.getElementById('opt-cloud-account-btn');
        const account = window.gameConfig?.account || {};

        const loggedIn = !!(account.username && account.token);

        if (loggedIn) {
            if (label) label.textContent = `${account.username}`;
            if (btn) {
                btn.textContent = 'LOGOUT';
                btn.onclick = () => {
                    if (typeof CloudSaveManager !== 'undefined') CloudSaveManager.logout();
                };
            }
        } else {
            if (label) label.textContent = 'Not signed in';
            if (btn) {
                btn.textContent = 'LOGIN';
                btn.onclick = () => {
                    if (typeof CloudSaveManager !== 'undefined') CloudSaveManager.showLoginModal();
                };
            }
        }

        // Cloud Sync toggle only makes sense when logged in
        const cloudSection = document.getElementById('opt-cloud-section');
        if (cloudSection) cloudSection.style.display = loggedIn ? '' : 'none';
    }
}

const optionsUI = new OptionsUI();
window.openOptions = () => optionsUI.openOptions();
window.closeOptions = () => optionsUI.closeOptions();
window.toggleOption = (key) => optionsUI.toggleOption(key);
window.updateOptionButtons = () => optionsUI.updateOptionButtons();
window.cycleColorblindMode = () => optionsUI.cycleColorblindMode();
window.cycleVolume = (key) => optionsUI.cycleVolume(key);
window.cycleRenderScale = () => optionsUI.cycleRenderScale();
window.cycleLighting = () => optionsUI.cycleLighting();
window.cycleFontScale = () => optionsUI.cycleFontScale();
window.cycleAimAssist = () => optionsUI.cycleAimAssist();
window.cycleOneHandedScheme = () => optionsUI.cycleOneHandedScheme();
window.openRemap = () => optionsUI.openRemap();
window.closeRemap = () => optionsUI.closeRemap();
window.openGamepadRemap = () => optionsUI.openGamepadRemap();
window.closeGamepadRemap = () => optionsUI.closeGamepadRemap();
window.a11yAnnounce = (msg) => optionsUI.announce(msg);

// Entry point for the HUD layout edit mode. Hides the Options modal
// (so the user can see the actual HUD) and hands off to HUDLayout.
window.openHudEdit = function () {
    if (!HUDLayout || typeof HUDLayout.enterEditMode !== 'function') {
        console.warn('HUDLayout module not available');
        return;
    }
    const screen = document.getElementById('options-screen');
    if (screen) screen.style.display = 'none';
    HUDLayout.enterEditMode();
};

window.showQuitWarning = function () {
    const el = document.getElementById('quit-run-warning');
    if (el) el.style.opacity = 1;
};

window.hideQuitWarning = function () {
    const el = document.getElementById('quit-run-warning');
    if (el) el.style.opacity = 0;
};

export { OptionsUI, optionsUI };
export default optionsUI;
