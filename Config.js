// Config.js - Handles local user settings
//
// Electron detection + fs/path access now lives in Platform.js.
// We read it through `window.Platform` because Config.js runs early in the
// classic-script load order before all ESM imports settle on some pages.
const _platform = (typeof window !== 'undefined' && window.Platform) ? window.Platform : null;
const isElectronConfig = !!(_platform && _platform.isElectron);
const fsConfig       = _platform ? _platform.fs   : null;
const configFilePath = _platform ? _platform.configFilePath : null;
if (isElectronConfig && configFilePath) {
    console.log("Config File Location:", configFilePath);
}

/** @type {import('./types/schemas.js').GameConfig} */
const defaultConfig = {
    // Audio
    musicEnabled: true,
    musicVolume: 0.5,
    sfxEnabled: true,
    sfxVolume: 1.0,
    voiceVolume: 1.0,
    uiVolume:    1.0,

    // Visuals
    damageNumbers: true,
    screenShake: true,
    controllerVibration: true,
    particles: true,
    gpuRenderer: true,   // WebGL 2 renderer (render/); off = Canvas 2D only
    renderScale: 'auto', // 'auto' | 0.75 | 1 | 1.5 | 2 — rendered pixels per CSS pixel
    lighting: 'auto',    // 'auto' | 'off' | 'low' | 'medium' | 'high' | 'ultra' — render/lighting.js, needs gpuRenderer
    postFX: true, // WebGL post-processing pass (bloom / chromatic / vignette / biome grade)

    // Gameplay
    autoAim: false, // Accessibility?
    showFPS: false,

    // Intro
    showIntroScreens: true,

    // Accessibility
    subtitlesEnabled: false,
    reducedMotion:    false, // disables screen shake, hit flashes, weather overlays
    colorblindMode:   'off', // 'off' | 'deuteranopia' | 'protanopia' | 'tritanopia'
    highContrast:     false, // forces high-contrast palette on UI
    fontScale:        1.0,   // 0.8 | 1.0 | 1.25 | 1.5 — HUD + damage-number font scaling
    screenReaderHints: false, // ARIA live announcements on UI state changes
    holdToFireToggle: false, // when true, mouse click toggles auto-fire
    aimAssist:        0,     // 0..1 — strength of aim snap toward nearest enemy
    oneHandedScheme:  'off', // 'off' | 'leftHand' | 'rightHand'
    pauseOnFocusLoss: true,  // pause when window loses focus
    pauseOnGamepadDisconnect: true, // pause when an in-use gamepad disconnects
    keyBindings: {           // Remappable keys (lowercase event.key)
        moveUp:    ['w', 'arrowup'],
        moveDown:  ['s', 'arrowdown'],
        moveLeft:  ['a', 'arrowleft'],
        moveRight: ['d', 'arrowright'],
        shoot:     [' ', 'enter'],
        melee:     ['shift'],
        dash:      ['control'],
        special:   ['q'],
        pause:     ['escape', 'p']
    },
    // Remappable XInput button indices per action ( gamepad parity).
    // 0=A 1=B 2=X 3=Y 4=LB 5=RB 6=LT 7=RT 8=Back 9=Start 10=LS 11=RS
    // 12-15=DPad U/D/L/R. Triggers (6/7) also trip via analog value > 0.15.
    gamepadBindings: {
        shoot:   [7, 5],
        melee:   [6, 2],
        dash:    [1, 4, 0],
        special: [3],
        pause:   [9]
    },

    // Telemetry — opt-in crash reports to the configured server. No PII.
    crashReportsEnabled: true,

    // Anonymous analytics — opt-in. First-launch modal must run
    // any events fire. instanceId generated lazily on first opt-in.
    telemetryEnabled: false,
    telemetryConsentSeen: false,
    telemetryConsentVersion: 0, // consent text answered last (TelemetryManager.CONSENT_VERSION)
    telemetryInstanceId: null,

    // Last APP_VERSION the user has seen the "What's New" modal for.
    lastSeenVersion: null,

    // Minimap
    minimapEnabled: true,

    // HUD layout — per-element { left, top } overrides in CSS pixels.
    // Empty {} means use CSS defaults. Populated by HUDLayout.js edit mode.
    hudLayout: {},

    // Dismissed info dialogues (array of dialogue IDs)
    dismissedDialogues: [],

    // Server URL — shared by cloud saves and online multiplayer
    serverUrl: 'http://localhost:3001',

    // Account credentials — shared by cloud saves and online multiplayer
    account: {
        token: null,
        username: null
    },

    // Cloud save sync toggle (boolean, shown in options); defaults to on when logged in
    cloudSaveEnabled: true,

    // Cloud save sync metadata only (no auth state here)
    cloudSave: {
        lastSyncAt: 0,
        lastSyncHash: null
    }
};

const gameConfig = structuredClone(defaultConfig);
// GameContext owns gameConfig; `window.gameConfig` is a reverse
// alias getter set up by the setter. Later mutations are in-place
// (`Object.assign(gameConfig, …)` / `gameConfig.X = …`), so object identity
// is preserved and `window.gameContext.gameConfig === gameConfig` always.
if (typeof window !== 'undefined' && window.gameContext) {
    window.gameContext.gameConfig = gameConfig;
} else if (typeof window !== 'undefined') {
    window.gameConfig = gameConfig; // pre-GameContext fallback (defensive)
}

function loadConfig() {
    let raw = null;

    if (isElectronConfig && fsConfig && configFilePath) {
        try {
            if (fsConfig.existsSync(configFilePath)) {
                raw = fsConfig.readFileSync(configFilePath, 'utf8');
            }
        } catch (e) {
            console.error("Failed to load config file from disk:", e);
        }
    }

    // Fallback to localStorage if no file or not electron
    if (!raw) {
        raw = localStorage.getItem('5FreundeConfig');
    }

    if (raw) {
        try {
            const data = JSON.parse(raw);
            // Deep-merge nested objects so new keys from defaultConfig always exist.
            // Use Object.assign to mutate the existing gameConfig object in place —
            // reassigning would leave window.gameConfig pointing to the old object.
            Object.assign(gameConfig, defaultConfig, data, {
                account:         { ...defaultConfig.account,         ...(data.account         || {}) },
                cloudSave:       { ...defaultConfig.cloudSave,       ...(data.cloudSave       || {}) },
                keyBindings:     { ...defaultConfig.keyBindings,     ...(data.keyBindings     || {}) },
                gamepadBindings: { ...defaultConfig.gamepadBindings, ...(data.gamepadBindings || {}) }
            });
            console.log("Config loaded:", gameConfig);
        } catch (e) {
            console.error("Failed to parse config:", e);
            Object.assign(gameConfig, structuredClone(defaultConfig));
        }
    } else {
        console.log("No config found, using defaults.");
    }
    applyConfig();
}

function saveConfig() {
    const json = JSON.stringify(gameConfig, null, 2);

    if (isElectronConfig && fsConfig && configFilePath) {
        try {
            // Ensure directory exists (should be handled by main process/game.js, but good safety)
            fsConfig.writeFileSync(configFilePath, json);
        } catch (e) {
            console.error("Failed to save config to disk:", e);
        }
    }

    // Always save to localStorage as backup/web version
    localStorage.setItem('5FreundeConfig', json);
    applyConfig();
}

function applyConfig() {
    // Apply Audio Settings Immediately
    if (typeof audioManager !== 'undefined') {
        audioManager.updateSettings();
    }

    // Apply any other global CSS/State changes here
    const fpsDisplay = document.getElementById('fps-display');
    if (fpsDisplay) {
        fpsDisplay.style.display = gameConfig.showFPS ? 'block' : 'none';
    }

    // Colorblind correction — SVG color-matrix filter on the canvas element.
    // Mode values: 'off' | 'deuteranopia' | 'protanopia' | 'tritanopia'.
    const cb = (gameConfig.colorblindMode || 'off');
    // The old post-processing canvas covers the game canvas, so it needs it as
    // well. The GPU renderer corrects colours in its last pass (render/index.js).
    for (const id of ['gameCanvas', 'postFxCanvas']) {
        const el = document.getElementById(id);
        if (el) el.style.filter = (cb === 'off') ? '' : `url(#cb-${cb})`;
    }

    // High-contrast mode — toggles body class consumed by main.css overrides.
    if (typeof document !== 'undefined' && document.body) {
        document.body.classList.toggle('high-contrast', !!gameConfig.highContrast);
    }

    // Reduced motion — toggles body class consumed by main-menu.css.
    if (typeof document !== 'undefined' && document.body) {
        document.body.classList.toggle('reduced-motion', !!gameConfig.reducedMotion);
    }

    // Font scaling — exposes --ui-font-scale CSS variable for HUD + UI.
    if (typeof document !== 'undefined' && document.documentElement) {
        const scale = Number(gameConfig.fontScale) || 1.0;
        document.documentElement.style.setProperty('--ui-font-scale', String(scale));
    }
}

// One-handed control presets. Selected preset is applied as the active
// keyBindings; the user can still customise on top via the remap UI.
const ONE_HANDED_PRESETS = {
    off: null, // use defaultConfig.keyBindings
    leftHand: {
        moveUp:    ['w', 'arrowup'],
        moveDown:  ['s', 'arrowdown'],
        moveLeft:  ['a', 'arrowleft'],
        moveRight: ['d', 'arrowright'],
        shoot:     [' '],
        melee:     ['shift'],
        dash:      ['control'],
        special:   ['q'],
        pause:     ['escape']
    },
    rightHand: {
        moveUp:    ['arrowup', 'i'],
        moveDown:  ['arrowdown', 'k'],
        moveLeft:  ['arrowleft', 'j'],
        moveRight: ['arrowright', 'l'],
        shoot:     ['enter'],
        melee:     ['/', 'm'],
        dash:      ['.', ','],
        special:   ['p'],
        pause:     ['escape']
    }
};

function applyOneHandedScheme(scheme) {
    const preset = ONE_HANDED_PRESETS[scheme];
    if (!preset) {
        gameConfig.keyBindings = structuredClone(defaultConfig.keyBindings);
    } else {
        gameConfig.keyBindings = structuredClone(preset);
    }
    gameConfig.oneHandedScheme = scheme;
    saveConfig();
}
// `window.applyOneHandedScheme` shim removed; UI/Options.js
// imports it explicitly via the export block below.

// Initial Load
loadConfig();

// Helper to toggle boolean settings
function toggleSetting(key) {
    if (gameConfig.hasOwnProperty(key)) {
        gameConfig[key] = !gameConfig[key];
        saveConfig();
        return gameConfig[key];
    }
    return false;
}
window.toggleSetting = toggleSetting;

// ESM exports — classic-script callers still resolve via window/global lookup.
export { defaultConfig, gameConfig, loadConfig, saveConfig, applyConfig, toggleSetting, applyOneHandedScheme };
if (typeof window !== 'undefined') {
    window.loadConfig  = loadConfig;
    window.saveConfig  = saveConfig;
    window.applyConfig = applyConfig;
}
