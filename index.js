const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');

// Handle Squirrel.Windows installer events (install, update, uninstall shortcuts)
if (require('electron-squirrel-startup')) app.quit();

const LOGGING_ENABLED = false;

let logStream = null;

function writeLog(level, source, ...args) {
    if (!LOGGING_ENABLED || !logStream) return;
    const line = `[${new Date().toISOString()}] [${source}:${level}] ${args.join(' ')}\n`;
    logStream.write(line);
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 800, // Steam Deck native height
        title: "5 Freunde: Elemental Arena",
        fullscreen: true, // Important for Steam Deck
        autoHideMenuBar: true, // Hide the menu bar
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        icon: path.join(__dirname, 'icon.png')
    });

    // Two load modes:
    //   1. VITE_DEV=1 → Vite dev server at http://localhost:5173 (hot reload).
    //   2. dist/game.html → packaged or pre-built bundle.
    //
    // Previously a third "fallback" branch loaded raw `game.html` if dist/ was
    // missing. That silently shipped untransformed source — `import.meta.glob`
    // in DLCManager.js then threw at runtime, hanging the loading screen at
    // 88% (the idle-creep cap in game.html). Refuse to launch instead.
    const viteDev = process.env.VITE_DEV === '1';
    const distHtml = path.join(__dirname, 'dist', 'game.html');
    if (viteDev) {
        win.loadURL('http://localhost:5173/game.html');
    } else if (fs.existsSync(distHtml)) {
        // Tools inside the game: `--benchmark` measures the lighting levels
        // (render/benchmark.js), `--forge` shows art under a movable light (render/viewer.js),
        // `--slice` starts a fight in the new look (render/slice.js).
        const tool = ['benchmark', 'forge', 'slice'].find(name => process.argv.includes(`--${name}`));
        win.loadFile(distHtml, tool ? { query: { [tool]: '1' } } : undefined);
    } else {
        throw new Error(
            'dist/game.html missing — run `npm run build` before launching the packaged app.'
        );
    }

    // Hot reload (dev only) — watch dist/game.html for rebuild touch.
    if (process.env.HOT_RELOAD === '1' && !viteDev && fs.existsSync(distHtml)) {
        let debounce;
        fs.watch(path.join(__dirname, 'dist'), { recursive: true }, () => {
            clearTimeout(debounce);
            debounce = setTimeout(() => {
                if (!win.isDestroyed()) win.webContents.reload();
            }, 200);
        });
    }

    // Capture all renderer console output
    win.webContents.on('console-message', (event, level, message, line, sourceId) => {
        const levelName = ['LOG', 'WARN', 'ERROR', 'DEBUG'][level] || 'LOG';
        writeLog(levelName, 'RENDERER', message, `(${path.basename(sourceId || '')}:${line})`);
    });

    // Capture renderer crashes and load failures
    win.webContents.on('render-process-gone', (event, details) => {
        writeLog('ERROR', 'MAIN', `Renderer process gone: reason=${details.reason} exitCode=${details.exitCode}`);
    });
    win.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
        writeLog('ERROR', 'MAIN', `Page failed to load: ${errorDescription} (${errorCode})`);
    });
    win.webContents.on('unresponsive', () => {
        writeLog('WARN', 'MAIN', 'Renderer became unresponsive');
    });

    // Inject file-system paths that Vite strips from process.env at build time
    win.webContents.on('did-finish-load', () => {
        win.webContents.executeJavaScript(
            `window.__APP_MAPS_PATH__ = ${JSON.stringify(process.env.APP_MAPS_PATH)};`
        );
    });
}

function createMapEditorWindow() {
    const win = new BrowserWindow({
        width: 1400,
        height: 900,
        title: '5 Freunde — Map Editor',
        fullscreen: false,
        autoHideMenuBar: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
        },
    });
    const distEditor = path.join(__dirname, 'dist', 'map-editor.html');
    if (fs.existsSync(distEditor)) win.loadFile(distEditor);
    else win.loadFile('map-editor.html');
}

app.whenReady().then(() => {
    // Define the save path in the environment variables so the game can read it
    process.env.APP_SAVE_PATH = app.getPath('userData');

    // Maps directory — user-created custom maps live here
    const mapsDir = path.join(app.getPath('userData'), 'maps');
    process.env.APP_MAPS_PATH = mapsDir;
    fs.mkdirSync(mapsDir, { recursive: true });

    if (LOGGING_ENABLED) {
        // Open a persistent log file (append mode so multiple sessions accumulate)
        const logPath = path.join(app.getPath('userData'), 'game.log');
        try {
            logStream = fs.createWriteStream(logPath, { flags: 'a' });
            logStream.write(`\n${'='.repeat(60)}\n`);
            writeLog('INFO', 'MAIN', `Session started — log: ${logPath}`);
            writeLog('INFO', 'MAIN', `Save dir: ${process.env.APP_SAVE_PATH}`);
            process.env.APP_LOG_PATH = logPath;
        } catch (e) {
            console.error('Failed to open log file:', e);
        }

        // Catch unhandled errors in the main process itself
        process.on('uncaughtException', (err) => {
            writeLog('ERROR', 'MAIN', `Uncaught exception: ${err.stack || err}`);
        });
    }

    const isMapEditor = process.argv.includes('--map-editor');
    if (isMapEditor) createMapEditorWindow();
    else createWindow();

    // Check for updates after window is created (game only)
    if (!isMapEditor) checkForUpdates();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

ipcMain.on('open-url', (event, url) => {
    shell.openExternal(url);
});

function parseVersion(v) {
    return (v || '').replace(/^v/, '').split('.').map(Number);
}

function isNewer(latest, current) {
    const l = parseVersion(latest);
    const c = parseVersion(current);
    for (let i = 0; i < 3; i++) {
        if ((l[i] || 0) > (c[i] || 0)) return true;
        if ((l[i] || 0) < (c[i] || 0)) return false;
    }
    return false;
}

let updateStatus = { available: false, version: null, url: null };

ipcMain.handle('get-update-status', () => updateStatus);

function checkForUpdates() {
    const options = {
        hostname: 'api.github.com',
        path: '/repos/Lucku/5-freunde-game/releases/latest',
        headers: { 'User-Agent': 'Freunde-Elemental-Arena' }
    };
    https.get(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
            try {
                const release = JSON.parse(data);
                const latestTag = release.tag_name;
                const currentVersion = app.getVersion();
                if (latestTag && isNewer(latestTag, currentVersion)) {
                    const downloadUrl = release.html_url;
                    updateStatus = { available: true, version: latestTag, url: downloadUrl };
                    const wins = BrowserWindow.getAllWindows();
                    if (wins.length > 0) {
                        // Wait for renderer to be ready before sending
                        const win = wins[0];
                        const send = () => win.webContents.send('update-available', { version: latestTag, url: downloadUrl });
                        if (win.webContents.isLoading()) {
                            win.webContents.once('did-finish-load', send);
                        } else {
                            send();
                        }
                    }
                }
            } catch (e) {
                // Silently ignore parse errors
            }
        });
    }).on('error', () => {
        // Silently ignore network errors
    });
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});