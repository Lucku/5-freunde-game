// benchmark.js — measures the lighting levels on the player's own machine.
// Started with the launch option `--benchmark` (Steam: Properties → Launch
// Options). Takes about a minute, then shows a table and writes it to
// benchmark.txt next to the save files. Loaded only when asked for.
//
// The settings used here are never saved.

/* global __BUILD__ -- filled in by vite.config.mjs */

import { clearStage as stage, enterStage } from './stage.js';

const LEVELS = ['high', 'medium', 'low'];
const SETTLE_MS = 1500, MEASURE_MS = 6000;
const GPU_BUDGET_MS = 10, STUTTER_MS = 50, FLUENT_MS = 17.5; // a little over 60 fps' 16.7

function shoot() {
    player.aimAngle += 0.3;
    player.rangeCooldown = 0;
    player.shoot();
}

const SCENES = {
    swarm: {
        start() {
            stage('fire');
            const types = window.ENEMY_TYPES.slice(0, 11);
            for (let i = 0; i < 150; i++) {
                TestingGrounds.spawnEnemy(types[i % types.length]);
                const e = enemies[enemies.length - 1], a = i * 2.399, r = 150 + i * 3.4;
                Object.assign(e, { x: 1500 + Math.cos(a) * r, y: 1500 + Math.sin(a) * r * 0.7, hp: 1e9, maxHp: 1e9, speed: 1 });
            }
        },
        frame() {},
    },
    storm: {
        start() {
            stage('water');
            TestingGrounds.setWeather('THUNDERSTORM');
            TestingGrounds.spawnBoss('TANK');
            enemies[0].hp = enemies[0].maxHp = 1e9;
        },
        frame() {
            window.weatherDuration = Math.max(window.weatherDuration, 600);
            shoot();
            if (Math.random() < 0.15) createExplosion(1200 + Math.random() * 600, 1300 + Math.random() * 400, '#ff6600', 24);
        },
    },
};

export function summarize(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const at = q => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
    return { p50: at(0.5), p95: at(0.95), max: at(1) };
}

/**
 * The best level that stays within the GPU budget in every scene and does not
 * cost frames compared with `low`, or null. Frames that are just as late on
 * `low` are not the lighting's fault.
 */
export function recommend(rows) {
    const low = scene => rows.find(r => r.scene === scene && r.level === 'low');
    return LEVELS.find(level => {
        const mine = rows.filter(r => r.level === level);
        return mine.length && mine.every(r => r.samples && r.gpu.p95 <= GPU_BUDGET_MS && r.frame.p50 <= 1.2 * low(r.scene).frame.p50);
    }) || null;
}

/** Scenes below 60 fps even on `low`: too much work outside the lighting. */
export function slowScenes(rows) {
    return rows.filter(r => r.level === 'low' && r.frame.p50 > FLUENT_MS).map(r => r.scene);
}

function measure(scene) {
    return new Promise(done => {
        const frames = [], gpu = [], start = performance.now();
        let last = null, seen = gameRenderer.stats?.gpuSamples;
        scene.start();
        requestAnimationFrame(function tick(now) {
            scene.frame();
            const stats = gameRenderer.stats;
            if (now - start > SETTLE_MS) {
                if (last !== null) frames.push(now - last);
                if (stats && stats.gpuSamples !== seen) gpu.push(stats.gpuMs);
                last = now;
            }
            seen = stats?.gpuSamples;
            if (now - start < SETTLE_MS + MEASURE_MS) requestAnimationFrame(tick);
            else done({ frame: summarize(frames), gpu: summarize(gpu), samples: gpu.length });
        });
    });
}

function report(rows, gl) {
    const ms = v => v.toFixed(1).padStart(6), best = recommend(rows), slow = slowScenes(rows);
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const lines = [
        `5 Freunde ${window.APP_VERSION}, lighting benchmark, build of ${__BUILD__}`,
        `GPU: ${gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`,
        `Window: ${innerWidth} x ${innerHeight}, ${devicePixelRatio} pixels per point, ${navigator.hardwareConcurrency} CPU threads`,
        '',
        'scene   level    frame p50   p95   max    GPU p50   p95   max  (ms)',
        ...rows.map(r => `${r.scene.padEnd(7)} ${r.level.padEnd(8)} ${ms(r.frame.p50)}${ms(r.frame.p95)}${ms(r.frame.max)}    ${ms(r.gpu.p50)}${ms(r.gpu.p95)}${ms(r.gpu.max)}${r.samples ? '' : '  no GPU timer'}`),
        '',
        `Goal: GPU p95 at most ${GPU_BUDGET_MS} ms, no frame over ${STUTTER_MS} ms.`,
        !rows.some(r => r.samples) ? 'This computer has no GPU timer: no recommendation.'
            : best ? `Best lighting level: ${best}` : 'No lighting level reaches the goal.',
        ...(slow.length ? [`Below 60 fps at every level, so not because of the lighting: ${slow.join(', ')}`] : []),
    ];
    return lines.join('\n');
}

export async function runBenchmark() {
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;left:16px;top:16px;z-index:100000;margin:0;padding:16px 20px;background:rgba(8,10,16,.92);color:#e8eef8;font:14px/1.5 monospace;border:1px solid #4a5670;border-radius:8px;';
    document.body.appendChild(box);
    const text = t => { box.textContent = t; };
    try {
        // One pixel per CSS pixel: 1280 x 800 on the Steam Deck.
        Object.assign(gameConfig, { renderScale: 1, postFX: true, pauseOnFocusLoss: false });
        await enterStage();

        const rows = [], total = LEVELS.length * Object.keys(SCENES).length;
        for (const [scene, run] of Object.entries(SCENES)) {
            for (const level of LEVELS) {
                text(`Measuring ${rows.length + 1} of ${total}: ${scene}, ${level}`);
                gameConfig.lighting = level;
                rows.push({ scene, level, ...await measure(run) });
            }
        }
        const result = report(rows, gameRenderer.device.gl), { fs, path, appSavePath } = window.Platform || {};
        let where = 'Please take a photo of this table.';
        if (fs && appSavePath) {
            const file = path.join(appSavePath, 'benchmark.txt');
            fs.writeFileSync(file, `${result}\n`);
            where = `Written to ${file}`;
        }
        text(`${result}\n\n${where}\nPress any key or button to go to the menu.`);
        window.benchmarkResult = rows;
    } catch (e) {
        text(`Benchmark stopped: ${e.message}`);
    }
    // A fresh page: none of the settings above stay.
    const leave = () => { location.href = location.pathname; };
    addEventListener('keydown', leave); addEventListener('click', leave);
    setInterval(() => { if ([...navigator.getGamepads()].some(p => p?.buttons.some(b => b.pressed))) leave(); }, 200);
}
