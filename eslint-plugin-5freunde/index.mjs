// 5freunde — project-local ESL ruleset.
//
// Rule `no-foreach-splice` catches the index-skip bug class:
//
//     enemies.forEach((e, i) => {
//         if (e.dead) enemies.splice(i, 1);  // ← skips next element
//     });
//
// `Array.prototype.forEach` continues from the next index regardless of
// in-place mutations, so removing element `i` causes the loop to skip element
// `i+1`. The audit pass on 2026-05-10 found ~11 of these in `game.js` alone.
// The safe pattern is a backwards `for` loop:
//
//     for (let i = enemies.length - 1; i >= 0; i--) {
//         if (enemies[i].dead) enemies.splice(i, 1);
//     }

/** @type {import('eslint').Rule.RuleModule} */
const noForeachSplice = {
    meta: {
        type: 'problem',
        docs: {
            description: 'Disallow Array#splice on the same array inside Array#forEach (index-skip bug)',
            recommended: false,
        },
        schema: [],
        messages: {
            bug: 'forEach + array.splice(index) skips the next element. Use a backwards for-loop instead.',
        },
    },
    create(context) {
        // Stack of { arrayName, indexParam } per active forEach.
        const stack = [];

        return {
            CallExpression(node) {
                // Entering a forEach call: push frame.
                if (
                    node.callee.type === 'MemberExpression' &&
                    !node.callee.computed &&
                    node.callee.property.type === 'Identifier' &&
                    node.callee.property.name === 'forEach' &&
                    node.arguments[0] &&
                    (node.arguments[0].type === 'ArrowFunctionExpression' || node.arguments[0].type === 'FunctionExpression')
                ) {
                    const arrayObj = node.callee.object;
                    const arrayName = arrayObj.type === 'Identifier' ? arrayObj.name : null;
                    const cb = node.arguments[0];
                    // Second callback param is the index. Anonymous forEach with one
                    // param does not own an index — nothing to track in that case.
                    const idxParam = cb.params[1];
                    const idxName = idxParam && idxParam.type === 'Identifier' ? idxParam.name : null;
                    stack.push({ arrayName, idxName });
                    return;
                }

                // Detect array.splice(<index>, ...) inside an active forEach frame.
                if (
                    stack.length > 0 &&
                    node.callee.type === 'MemberExpression' &&
                    !node.callee.computed &&
                    node.callee.property.type === 'Identifier' &&
                    node.callee.property.name === 'splice' &&
                    node.callee.object.type === 'Identifier'
                ) {
                    const top = stack[stack.length - 1];
                    if (!top.arrayName || top.arrayName !== node.callee.object.name) return;
                    if (!top.idxName) return;
                    const firstArg = node.arguments[0];
                    if (firstArg && firstArg.type === 'Identifier' && firstArg.name === top.idxName) {
                        context.report({ node, messageId: 'bug' });
                    }
                }
            },
            'CallExpression:exit'(node) {
                // Pop frame when leaving the matching forEach call.
                if (
                    node.callee.type === 'MemberExpression' &&
                    !node.callee.computed &&
                    node.callee.property.type === 'Identifier' &&
                    node.callee.property.name === 'forEach' &&
                    node.arguments[0] &&
                    (node.arguments[0].type === 'ArrowFunctionExpression' || node.arguments[0].type === 'FunctionExpression')
                ) {
                    stack.pop();
                }
            },
        };
    },
};

// ── Update / draw separation ─────────────────────────────────────────────────
//
// The game loop runs update code 60 times per second and draw code once per
// display refresh, zero to many times per step. So:
//   - drawing from update code is wiped by the next draw before anyone sees it
//     (11 heroes had invisible effects this way) → no-render-in-sim
//   - draw code that changes state, uses the run's random numbers or reads the
//     wall clock behaves differently per display, or animates while paused
//     → no-sim-in-draw
//
// A function counts as update or draw code by its name; nested callbacks belong
// to the named function around them.

const SIM_NAME  = /^_?(update|step|tick(?=[A-Z]))/; // a bare `tick` is a self-running loop (MenuBackground)
const DRAW_NAME = /^_?draw/;
const CTX_NAME  = /^_?ctx$/;
const CTX_PAINT = new Set([
    'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'putImageData',
]);

const propName = (n) => (n && !n.computed && n.property?.type === 'Identifier' ? n.property.name : null);

/** `this.a.b[i]` → "this.a.b[]"; null when it is not a plain path. */
function pathOf(n) {
    if (!n) return null;
    if (n.type === 'Identifier') return n.name;
    if (n.type === 'ThisExpression') return 'this';
    if (n.type !== 'MemberExpression') return null;
    const base = pathOf(n.object);
    if (!base) return null;
    return n.computed ? `${base}[]` : `${base}.${n.property.name}`;
}

function functionName(node) {
    if (node.id) return node.id.name;
    const p = node.parent;
    if ((p.type === 'MethodDefinition' || p.type === 'Property') && p.key.type === 'Identifier') return p.key.name;
    if (p.type === 'VariableDeclarator' && p.id.type === 'Identifier') return p.id.name;
    if (p.type === 'AssignmentExpression' && p.right === node) return propName(p.left) || p.left.name || null;
    return null;
}

/** Visitors that track the name of the innermost named function. */
function trackFunctions(handlers) {
    const stack = [];
    const enter = (node) => { stack.push(functionName(node) ?? stack[stack.length - 1] ?? null); };
    const leave = () => { stack.pop(); };
    const out = {
        FunctionDeclaration: enter, 'FunctionDeclaration:exit': leave,
        FunctionExpression: enter, 'FunctionExpression:exit': leave,
        ArrowFunctionExpression: enter, 'ArrowFunctionExpression:exit': leave,
    };
    for (const [type, fn] of Object.entries(handlers)) {
        out[type] = (node) => { const name = stack[stack.length - 1]; if (name) fn(node, name); };
    }
    return out;
}

/** @type {import('eslint').Rule.RuleModule} */
const noRenderInSim = {
    meta: {
        type: 'problem',
        docs: { description: 'Disallow canvas drawing in update functions (wiped before it is shown)' },
        schema: [],
        messages: { bug: 'Drawing in `{{fn}}` is wiped by the next draw pass. Move it to a draw function.' },
    },
    create(context) {
        return trackFunctions({
            CallExpression(node, fn) {
                if (!SIM_NAME.test(fn) || node.callee.type !== 'MemberExpression') return;
                const target = pathOf(node.callee.object)?.split('.').pop();
                if (target && CTX_NAME.test(target) && CTX_PAINT.has(propName(node.callee))) {
                    context.report({ node, messageId: 'bug', data: { fn } });
                }
            },
        });
    },
};

/** @type {import('eslint').Rule.RuleModule} */
const noSimInDraw = {
    meta: {
        type: 'problem',
        docs: { description: 'Disallow state changes, seeded randomness and wall-clock time in draw functions' },
        schema: [],
        messages: {
            clock: '`{{fn}}` reads the wall clock. Use viewNow() from core/viewClock.js, which stops with the game.',
            rng: '`{{fn}}` uses the run\'s random numbers. Drawing must not change the run: use Math.random().',
            state: '`{{fn}}` changes `{{what}}` while drawing. Draws are not steps: move it to an update function.',
        },
    },
    create(context) {
        const isPaint = (path) => CTX_NAME.test(path.split('.')[0]);
        return trackFunctions({
            CallExpression(node, fn) {
                if (!DRAW_NAME.test(fn)) return;
                const path = pathOf(node.callee);
                if (path === 'Date.now') context.report({ node, messageId: 'clock', data: { fn } });
                else if (path && /(^|\.)rng$/.test(path)) context.report({ node, messageId: 'rng', data: { fn } });
            },
            // x.timer++, x.life--
            UpdateExpression(node, fn) {
                if (!DRAW_NAME.test(fn) || node.argument.type !== 'MemberExpression') return;
                context.report({ node, messageId: 'state', data: { fn, what: pathOf(node.argument) ?? 'state' } });
            },
            // x.angle += 0.1, x.offset = (x.offset + 1) % 50
            AssignmentExpression(node, fn) {
                if (!DRAW_NAME.test(fn) || node.left.type !== 'MemberExpression') return;
                const path = pathOf(node.left);
                if (!path || isPaint(path)) return;
                const text = (n) => context.sourceCode.getText(n);
                const counts = node.operator === '='
                    ? node.right.type === 'BinaryExpression' && text(node.right).includes(text(node.left))
                    : !['??=', '||='].includes(node.operator); // filling a cache is fine
                if (counts) context.report({ node, messageId: 'state', data: { fn, what: path } });
            },
        });
    },
};

export default {
    rules: {
        'no-foreach-splice': noForeachSplice,
        'no-render-in-sim': noRenderInSim,
        'no-sim-in-draw': noSimInDraw,
    },
};
