import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { Linter } from 'eslint';

// Since the change to ES modules a name is only visible where it is imported or
// where something puts it on `window`. Code that still reads a former global either
// throws, or, behind `typeof X !== 'undefined'`, silently skips what it should do.
// Whole features were missing that way (player 2's level-up, runes, achievements).

const PLATFORM = `AbortSignal Audio Blob Buffer DOMMatrix FileReader Path2D PerformanceObserver RTCIceCandidate
    RTCPeerConnection RTCSessionDescription TextEncoder URL URLSearchParams WebSocket __dirname addEventListener
    atob btoa cancelAnimationFrame clearInterval clearTimeout console crypto devicePixelRatio document fetch
    getComputedStyle global innerHeight innerWidth localStorage location matchMedia navigator performance process
    prompt requestAnimationFrame require setInterval setTimeout structuredClone window`.split(/\s+/);

// GameContext.js mirrors these to `window`.
const CONTEXT = ['saveData', 'ctx', 'canvas'];

const files = execSync("git ls-files -co --exclude-standard '*.js' ':!server/**' ':!tests/**' ':!scripts/**'", { encoding: 'utf8' })
    .trim().split('\n').filter(f => fs.existsSync(f) && !f.endsWith('.config.js'));
const sources = new Map(files.map(f => [f, fs.readFileSync(f, 'utf8')]));

/** Every name that some module puts on `window`. */
function windowNames() {
    const names = new Set();
    for (const src of sources.values()) {
        for (const m of src.matchAll(/\b(?:window|globalThis)\.([\w$]+)\s*(?:=(?!=)|\?\?=|\|\|=)/g)) names.add(m[1]);
        for (const m of src.matchAll(/defineProperty\(\s*(?:window|globalThis),\s*'([\w$]+)'/g)) names.add(m[1]);
        // Object.assign(window, { A, B }) and Object.defineProperties(window, { a: { get … } })
        for (const m of src.matchAll(/Object\.(?:assign|defineProperties)\(\s*(?:window|globalThis),\s*\{/g)) {
            let depth = 1, top = '';
            for (let i = m.index + m[0].length; depth > 0; i++) {
                if (src[i] === '}') depth--;
                if (depth === 1) top += src[i];
                if (src[i] === '{') depth++;
            }
            for (const key of top.replace(/\/\/.*/g, '').matchAll(/(?:^|[,\n])\s*(?:\.\.\.)?([\w$]+)\s*(?=[,:}\n]|$)/g)) names.add(key[1]);
        }
    }
    return names;
}

describe('names', () => {
    it('are imported or on window wherever they are used', () => {
        const linter = new Linter();
        const config = {
            languageOptions: {
                ecmaVersion: 'latest', sourceType: 'module',
                globals: Object.fromEntries([...PLATFORM, ...CONTEXT, ...windowNames()].map(n => [n, 'writable'])),
            },
            linterOptions: { reportUnusedDisableDirectives: 'off' },
            rules: { 'no-undef': ['error', { typeof: true }] },
        };
        const problems = [];
        for (const [file, src] of sources) {
            for (const p of linter.verify(src, config, file)) {
                if (p.ruleId === 'no-undef' || p.fatal) problems.push(`${file}:${p.line} ${p.message}`);
            }
        }
        expect(problems).toEqual([]);
    });
});
