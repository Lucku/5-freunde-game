'use strict';

// Scenarios for `npm run visual:check`: everything that can go wrong with the
// canvases between two pictures (resize, pause, photo mode, render scales, a
// lost GPU context). Runs the real game on a frozen clock and compares what the
// window shows before and after.

async function runCheck({ win, js, errors, job, sleep, progress }) {
    const { PAGE_HELPERS, DLC } = require('./shots.js');
    const failed = [];
    let count = 0;
    const check = (name, ok, detail = '') => {
        count++;
        if (!ok) failed.push(name);
        progress(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail && ` (${detail})`}`);
    };

    // The window, small enough that single pixels do not matter.
    const W = 160, H = 100;
    async function picture() {
        await js(`__vis.painted().then(() => 1)`);
        await sleep(60);
        await js(`__vis.painted().then(() => 1)`);
        return (await win.webContents.capturePage()).resize({ width: W, height: H, quality: 'good' }).toBitmap();
    }
    const brightness = p => p.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0) / (W * H * 3);
    const difference = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / (W * H * 3);
    const same = (name, a, b, limit = 2) => {
        const d = difference(a, b);
        check(name, d < limit && brightness(b) > 5, `difference ${d.toFixed(2)}, brightness ${brightness(b).toFixed(0)}`);
    };
    const step = n => js(`__vis.step(${n}); 1`);
    // The renderer waits for the driver on timers, which run on our clock here.
    async function until(code) {
        for (let i = 0; i < 100; i++) { if (await js(code)) return true; await step(1); await sleep(20); }
        return false;
    }
    const showing = () => js(`['glCanvas', 'postFxCanvas'].filter(id => { const e = document.getElementById(id); return e && e.style.display !== 'none'; }).join('+')`);
    const setting = (key, value) => js(`gameConfig.${key} = ${JSON.stringify(value)}; 1`);
    async function resize(w, h) {
        win.setContentSize(w, h);
        for (let i = 0; i < 50 && !(await js(`innerWidth === ${w} && innerHeight === ${h}`)); i++) await sleep(20);
        await js(`__vis.painted().then(() => 1)`); // resize event
    }

    await js(PAGE_HELPERS);
    await js(`__vis.freeze(); __vis.painted().then(() => { __vis.step(20); return 1; })`);
    await js(`document.head.insertAdjacentHTML('beforeend', '<style>body > :not(canvas) { visibility: hidden !important }</style>');
        saveData.chance = { ...saveData.fire, ...saveData.chance, unlocked: 1 };
        document.getElementById('menu-overlay').style.display = 'none'; 1`);
    const start = hero => js(`__vis.seed(1234); selectedHeroType = window.selectedHeroType = '${hero}'; runState.isTestingMode = true;
        startGame('TESTING').then(() => { gamePaused = false; window.setUIState('GAME'); __vis.step(2); V.stage('plant'); V.pickups();
            V.enemy('BRUTE', 1400, 1400); createExplosion(1600, 1500, '#ff6600'); __vis.step(5); return 1; })`);
    const freezeWorld = on => js(`runState._hitStopFrames = 0; if (gamePaused !== ${on}) togglePause(); __vis.step(1); 1`);

    // ── The game on the GPU ──────────────────────────────────────────────
    await start('fire');
    check('GPU renderer shows the frame', await showing() === 'glCanvas', await showing());
    check('sprites are drawn by the GPU', await js(`gameRenderer.stats.sprites`) > 3, `${await js(`gameRenderer.stats.sprites`)} sprites`);
    await freezeWorld(true);
    const paused = await picture();

    // ── Render scales ────────────────────────────────────────────────────
    for (const scale of [0.75, 1.5, 2, 1]) {
        await setting('renderScale', scale);
        await step(1);
        check(`render scale ${scale}: canvas has the right pixels`, await js(`(() => { const p = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
            return p.get.call(canvas) === Math.round(innerWidth * ${scale}) && canvas.height === 800; })()`));
        same(`render scale ${scale}: same picture while paused`, paused, await picture(), 3);
    }

    // ── Lighting ─────────────────────────────────────────────────────────
    const redraw = () => js(`window.dispatchEvent(new Event('resize')); __vis.step(1); 1`);
    // Colour (R, G, B) of the window at a CSS position.
    async function pixelAt(...points) {
        await js(`__vis.painted().then(() => 1)`); await sleep(60); await js(`__vis.painted().then(() => 1)`);
        const image = await win.webContents.capturePage(), { width } = image.getSize(), b = image.toBitmap();
        return points.map(([x, y]) => { const i = (y * width + x) * 4; return [b[i + 2], b[i + 1], b[i]]; });
    }
    const total = c => c[0] + c[1] + c[2];
    check('lighting: there are lights', await js(`gameRenderer.stats.lights`) > 5, `${await js(`gameRenderer.stats.lights`)} lights`);
    for (const level of ['low', 'medium', 'ultra']) {
        await setting('lighting', level); await redraw();
        same(`lighting ${level}: about the same picture as high`, paused, await picture(), 8);
    }
    await setting('lighting', 'high'); await redraw();
    same('lighting high again: same picture', paused, await picture());

    // The baked shapes, read back from the GPU: something in the middle, nothing cut off at the edge.
    // Enemies of a type without sculpted parts still use them.
    await js(`[0, 3, 4, 5, 6].forEach((sides, i) => { V.enemy('PLAIN', 1300 + i * 80, 1300).sides = sides; }); 1`);
    await redraw();
    const baked = await js(`(() => {
        const { gl } = gameRenderer.device, { forms } = gameRenderer.lighting, frame = gl.createFramebuffer(), before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, forms.texture.handle, 0);
        const bad = [];
        for (const [art, { x, y }] of forms.cells) {
            const p = new Uint8Array(96 * 96 * 4), alpha = (i, j) => p[(j * 96 + i) * 4 + 3];
            gl.readPixels(x - 48, y - 48, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, p);
            let solid = 0, cut = 0;
            for (let i = 0; i < 96; i++) {
                for (let j = 0; j < 96; j++) if (alpha(i, j) > 200) solid++;
                cut = Math.max(cut, alpha(i, 0), alpha(i, 95), alpha(0, i), alpha(95, i));
            }
            if (solid < 1000 || cut > 127) bad.push([String(art.paint).slice(0, 60), solid, cut]);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, before); gl.deleteFramebuffer(frame);
        return { count: forms.cells.size, bad };
    })()`);
    check('form sheet: every baked shape is there and complete', baked.count >= 15 && !baked.bad.length, `${baked.count} shapes ${JSON.stringify(baked.bad)}`);
    await js(`for (let i = 0; i < 5; i++) enemies.splice(enemies.length - 1, 1); 1`);
    await redraw();
    same('form sheet: enemies come and go without a trace', paused, await picture());

    // A grey box where a hero draws its UI, and one below it in the world.
    await js(`window.__ui = HERO_LOGIC.fire; HERO_LOGIC.fire = { ...__ui, drawUI: c => { c.fillStyle = '#808080'; c.fillRect(600, 200, 40, 40); } }; 1`);
    await redraw();
    const [hud] = await pixelAt([620, 220]);
    check('lighting: the HUD keeps its exact colours', hud.every(v => Math.abs(v - 128) <= 1), hud.join());
    await js(`HERO_LOGIC.fire = __ui; 1`);

    // Vision mutators are gameplay: what is left of the light at a distance must not change.
    const spots = [[640, 330], [760, 400], [840, 400], [940, 400], [1100, 420]];
    async function sight() {
        await js(`window.__chaos = isChaosActive; 1`);
        await redraw(); const open = await pixelAt(...spots);
        await js(`window.isChaosActive = id => id === 'DARKNESS'; 1`);
        await redraw(); const dark = await pixelAt(...spots);
        await js(`window.isChaosActive = __chaos; 1`);
        return spots.map((_, i) => total(dark[i]) / Math.max(1, total(open[i])));
    }
    const sightLit = await sight();
    await setting('lighting', 'off');
    const sightFlat = await sight();
    const off = Math.max(...sightLit.map((v, i) => Math.abs(v - sightFlat[i])));
    check('darkness hides as much as without lighting', off < 0.06 && sightLit[0] > 0.8 && sightLit[4] < 0.2, `${sightLit.map(v => v.toFixed(2)).join(' ')} / ${sightFlat.map(v => v.toFixed(2)).join(' ')}`);

    // ── Old renderer and back ────────────────────────────────────────────
    await redraw();
    const flat = await picture();
    await setting('gpuRenderer', false); await redraw();
    check('option off: the old overlay shows the frame', await showing() === 'postFxCanvas', await showing());
    same('option off: same picture as without lighting', flat, await picture());
    await js(`gameConfig.colorblindMode = 'deuteranopia'; applyConfig(); 1`); await redraw();
    const filtered = await picture();
    await setting('gpuRenderer', true); await redraw();
    check('colour-blind correction changes the picture', difference(flat, filtered) > 1);
    same('colour-blind correction: same as the browser filter', filtered, await picture(), 1.5);
    await js(`gameConfig.colorblindMode = 'off'; applyConfig(); 1`);
    await setting('lighting', 'high'); await redraw();
    same('option on again: same picture', paused, await picture());

    // ── Lost GPU context, paused and running ─────────────────────────────
    await js(`window.__lose = gameRenderer.device.gl.getExtension('WEBGL_lose_context'); 1`);
    for (const mode of ['paused', 'running']) {
        await freezeWorld(mode === 'paused');
        await js(`__lose.loseContext(); 1`);
        check(`context lost (${mode}): falls back`, await until(`!gameRenderer.active`));
        await step(2);
        check(`context lost (${mode}): the old overlay shows the frame`, await showing() === 'postFxCanvas', await showing());
        const lost = await picture();
        if (mode === 'paused') same('context lost (paused): same picture as without lighting', flat, lost);
        else check('context lost (running): there is a picture', brightness(lost) > 5);
        await js(`__lose.restoreContext(); 1`);
        check(`context back (${mode}): GPU renderer returns`, await until(`gameRenderer.active`));
        await step(2);
        check(`context back (${mode}): it shows the frame`, await showing() === 'glCanvas', await showing());
        if (mode === 'paused') same('context back (paused): same picture', paused, await picture());
    }

    // ── Window size ──────────────────────────────────────────────────────
    const covers = () => js(`(() => { const r = canvas.getBoundingClientRect(), g = document.getElementById('glCanvas').getBoundingClientRect();
        // Every window shows 800 units of height (GAMEPLAY.VIEW_HEIGHT).
        return [r.width, r.height, g.width, g.height, canvas.width, canvas.height].join()
            === [innerWidth, innerHeight, innerWidth, innerHeight, Math.round(innerWidth * 800 / innerHeight), 800].join(); })()`);
    for (const mode of ['running', 'paused']) {
        await freezeWorld(mode === 'paused');
        await resize(1920, 1080);
        await step(2);
        check(`resize (${mode}): canvases cover the window`, await covers());
        check(`resize (${mode}): there is a picture`, brightness(await picture()) > 5, brightness(await picture()).toFixed(0));
        await resize(job.width, job.height);
        await step(2);
    }

    // ── Mouse aim ────────────────────────────────────────────────────────
    const aim = await js(`(() => {
        if (gamePaused) togglePause();
        const v = 0.7;
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: player.x - arena.camera.x + Math.cos(v) * 200, clientY: player.y - arena.camera.y + Math.sin(v) * 200 }));
        return Math.atan2(mouse.y - (player.y - arena.camera.y), mouse.x - (player.x - arena.camera.x));
    })()`);
    check('mouse position is in view units', Math.abs(aim - 0.7) < 0.01, aim.toFixed(3)); // events carry whole pixels

    // ── Photo mode ───────────────────────────────────────────────────────
    await freezeWorld(false);
    const before = await js(`togglePhotoMode(); keys['d'] = true; [runState.frame, arena.camera.x].join()`);
    await step(20);
    const after = await js(`keys['d'] = false; [runState.frame, arena.camera.x].join()`);
    const [f0, x0] = before.split(',').map(Number), [f1, x1] = after.split(',').map(Number);
    check('photo mode: world stands, camera moves', f0 === f1 && x1 - x0 === 160, `${before} → ${after}`);
    check('photo mode: there is a picture', brightness(await picture()) > 5);
    await resize(1600, 900); await step(2);
    check('photo mode: survives a resize', brightness(await picture()) > 5 && await covers());
    await resize(job.width, job.height);
    await js(`togglePhotoMode(); 1`);

    // ── The new look: ground, characters made of parts, particles ────────
    await start('fire');
    await js(`V.stage('fire'); ['BASIC', 'SHOOTER', 'BRUTE', 'BOMBER'].forEach((t, i) => V.enemy(t, 1320 + i * 120, 1350));
        V.boss('TANK'); __vis.step(20); createExplosion(1600, 1600, '#ff6600'); __vis.step(4); 1`);
    await js(`runState._hitStopFrames = 0; if (!gamePaused) togglePause(); __vis.step(1); 1`);
    const volcano = await picture();
    check('new look: there is a picture', brightness(volcano) > 5, brightness(volcano).toFixed(0));
    check('new look: the explosion throws particles', await js(`gameRenderer.stats.particles`) > 10, `${await js(`gameRenderer.stats.particles`)} particles`);
    await setting('lighting', 'off'); await redraw();
    const old = await picture();
    check('new look: without lighting the old art is back', difference(volcano, old) > 5 && brightness(old) > 5, difference(volcano, old).toFixed(1));
    await setting('lighting', 'low'); await redraw();
    same('new look: lighting low shows about the same as high', volcano, await picture(), 10);
    await setting('lighting', 'high'); await redraw();
    same('new look: high again is the same picture', volcano, await picture());
    await js(`window.__lose = gameRenderer.device.gl.getExtension('WEBGL_lose_context'); __lose.loseContext(); 1`);
    await until(`!gameRenderer.active`); await step(2);
    same('new look: context lost shows the old art', old, await picture());
    await js(`__lose.restoreContext(); 1`);
    await until(`gameRenderer.active`); await step(2);
    // Particles lived on the lost GPU: gone, everything else is back.
    same('new look: context back', volcano, await picture(), 4);
    await resize(1920, 1080); await step(2); await resize(job.width, job.height); await step(2);
    same('new look: resized twice', volcano, await picture(), 4);

    // ── HUD ──────────────────────────────────────────────────────────────
    const hudShows = () => js(`(() => {
        const text = id => document.getElementById(id).textContent, width = id => parseFloat(document.getElementById(id).style.width);
        return [text('waveVal'), text('scoreVal'), text('goldVal'), text('health-text'), width('health-fill'), width('boss-hp-fill'), text('combo-display'),
            document.getElementById('special-container').classList.contains('is-ready')].join('|');
    })()`);
    await js(`if (gamePaused) togglePause(); runState.wave = 7; runState.score = 4321; player.gold = 55; player.maxHp = 80; player.hp = 20; player.isInvincible = true;
        player.combo = 9; player.comboTimer = 100; player.specialCooldown = 100; enemies[0].hp = enemies[0].maxHp / 4; runState.bossActive = true; __vis.step(1); 1`);
    const shown = await hudShows();
    check('HUD shows the run', shown === '7|4321|55|20 / 80|25|25|9 combo|false', shown);
    // Every element inside the window, none over another.
    const boxes = scale => js(`(() => {
        gameConfig.fontScale = ${scale}; applyConfig();
        const messages = document.getElementById('notification-area');
        messages.style.setProperty('display', 'flex', 'important'); // the harness hides it
        for (let i = 0; i < 9; i++) showNotification('Message ' + i); TestingGrounds.setWeather('HEATWAVE');
        document.getElementById('objective-display').style.display = 'block';
        const box = id => { const r = document.getElementById(id).getBoundingClientRect(); return { id, l: r.left, t: r.top, r: r.right, b: r.bottom }; };
        const all = ['hud-top-left', 'boss-hp-container', 'objective-display', 'weather-display', 'weather-bar-wrap', 'notification-area', 'minimap', 'bottom-ui', 'combo-display'].map(box);
        const bad = all.filter(a => a.r - a.l < 1 || a.l < 0 || a.t < 0 || a.r > innerWidth || a.b > innerHeight).map(a => a.id);
        for (const a of all) for (const b of all) if (a.id < b.id && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) bad.push(a.id + ' over ' + b.id);
        return bad.join();
    })()`);
    for (const scale of [1, 1.5]) {
        const bad = await boxes(scale);
        check(`HUD at text size ${scale}: everything inside the window and nothing covered`, bad === '', bad);
    }
    await js(`gameConfig.fontScale = 1; applyConfig(); 1`);

    // ── Scenes that paint in their step ──────────────────────────────────
    await js(`V.stage('fire'); V.boss('TANK'); runState.bossIntroName = 'TANK'; runState.bossIntroTimer = 180; __vis.step(80); 1`);
    const intro = await picture();
    await js(`togglePause(); 1`);
    await resize(1600, 900); await step(2);
    same('boss intro: paused and resized keeps the picture', intro, await picture(), 6);
    await resize(job.width, job.height);
    await js(`togglePause(); gameRunning = false; initMenu(); document.getElementById('menu-overlay').style.display = 'none'; __vis.step(30); 1`);

    await start('fire');
    // ── Enemy shots on every floor ───────────────────────────────────────
    // One that flies towards you must be seen in time.
    await setting('lighting', 'high');
    const light = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    for (const biome of ['fire', 'ice', 'water', 'plant', 'metal', 'black', ...DLC]) {
        // Flying to the right, in places without a zone where possible; what is around them is measured first.
        await js(`V.enemyShots('${biome}'); 1`);
        await step(20);
        const at = await js(`Array.from({ length: runState.projectileCount }, (_, i) => [Math.round(runState.projectileX[i] - arena.camera.x), Math.round(runState.projectileY[i] - arena.camera.y)])`);
        // Its middle is bright, its rim dark: one of the two is always far from the ground.
        // 32 points of the ground: with fewer, one that hits a thin crack would count for far more than the crack covers.
        const around = (x, y, r, n) => Array.from({ length: n }, (_, i) => [Math.round(x + Math.cos(i * 2 * Math.PI / n) * r), Math.round(y + Math.sin(i * 2 * Math.PI / n) * r)]);
        const RIM = [12, 14, 16, 18], GROUND = 32, mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;
        const seen = (await pixelAt(...at.flatMap(([x, y]) => [[x, y], ...around(x, y, 34, GROUND), ...RIM.flatMap(r => around(x, y, r, 8))]))).map(light), each = 1 + GROUND + 8 * RIM.length;
        const ratios = at.map((_, i) => {
            const [middle, ...rest] = seen.slice(i * each, (i + 1) * each), ground = mean(rest.slice(0, GROUND));
            const rims = RIM.map((_r, k) => mean(rest.slice(GROUND + k * 8, GROUND + k * 8 + 8)));
            return Math.max(contrast(middle, ground), contrast(Math.min(...rims), ground));
        });
        check(`enemy shots stand out: ${biome}`, at.length === 6 && Math.min(...ratios) >= 3, ratios.map(r => r.toFixed(1)).join(' '));
        await js(`projectiles.length = 0; 1`);
    }

    await js(`gameRunning = false; initMenu(); document.getElementById('menu-overlay').style.display = 'none'; __vis.step(30); 1`);

    await start('chance');
    await js(`V.stage('plant'); __vis.step(5); 1`);
    const game = await picture();
    await js(`player.triggerBigGamble = true; __vis.step(3); 1`);
    check('Big Gamble starts', await js(`window.isBigGambleActive === true`));
    // The machine covers the middle; the edges show the frozen fight, dimmed by 70 %.
    const edge = p => p.subarray(0, W * 4 * 12).filter((_, i) => i % 4 !== 3);
    const gamble = await picture();
    const d = edge(game).reduce((s, v, i) => s + Math.abs(v * 0.3 - edge(gamble)[i]), 0) / edge(game).length;
    check('Big Gamble: the frozen fight stays behind it', d < 2 && brightness(gamble) > 5, `difference ${d.toFixed(2)}`);

    for (const m of new Set(errors)) { failed.push(m); progress(`  FAIL  page error: ${m}`); }
    return { count, failed };
}

module.exports = { runCheck };
