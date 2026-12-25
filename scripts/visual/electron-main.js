'use strict';

// Electron main for `npm run visual*`. Started by scripts/visual/run.js, which
// passes a job in VISUAL_JOB:
//   { kind: 'capture', dist, out, workDir, width, height, shard, shards, only }
//   { kind: 'perf',    dist, out, workDir, width, height, seconds, warmup, scenes }
//   { kind: 'check',   dist, workDir, width, height }
//   { kind: 'diff',    before, after, out, tolerance }
// Windows are hidden and rendered offscreen; every job has its own save dir, so
// the player's real save is never read or written.

const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const job = JSON.parse(process.env.VISUAL_JOB || 'null');
if (!job) {
    console.error('Start this through `npm run visual`.');
    process.exit(1);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const progress = msg => process.stdout.write(`${msg}\n`);

if (job.workDir) app.setPath('userData', path.join(job.workDir, 'electron'));
ipcMain.handle('get-update-status', () => ({ available: false, version: null, url: null }));

async function openGame() {
    const saveDir = path.join(job.workDir, 'save');
    fs.mkdirSync(path.join(saveDir, 'maps'), { recursive: true });
    fs.writeFileSync(path.join(saveDir, 'config.json'), JSON.stringify({
        showIntroScreens: false, telemetryConsentSeen: true, crashReportsEnabled: false,
        cloudSaveEnabled: false, lastSeenVersion: job.appVersion, pauseOnFocusLoss: false,
        musicEnabled: false, sfxEnabled: false, ...job.config,
    }));

    const win = new BrowserWindow({
        width: job.width, height: job.height, useContentSize: true, show: false,
        webPreferences: {
            nodeIntegration: true, contextIsolation: false, offscreen: true, backgroundThrottling: false,
            preload: path.join(__dirname, 'preload.js'),
            additionalArguments: [`--ot-save-path=${saveDir}`],
        },
    });
    win.webContents.setAudioMuted(true);
    win.webContents.setFrameRate(job.refreshHz || 60);

    const errors = [];
    win.webContents.on('console-message', e => { if (e.level === 'error' || e.message.startsWith('[render]')) errors.push(e.message.slice(0, 4000)); });
    const js = code => win.webContents.executeJavaScript(code);

    await win.loadFile(path.join(job.dist, 'game.html'));
    for (let i = 0; i < 300 && !(await js(`!document.getElementById('loading-screen')`)); i++) await sleep(100);

    // Close first-launch prompts until the menu stays put.
    let calm = 0;
    for (let i = 0; i < 100 && calm < 4; i++) {
        const state = await js(`(() => {
            infoDialogueManager._queue.length = 0; // the next one would open 80 ms after the last
            if (uiState === 'TUTORIAL_PROMPT') skipTutorialPrompt();
            else if (uiState === 'INFO_DIALOGUE') infoDialogueManager.close();
            return uiState;
        })()`);
        calm = state === 'MENU' ? calm + 1 : 0;
        await sleep(80);
    }
    if (calm < 4) throw new Error('a first-launch prompt would not close');
    // One after the other: heroes, enemies and bosses register in load order.
    await js(`(async () => { for (const id of Object.keys(dlcManager.availableDLCs || {}).sort()) await dlcManager.ensureDLCLoaded(id).catch(() => {}); return 1; })()`);
    await js(`document.fonts.ready.then(() => 1)`);
    // Without this a broken renderer would quietly be measured as the old one.
    if (job.config.gpuRenderer && await js(`!!window.gameRenderer && !gameRenderer.active`)) throw new Error(`the GPU renderer did not start: ${errors.join(' | ')}`);
    return { win, js, errors };
}

// ── Capture ──────────────────────────────────────────────────────────────────

// Bosses without a registry entry: six base types plus the Waker of Winds set.
const INVENTORY = `(() => {
    const ids = o => Object.keys(o || {});
    return {
        heroes: [...new Set([...ids(BASE_HERO_STATS), 'makuta', 'green_goblin'])],
        biomes: ids(window.BIOME_LOGIC).sort(),
        enemies: [...window.ENEMY_TYPES],
        elites: window.ELITE_TYPES.map(e => e.id),
        bosses: ['TANK', 'SPEEDSTER', 'SUMMONER', 'NOVA', 'RHINO', 'HYDRA', 'MAKUTA', 'GREEN_GOBLIN',
            'ZEUS', 'CLOUD_GOLEM', 'STORM_CROW', 'TORNADO_MACHINA', 'AIR_CLONE', 'TEMPEST', 'SHADOW_CLONE', 'GENERATOR_GUARDIAN',
            ...ids(window._DLC_BOSS_REGISTRY)].filter((v, i, a) => a.indexOf(v) === i),
        weathers: window.WEATHER_TYPES.map(w => w.id),
    };
})()`;

// On a busy computer capturePage() can still return the previous screen. The
// page is frozen here, so the right picture is the one that stays the same.
async function steadyPicture(win, js) {
    let last = await win.webContents.capturePage();
    for (let i = 0; i < 10; i++) {
        await sleep(40);
        await js(`__vis.painted().then(() => 1)`);
        const next = await win.webContents.capturePage();
        if (next.toBitmap().equals(last.toBitmap())) return next;
        last = next;
    }
    throw new Error('the picture never settled');
}

async function capture() {
    const { buildShots, PAGE_HELPERS } = require('./shots.js');
    const { win, js, errors } = await openGame();
    await js(PAGE_HELPERS);
    const inventory = await js(INVENTORY);
    // DLC heroes get their save entry on first purchase; without one a run can't start.
    await js(`for (const h of ${JSON.stringify(inventory.heroes)}) saveData[h] = { ...saveData.fire, ...saveData[h], unlocked: 1 }; 1`);

    let shots = buildShots(inventory);
    if (job.only) shots = shots.filter(s => new RegExp(job.only).test(s.id));
    // Interleave so both workers get the same mix; `last` shots leave the page
    // in a state the others can't start from.
    shots = shots.filter((_, i) => i % job.shards === job.shard);
    shots.sort((a, b) => (a.last ? 1 : 0) - (b.last ? 1 : 0));

    // Toasts depend on which shots this worker ran before.
    await js(`document.head.insertAdjacentHTML('beforeend', '<style>#ach-notif,#notification-area{display:none!important}</style>'); 1`);
    // The game loop judges the display by its last refreshes: give it a history
    // of exact ones before the first shot counts frames. Callbacks requested
    // before the freeze only join our queue once a real frame has passed.
    await js(`__vis.freeze(); __vis.painted().then(() => { __vis.step(20); return 1; })`);
    const failed = [];
    let inRun = false;
    for (const [i, shot] of shots.entries()) {
        const seenErrors = errors.length;
        try {
            await js(`__vis.resetClock(); __vis.seed(1234); 1`);
            if (shot.arena) {
                await js(`selectedHeroType = window.selectedHeroType = ${JSON.stringify(shot.hero || 'fire')};
                    document.getElementById('menu-overlay').style.display = 'none';
                    runState.isTestingMode = true; startGame('TESTING').then(() => 1)`);
                await js(`gamePaused = false; isLevelingUp = false; isShopping = false; isStoryOpen = false;
                    window.setUIState('GAME'); __vis.step(2); runState.frame = 2; __vis.seed(1234); 1`);
                inRun = true;
            } else if (inRun) {
                await js(`gameRunning = false; initMenu(); __vis.step(30); __vis.seed(1234); 1`);
                inRun = false;
            }
            await js(`(async () => { ${shot.run} })().then(() => 1)`);
            // The menus lie on it. Its drifting dots started on real time, before freeze().
            await js(`(e => { if (e) e.style.opacity = ${shot.id.startsWith('ui/') && !shot.arena ? 1 : 0}; })(document.getElementById('menu-bg-canvas')); 1`);
            const frame0 = await js(`runState.frame`);
            await js(`__vis.step(${shot.steps});
                1`);
            // Ending one transition can start the next: go on until two passes find none.
            for (let k = 0, calm = 0; k < 20 && calm < 2; k++) {
                calm = await js(`(async () => { const n = __vis.settleCss(); await __vis.painted(); return n; })()`) ? 0 : calm + 1;
            }
            if (shot.moves && await js(`runState.frame`) === frame0 && !(await js(`runState.bossIntroTimer + runState.bossDeathTimer`))) throw new Error('the game did not advance: stale picture');
            const image = await steadyPicture(win, js);
            const file = path.join(job.out, `${shot.id}.png`);
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, image.toPNG());
            if (shot.after) await js(`(async () => { ${shot.after} })().then(() => { __vis.step(5); return 1; })`);
        } catch (e) {
            failed.push(`${shot.id}: ${e.message}`);
        }
        for (const m of new Set(errors.slice(seenErrors))) failed.push(`${shot.id}: page error: ${m}`);
        if ((i + 1) % 25 === 0) progress(`[worker ${job.shard + 1}] ${i + 1}/${shots.length}`);
    }
    fs.writeFileSync(path.join(job.out, `result-${job.shard}.json`), JSON.stringify({ count: shots.length, failed, inventory }, null, 2));
}

// ── Benchmark ────────────────────────────────────────────────────────────────

async function perf() {
    const { runPerf } = require('./perf.js');
    const ctx = await openGame();
    const result = await runPerf({ ...ctx, app, job, sleep, progress });
    fs.writeFileSync(job.out, JSON.stringify(result, null, 2));
}

app.whenReady().then(async () => {
    let code = 0;
    try {
        if (job.kind === 'capture') await capture();
        else if (job.kind === 'perf') await perf();
        else if (job.kind === 'check') {
            const { count, failed } = await require('./check.js').runCheck({ ...await openGame(), job, sleep, progress });
            progress(`${count - failed.length} of ${count} checks passed`);
            code = failed.length ? 1 : 0;
        }
        else if (job.kind === 'diff') await require('./diff.js').diff(job, progress);
        else throw new Error(`unknown job ${job.kind}`);
    } catch (e) {
        console.error(e.stack || e);
        code = 1;
    }
    app.exit(code);
});
