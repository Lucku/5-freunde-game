'use strict';

// Picture and speed checks for the graphics work. See README → "Checking graphics".
//
//   npm run visual                         capture everything into .visual/after
//   npm run visual -- --name before        … into .visual/before
//   npm run visual -- --only '^hero/fire'  only shots whose id matches
//   npm run visual:diff                    compare .visual/before with .visual/after
//   npm run visual:check                   resize, pause, photo mode, lost GPU context
//   npm run visual:perf                    benchmark (needs a quiet machine)

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_ROOT = path.join(ROOT, '.visual');
const SIZES = { deck: [1280, 800], hd: [1920, 1080] };

const USAGE = `Usage: node scripts/visual/run.js <capture|diff|check|perf> [options]

  capture  --name <dir>       output folder below .visual/        [after]
           --size deck|hd|all 1280x800, 1920x1080, or both        [deck]
                              or any size, e.g. 2560x1080
           --only <regex>     capture only matching shot ids
           --workers <n>      parallel windows; compare only equal numbers  [2]
  diff     --before <dir>  --after <dir>                          [before, after]
           --tolerance <n>    allowed difference per channel      [12]
  perf     --name <dir>       result name below .visual/perf/     [after]
           --compare <dir>    print the difference to an earlier result
           --seconds <n>      measured time per scene             [6]
           --hz <n>           display rate to simulate            [60]
           --force            measure although the machine is busy
  all      --renderer gl|legacy  GPU renderer or Canvas 2D        [gl]
           --lighting <level> off, low, medium, high, ultra       [high]
           --scale <n|auto>   render scale; auto for perf only    [1]
           --dpr <n>          pixels per CSS pixel of the display [1]
           --dist <path>      use another build                   [dist]
           --no-build         do not rebuild dist first`;

function die(msg) { console.error(msg); process.exit(1); }

function parseArgs(argv) {
    const o = { cmd: argv[0], name: 'after', size: 'deck', only: '', workers: 2, before: 'before', after: 'after',
        tolerance: 12, compare: '', seconds: 6, hz: 60, scale: 1, dpr: 1, renderer: 'gl', lighting: 'high', force: false, dist: '', build: true };
    const numeric = new Set(['workers', 'tolerance', 'seconds', 'hz', 'dpr']);
    for (let i = 1; i < argv.length; i++) {
        const flag = argv[i].replace(/^--/, '');
        if (flag === 'no-build') o.build = false;
        else if (flag === 'force') o.force = true;
        else if (flag in o && argv[i].startsWith('--') && argv[i + 1] !== undefined) {
            const v = argv[++i];
            o[flag] = numeric.has(flag) ? Number(v) : v;
            if (numeric.has(flag) && !(o[flag] > 0)) die(`--${flag} needs a positive number`);
        } else die(`unknown or incomplete option ${argv[i]}\n\n${USAGE}`);
    }
    if (!['capture', 'diff', 'check', 'perf'].includes(o.cmd)) die(USAGE);
    if (/^\d+x\d+$/.test(o.size)) SIZES[o.size] = o.size.split('x').map(Number);
    if (o.size !== 'all' && !SIZES[o.size]) die('--size must be deck, hd, all or like 2560x1080');
    if (o.scale !== 'auto' && !((o.scale = Number(o.scale)) > 0)) die('--scale must be a positive number or auto');
    if (!['off', 'low', 'medium', 'high', 'ultra'].includes(o.lighting)) die('--lighting must be off, low, medium, high or ultra');
    if (!['gl', 'legacy'].includes(o.renderer)) die('--renderer must be gl or legacy');
    for (const k of ['name', 'before', 'after', 'compare']) if (!/^[\w.-]*$/.test(o[k])) die(`--${k} must be a plain folder name`);
    return o;
}

function electron(job) {
    const env = { ...process.env, VISUAL_JOB: JSON.stringify(job) };
    delete env.ELECTRON_RUN_AS_NODE; // set by VS Code terminals; would start plain Node
    return new Promise(resolve => {
        // The scale flag only works on the command line: same pixels on every screen.
        const child = spawn(require('electron'), [`--force-device-scale-factor=${job.config?.dpr || 1}`, path.join(__dirname, 'electron-main.js')], { env, stdio: ['ignore', 'inherit', 'pipe'] });
        // Chromium logs its own noise on stderr; keep real failures.
        child.stderr.on('data', d => { const t = String(d); if (!/^\[\d+:|Electron Security|libva|sysctl/.test(t)) process.stderr.write(t); });
        child.on('exit', code => resolve(code));
    });
}

function run(cmd, args) {
    return new Promise(resolve => spawn(cmd, args, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', resolve));
}

async function buildDist(o) {
    if (o.dist) return path.resolve(o.dist);
    if (o.build) {
        console.log('Building dist …');
        if (await run(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'error'])) die('build failed');
    }
    return path.join(ROOT, 'dist');
}

const appVersion = require(path.join(ROOT, 'package.json')).version;
const tempDir = tag => fs.mkdtempSync(path.join(os.tmpdir(), `5freunde-visual-${tag}-`));

// Fixed scale: the automatic one would make pictures and times depend on the machine.
const config = o => ({ gpuRenderer: o.renderer === 'gl', lighting: o.lighting, renderScale: o.scale, dpr: o.dpr });

async function capture(o) {
    const dist = await buildDist(o);
    let bad = 0;
    for (const size of o.size === 'all' ? Object.keys(SIZES) : [o.size]) {
        const [width, height] = SIZES[size];
        const out = path.join(OUT_ROOT, o.name, `${width}x${height}`);
        if (!o.only) fs.rmSync(out, { recursive: true, force: true }); // only ever our own output folder
        fs.mkdirSync(out, { recursive: true });
        const t0 = Date.now();
        const dirs = Array.from({ length: o.workers }, (_, i) => tempDir(`w${i}`));
        const codes = await Promise.all(dirs.map((workDir, shard) =>
            electron({ kind: 'capture', dist, out, workDir, width, height, shard, shards: o.workers, only: o.only, appVersion, config: config(o) })));
        dirs.forEach(d => fs.rmSync(d, { recursive: true, force: true }));
        let count = 0;
        const failed = [];
        for (let i = 0; i < o.workers; i++) {
            const file = path.join(out, `result-${i}.json`);
            if (!fs.existsSync(file)) { failed.push(`worker ${i + 1} died (exit ${codes[i]})`); continue; }
            const r = JSON.parse(fs.readFileSync(file, 'utf8'));
            fs.rmSync(file);
            count += r.count; failed.push(...r.failed);
        }
        console.log(`${count} shots at ${width}x${height} in ${Math.round((Date.now() - t0) / 1000)} s → ${path.relative(ROOT, out)}`);
        failed.forEach(f => console.log(`  ✖ ${f}`));
        bad += failed.length;
    }
    return bad ? 1 : 0;
}

function diff(o) {
    return electron({ kind: 'diff', before: path.join(OUT_ROOT, o.before), after: path.join(OUT_ROOT, o.after),
        out: path.join(OUT_ROOT, `diff-${o.before}-${o.after}`), tolerance: o.tolerance, workDir: tempDir('diff') });
}

async function check(o) {
    const [width, height] = SIZES.deck;
    const workDir = tempDir('check');
    const code = await electron({ kind: 'check', dist: await buildDist(o), workDir, width, height, appVersion, config: config(o) });
    fs.rmSync(workDir, { recursive: true, force: true });
    return code;
}

async function perf(o) {
    const { report, BUSY_LOAD_PER_CORE } = require('./perf.js');
    const dist = await buildDist(o);
    const load = () => os.loadavg()[0] / os.cpus().length;
    const quiet = () => load() < BUSY_LOAD_PER_CORE;
    if (!quiet() && !o.force) {
        die(`Machine is busy: load ${os.loadavg()[0].toFixed(1)} on ${os.cpus().length} cores. Numbers would be noise.\n` +
            'Close other work and try again, or pass --force (the result is then marked busy and never compared).');
    }
    const [width, height] = SIZES[o.size === 'all' ? 'deck' : o.size];
    const file = path.join(OUT_ROOT, 'perf', `${o.name}.json`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const workDir = tempDir('perf');
    const loadBefore = os.loadavg()[0];
    const busyAtStart = !quiet();
    const code = await electron({ kind: 'perf', dist, out: file, workDir, width, height, seconds: o.seconds, only: o.only, refreshHz: o.hz, appVersion, config: config(o) });
    fs.rmSync(workDir, { recursive: true, force: true });
    if (code) return code;
    const result = { ...JSON.parse(fs.readFileSync(file, 'utf8')), size: `${width}x${height}`, hz: o.hz, busy: busyAtStart, loadBefore, cpu: os.cpus()[0].model };
    fs.writeFileSync(file, JSON.stringify(result, null, 2));
    const base = o.compare ? JSON.parse(fs.readFileSync(path.join(OUT_ROOT, 'perf', `${o.compare}.json`), 'utf8')) : null;
    console.log(report(result, base));
    return 0;
}

const o = parseArgs(process.argv.slice(2));
({ capture, diff, check, perf })[o.cmd](o).then(code => process.exit(code || 0));
