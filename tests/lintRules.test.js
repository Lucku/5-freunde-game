import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import plugin from '../eslint-plugin-5freunde/index.mjs';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({ languageOptions: { ecmaVersion: 2023, sourceType: 'module' } });

tester.run('no-render-in-sim', plugin.rules['no-render-in-sim'], {
    valid: [
        'class A { draw(ctx) { ctx.fill(); } }',
        'class A { update() { this.x += 1; } }',
        'function tick() { ctx.fillRect(0, 0, 1, 1); }', // a self-running loop
    ],
    invalid: [
        { code: 'class A { update() { ctx.fill(); } }', errors: [{ messageId: 'bug' }] },
        { code: 'const H = { update(p) { list.forEach(o => { ctx.stroke(); }); } };', errors: [{ messageId: 'bug' }] },
        { code: 'function _updateThing() { window.ctx.fillText("a", 0, 0); }', errors: [{ messageId: 'bug' }] },
    ],
});

tester.run('no-sim-in-draw', plugin.rules['no-sim-in-draw'], {
    valid: [
        'class A { draw(ctx) { ctx.lineWidth = 2; ctx.globalAlpha *= 0.5; let a = 0; a += 1; } }',
        'class A { draw() { this.cache ??= build(); const t = viewNow(); } }',
        'class A { update() { this.t++; const n = Date.now(); runState.rng(); } }',
    ],
    invalid: [
        { code: 'class A { draw() { const t = Date.now(); } }', errors: [{ messageId: 'clock' }] },
        { code: 'class A { draw() { const r = runState.rng(); } }', errors: [{ messageId: 'rng' }] },
        { code: 'class A { draw() { this.t++; } }', errors: [{ messageId: 'state' }] },
        { code: 'class A { draw() { this.angle += 0.1; } }', errors: [{ messageId: 'state' }] },
        { code: 'class A { draw() { this.o = (this.o + 1) % 50; } }', errors: [{ messageId: 'state' }] },
    ],
});
