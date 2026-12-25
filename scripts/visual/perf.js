'use strict';

// Benchmark scenes for `npm run visual:perf`, in the real game with a real clock.
//
//   js        main-thread time of all rAF callbacks per frame (update + draw)
//   interval  time between frames; above 1000/hz means frames were missed
//   gpuCpu    CPU time the GPU process spent per frame. Canvas 2D is rasterised
//             there and exposes no GPU timer, so this is its closest measure.
//   gpu       GPU time of the WebGL renderer's own passes per frame
//
// Times compare builds on one machine; they are not what a player's PC shows.

const BUSY_LOAD_PER_CORE = 0.5;

// No level-ups: their screen would pause the scene.
const START = `V.stage(BIOME); runState.currentWeather = null; player.xp = 0; player.maxXp = 1e9;`;
const SCENES = [
    { id: 'empty', setup: START.replace('BIOME', "'metal'") },
    { id: 'swarm150', setup: START.replace('BIOME', "'fire'") + `
        for (let i = 0; i < 150; i++) {
            const a = i * 2.399, r = 150 + i * 3.4;
            const e = V.enemy(window.ENEMY_TYPES.slice(0, 11)[i % 11], 1500 + Math.cos(a) * r, 1500 + Math.sin(a) * r * 0.7);
            e.hp = e.maxHp = 1e9; e.speed = 1;
        }` },
    { id: 'boss-bullets', setup: START.replace('BIOME', "'plant'") + `
        const b = V.boss('ENTROPY_LORD'); b.maxHp = 1e9; b.hp = 2.5e8;`,
        tick: `if (enemies[0]) enemies[0].hp = 2.5e8; player.rangeCooldown = 0; player.aimAngle += 0.3; player.shoot();` },
    { id: 'particles', setup: START.replace('BIOME', "'black'"),
        tick: `createExplosion(1300 + Math.random() * 400, 1350 + Math.random() * 300, '#ff6600');` },
    { id: 'weather', setup: START.replace('BIOME', "'water'") + `TestingGrounds.setWeather('THUNDERSTORM'); weatherDuration -= 130;`,
        tick: `weatherDuration = Math.max(weatherDuration, 600);` },
    // The dearest floor with snow settling on it.
    { id: 'weather-snow', setup: START.replace('BIOME', "'plant'") + `TestingGrounds.setWeather('BLIZZARD'); weatherDuration -= 130;`,
        tick: `weatherDuration = Math.max(weatherDuration, 600);` },
];
// One floor each, only on request: --only floor
const WORLDS = ['fire', 'ice', 'water', 'plant', 'metal', 'black', ...require('./shots.js').DLC];
const FLOORS = WORLDS.map(b => ({ id: `floor-${b}`, setup: START.replace('BIOME', `'${b}'`) }));
// Into another world every 16 frames, each for the first time: its longest frame is the hitch of a new wave. For --seconds 5.
FLOORS.push({ id: 'first-visits', setup: `globalThis.visits = 0; ${START.replace('BIOME', "'fire'")}`,
    tick: `const worlds = ${JSON.stringify(WORLDS)}; if (++visits % 16 === 0 && worlds[visits / 16]) V.stage(worlds[visits / 16]);` });
// Every kind of enemy at once, one in ten an elite, half with something on them; and the same without either. On request: --only mixed
for (const more of [true, false]) FLOORS.push({ id: more ? 'mixed150' : 'mixed150-bare', setup: START.replace('BIOME', "'metal'") + `
    const types = window.ENEMY_TYPES, ill = [{ burnTimer: 1e9 }, { poisonStacks: 60 }, { _stunTimer: 1e9 }, { _slowTimer: 1e9, _slowFactor: 0.9 }, { _lightRevealed: 1e9 }];
    for (let i = 0; i < 150; i++) {
        const a = i * 2.399, r = 150 + i * 3.4, e = V.enemy(types[i % types.length], 1500 + Math.cos(a) * r, 1500 + Math.sin(a) * r * 0.7);
        e.hp = e.maxHp = 1e9; e.speed = 1;
        e.isElite = ${more} && i % 10 === 0; e.eliteType = e.isElite ? ELITE_TYPES[i / 10 % 4] : null;
        if (${more} && i % 2 === 0) Object.assign(e, { _fxOn: true }, ill[i / 2 % 5]);
    }` });
// A new boss every 16 frames: its longest frame is the hitch when one enters. For --seconds 7.
FLOORS.push({ id: 'first-bosses', setup: `globalThis.visits = 0; ${START.replace('BIOME', "'metal'")}`,
    tick: `const all = __perf.bosses ||= ['TANK', 'SPEEDSTER', 'SUMMONER', 'NOVA', 'RHINO', 'HYDRA', 'MAKUTA', 'GREEN_GOBLIN', 'ZEUS', 'CLOUD_GOLEM', 'TEMPEST', ...Object.keys(_DLC_BOSS_REGISTRY)]; if (++visits % 16 === 0 && all[visits / 16 - 1]) { enemies.length && enemies.splice(0, enemies.length); V.boss(all[visits / 16 - 1]); }` });

// Page side: time every rAF callback; one sample per frame.
const PROBE = `(() => {
    const raf = window.requestAnimationFrame;
    let cur = null, busy = 0;
    window.__perf = { on: false, js: [], interval: [], gpu: [], tick: null };
    window.requestAnimationFrame = cb => raf(t => {
        if (cur !== t) {
            if (cur !== null && __perf.on) { __perf.js.push(busy); __perf.interval.push(t - cur); __perf.gpu.push(window.gameRenderer?.stats?.gpuMs ?? 0); }
            cur = t; busy = 0;
        }
        const t0 = performance.now();
        try { cb(t); } finally { busy += performance.now() - t0; }
    });
    (function drive() { if (__perf.tick) __perf.tick(); requestAnimationFrame(drive); })();
    return 1;
})()`;

const round = v => Math.round(v * 100) / 100;
function summarize(values) {
    const s = [...values].sort((a, b) => a - b);
    const at = q => round(s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0);
    return { p50: at(0.5), p95: at(0.95), max: at(1) };
}

async function runPerf({ js, app, job, sleep, progress, errors }) {
    const { PAGE_HELPERS } = require('./shots.js');
    await js(PAGE_HELPERS);
    await js(PROBE);
    await js(`__vis.seed(1234); selectedHeroType = window.selectedHeroType = 'fire';
        document.getElementById('menu-overlay').style.display = 'none';
        runState.isTestingMode = true; startGame('TESTING').then(() => 1)`);
    const gpuCpuSeconds = () => (app.getAppMetrics().find(m => m.type === 'GPU')?.cpu.cumulativeCPUUsage) ?? 0;

    const scenes = {};
    for (const scene of job.only ? [...SCENES, ...FLOORS].filter(s => new RegExp(job.only).test(s.id)) : SCENES) {
        await js(`__perf.tick = null; __vis.seed(1234); (() => { ${scene.setup} })(); __perf.tick = () => { ${scene.tick || ''} }; 1`);
        await sleep(1500);
        const cpu0 = gpuCpuSeconds();
        const frame0 = await js(`__perf.js = []; __perf.interval = []; __perf.gpu = []; __perf.on = true; runState.frame`);
        await sleep(job.seconds * 1000);
        const r = await js(`__perf.on = false; ({ js: __perf.js, interval: __perf.interval, gpu: __perf.gpu, scale: window.gameRenderer?.active ? canvas.getContext('2d').getTransform().a : 1, objects: [enemies.length, projectiles.length, runState.particleCount, runState.weatherParticles.length] })`);
        const state = await js(`({ frame: runState.frame, uiState, gameRunning, gamePaused, isLevelingUp, isShopping, hp: player.hp, level: player.level, hitStop: runState._hitStopFrames, dying: runState.isPlayerDying })`);
        // A game that stands still costs nothing and would look like a great result.
        if (state.frame - frame0 < job.seconds * 10) errors.push(`${scene.id}: the game stood still: ${JSON.stringify(state)}`);
        const frames = Math.max(1, r.js.length);
        scenes[scene.id] = { frames, js: summarize(r.js), interval: summarize(r.interval), gpu: summarize(r.gpu), gpuCpu: round((gpuCpuSeconds() - cpu0) * 1000 / frames), objects: r.objects, scale: r.scale };
        progress(`  measured ${scene.id}`);
    }
    progress(`  the renderer needed ${Math.round(await js(`gameRenderer.stats?.startMs ?? 0`))} ms to start`);
    return { scenes, errors: [...new Set(errors)] };
}

function report(result, base) {
    const lines = [`${result.cpu}, ${result.size}, ${result.hz} Hz, load at start ${result.loadBefore.toFixed(1)}${result.busy ? '  ← BUSY MACHINE, not comparable' : ''}`,
        'scene          js p50/p95/max ms      frame p50/p95/max ms     GPU process ms   GPU p50/max ms   enemies/shots/particles/weather'];
    const comparable = base && !base.busy && !result.busy && base.size === result.size && base.hz === result.hz && base.cpu === result.cpu;
    const delta = (now, was) => (comparable ? ` (${now >= was ? '+' : ''}${round(now - was)})` : '');
    for (const [id, s] of Object.entries(result.scenes)) {
        const b = comparable && base.scenes[id];
        lines.push([id.padEnd(14),
            `${s.js.p50} / ${s.js.p95} / ${s.js.max}${b ? delta(s.js.p50, b.js.p50) : ''}`.padEnd(22),
            `${s.interval.p50} / ${s.interval.p95} / ${s.interval.max}`.padEnd(24),
            `${s.gpuCpu}${b ? delta(s.gpuCpu, b.gpuCpu) : ''}`.padEnd(16), `${s.gpu ? `${s.gpu.p50} / ${s.gpu.max}` : '-'}`.padEnd(16), s.objects.join(' / '), s.scale && s.scale !== 1 ? `scale ${s.scale}` : ''].join(' '));
    }
    if (base && !comparable) lines.push('No comparison: the two results differ in machine, size or display rate, or one ran on a busy machine.');
    for (const e of result.errors) lines.push(`  ✖ page error: ${e}`);
    return lines.join('\n');
}

module.exports = { runPerf, report, summarize, BUSY_LOAD_PER_CORE };
