import { applyOneHandedScheme, saveConfig, toggleSetting } from '../Config.js';
// Explicit imports replace bare `CloudSaveManager` / `window.HUDLayout` reads.
import { CloudSaveManager } from '../Managers/CloudSaveManager.js';
import { HUDLayout } from '../Managers/HUDLayout.js';
import { menuIcon } from './menuIcons.js';
import { escapeHTML, keepFocus, openPage } from './menuKit.js';

const VOLUMES = [[0, 'Mute'], [0.25, '25%'], [0.5, '50%'], [0.75, '75%'], [1, '100%']];

// What the page shows. A setting is on or off, or has `values` to go through, or is
// a button that opens something. The ids are fixed, the rest is free to change.
const SECTIONS = [
    { title: 'Audio', icon: 'audio', settings: [
        { id: 'opt-musicvol-btn', key: 'musicVolume', label: 'Music volume', values: VOLUMES },
        { id: 'opt-sfxvol-btn',   key: 'sfxVolume',   label: 'SFX volume',   values: VOLUMES },
        { id: 'opt-voicevol-btn', key: 'voiceVolume', label: 'Voice volume', values: VOLUMES },
        { id: 'opt-uivol-btn',    key: 'uiVolume',    label: 'UI volume',    values: VOLUMES },
    ] },
    { title: 'Visuals', icon: 'graphics', settings: [
        { id: 'opt-dmg-btn',        key: 'damageNumbers',  label: 'Damage numbers' },
        { id: 'opt-minimap-btn',    key: 'minimapEnabled', label: 'Minimap' },
        { id: 'opt-hud-layout-btn', label: 'Customize HUD', button: 'Edit', run: () => window.openHudEdit() },
        { id: 'opt-shake-btn',      key: 'screenShake',    label: 'Screen shake' },
        { id: 'opt-postfx-btn',     key: 'postFX',         label: 'Post-FX' },
        { id: 'opt-gpu-btn',        key: 'gpuRenderer',    label: 'GPU renderer' },
        { id: 'opt-renderscale-btn', key: 'renderScale',   label: 'Render scale',
            values: [['auto', 'Auto'], [0.75, '75%'], [1, '100%'], [1.5, '150%'], [2, '200%']] },
        { id: 'opt-lighting-btn',   key: 'lighting',       label: 'Lighting',
            values: [['auto', 'Auto'], ['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']] },
        { id: 'opt-vibration-btn',  key: 'controllerVibration', label: 'Controller vibration' },
    ] },
    { title: 'General', icon: 'general', settings: [
        { id: 'opt-intro-btn',          key: 'showIntroScreens',    label: 'Intro screens' },
        { id: 'opt-subtitles-btn',      key: 'subtitlesEnabled',    label: 'Hero subtitles' },
        { id: 'opt-reduced-motion-btn', key: 'reducedMotion',       label: 'Reduced motion' },
        { id: 'opt-colorblind-btn',     key: 'colorblindMode',      label: 'Colorblind mode',
            values: [['off', 'Off'], ['deuteranopia', 'Deuteranopia'], ['protanopia', 'Protanopia'], ['tritanopia', 'Tritanopia']] },
        { id: 'opt-crash-btn',          key: 'crashReportsEnabled', label: 'Crash reports' },
        { id: 'opt-telemetry-btn',      key: 'telemetryEnabled',    label: 'Anonymous analytics' },
    ] },
    { title: 'Accessibility', icon: 'accessibility', settings: [
        { id: 'opt-highcontrast-btn', key: 'highContrast',     label: 'High contrast UI' },
        { id: 'opt-fontscale-btn',    key: 'fontScale',        label: 'UI font size',
            values: [[0.8, 'Small'], [1, 'Normal'], [1.25, 'Large'], [1.5, 'Extra large']] },
        { id: 'opt-aimassist-btn',    key: 'aimAssist',        label: 'Aim assist',
            values: [[0, 'Off'], [0.25, '25%'], [0.5, '50%'], [0.75, '75%'], [1, '100%']] },
        { id: 'opt-holdtofire-btn',   key: 'holdToFireToggle', label: 'Hold-to-fire toggle' },
        { id: 'opt-onehand-btn',      key: 'oneHandedScheme',  label: 'One-handed scheme', set: applyOneHandedScheme,
            values: [['off', 'Off'], ['leftHand', 'Left'], ['rightHand', 'Right']] },
        { id: 'opt-remap-btn',         label: 'Customize keys',    button: 'Change', run: () => optionsUI.openRemap() },
        { id: 'opt-gamepad-remap-btn', label: 'Customize buttons', button: 'Change', run: () => optionsUI.openGamepadRemap() },
        { id: 'opt-pausefocus-btn',    key: 'pauseOnFocusLoss',         label: 'Pause on focus loss' },
        { id: 'opt-pausegamepad-btn',  key: 'pauseOnGamepadDisconnect', label: 'Pause on controller disconnect' },
        { id: 'opt-screenreader-btn',  key: 'screenReaderHints',        label: 'Screen reader hints' },
    ] },
    { title: 'Server & account', icon: 'server', settings: [
        { id: 'opt-server-btn', label: () => `Server: ${CloudSaveManager._displayHost()}`, button: 'Change', run: () => window.openServerConfigModal() },
        { id: 'opt-cloud-account-btn', label: () => (signedIn() ? `Signed in as ${window.gameConfig.account.username}` : 'Not signed in'),
            button: () => (signedIn() ? 'Sign out' : 'Sign in'),
            run: () => (signedIn() ? CloudSaveManager.logout() : CloudSaveManager.showLoginModal()) },
    ] },
    // Cloud sync only makes sense with an account.
    { title: 'Cloud save', icon: 'cloud', shown: () => signedIn(), settings: [
        { id: 'opt-cloud-btn', key: 'cloudSaveEnabled', label: 'Cloud sync' },
    ] },
];

const signedIn = () => !!(window.gameConfig?.account?.username && window.gameConfig.account.token);
const textOf = value => (typeof value === 'function' ? value() : value);

/** Where the present value stands in the list; for a number in between, the nearest one. */
function valueIndex({ key, values }) {
    const value = window.gameConfig[key];
    const exact = values.findIndex(([v]) => v === value);
    if (exact !== -1 || typeof value !== 'number') return Math.max(0, exact);
    const distance = ([v]) => (typeof v === 'number' ? Math.abs(v - value) : Infinity);
    return values.reduce((best, v, i) => (distance(v) < distance(values[best]) ? i : best), 0);
}

class OptionsUI {
    constructor() {
        this._section = SECTIONS[0];
    }

    openOptions() {
        openPage('options-screen');
        this._section = SECTIONS[0];
        this.updateOptionButtons();
        window.setUIState?.('OPTIONS');
    }

    closeOptions() {
        document.getElementById('options-screen').style.display = 'none';
        window.initMenu?.();
    }

    toggleOption(key) {
        // Whoever switches this here has answered the question of the first launch.
        if (key === 'telemetryEnabled') window.gameConfig.telemetryConsentSeen = true;
        toggleSetting(key);
        this.updateOptionButtons();
    }

    /**
     * Next or previous value of a setting with several values.
     * @param {string} id of its button
     * @param {1|-1} direction
     * @returns {boolean} false if the button has no such setting
     */
    stepOption(id, direction = 1) {
        const setting = SECTIONS.flatMap(s => s.settings).find(s => s.id === id && s.values);
        if (!setting) return false;
        const { key, values, set } = setting;
        const [value] = values[(valueIndex(setting) + direction + values.length) % values.length];
        if (set) set(value);
        else {
            window.gameConfig[key] = value;
            saveConfig();
        }
        this.updateOptionButtons();
        return true;
    }

    updateOptionButtons() {
        const nav = document.getElementById('options-categories'), list = document.getElementById('options-list');
        if (!nav || !list || !window.gameConfig) return;
        const sections = SECTIONS.filter(s => !s.shown || s.shown());
        if (!sections.includes(this._section)) this._section = sections[0];

        keepFocus(nav, () => nav.replaceChildren(...sections.map(section => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = section === this._section ? 'active' : '';
            btn.innerHTML = `${menuIcon(section.icon)}${escapeHTML(section.title)}`;
            btn.onclick = () => {
                this._section = section;
                list.scrollTop = 0;
                this.updateOptionButtons();
            };
            return btn;
        })));
        keepFocus(list, () => list.replaceChildren(...this._section.settings.map(setting => this._row(setting))));
    }

    /** One setting. The whole line is the button. */
    _row(setting) {
        const { id, key, label, values, button, run } = setting;
        const on = window.gameConfig[key];
        const row = document.createElement('button');
        row.type = 'button';
        row.id = id;
        row.className = 'm-row option';
        row.innerHTML = `<span class="m-row-text">${escapeHTML(textOf(label))}</span>` + (
            button ? `<span class="m-btn">${textOf(button)}</span>`
            : values ? `<span class="option-value">${values[valueIndex(setting)][1]}</span>`
            : `<span class="m-toggle${on ? ' active' : ''}">${on ? 'On' : 'Off'}</span>`);
        if (!button && !values) row.setAttribute('aria-pressed', !!on);
        row.onclick = run || (() => (values ? this.stepOption(id) : this.toggleOption(key)));
        return row;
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
        const bindings = window.gameConfig?.keyBindings || {};
        const ACTIONS = [
            { id: 'moveUp',    label: 'Move up' },
            { id: 'moveDown',  label: 'Move down' },
            { id: 'moveLeft',  label: 'Move left' },
            { id: 'moveRight', label: 'Move right' },
            { id: 'shoot',     label: 'Shoot (key)' },
            { id: 'melee',     label: 'Melee' },
            { id: 'dash',      label: 'Dash' },
            { id: 'special',   label: 'Special' },
            { id: 'pause',     label: 'Pause' }
        ];
        const keysOf = id => (bindings[id] || []).map(k => k === ' ' ? 'Space' : k.toUpperCase()).join(' / ') || '—';
        this._renderBindings(list, ACTIONS, keysOf, 'Press key…', (id, done) => window.inputManager.beginRemap(id, done));
    }

    /**
     * Lines of an action and what it is bound to. A click waits for the new key or button.
     * @param {(id: string, done: () => void) => void} listen starts waiting; `done` also runs on cancel
     */
    _renderBindings(list, actions, textFor, waiting, listen) {
        const render = waitingFor => keepFocus(list, () => list.replaceChildren(...actions.map(({ id, label }) => {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = `m-row option${id === waitingFor ? ' is-waiting' : ''}`;
            row.innerHTML = `<span class="m-row-text">${label}</span><span class="option-value">${id === waitingFor ? waiting : escapeHTML(textFor(id))}</span>`;
            row.onclick = () => {
                listen(id, () => render());
                render(id);
            };
            return row;
        })));
        render();
    }

    renderGamepadRemapRows() {
        const list = document.getElementById('gamepad-remap-list');
        if (!list) return;
        const bindings = window.gameConfig?.gamepadBindings || {};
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
        const buttonsOf = id => (bindings[id] || []).map(i => BUTTON_NAMES[i] ?? `Btn ${i}`).join(' / ') || '—';
        this._renderBindings(list, ACTIONS, buttonsOf, 'Press button…', (id, done) => window.inputManager.beginGamepadRemap(id, done));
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
}

const optionsUI = new OptionsUI();
window.openOptions = () => optionsUI.openOptions();
window.closeOptions = () => optionsUI.closeOptions();
window.updateOptionButtons = () => optionsUI.updateOptionButtons();
window.closeRemap = () => optionsUI.closeRemap();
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

export { OptionsUI, optionsUI };
export default optionsUI;
