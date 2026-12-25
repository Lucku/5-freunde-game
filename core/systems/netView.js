// Online: what a hero shows and leaves in the arena (forms, clouds, gardens,
// echoes, companions, …) on the partner's screen. There the hero is a ghost
// whose own update never runs, so all of this was missing.
//
// A hero's `init` lists the fields its draw code reads (`player.netView`):
//
//   transformActive: true          as it is
//   syncMeter: 1                   a number, rounded to steps of this size
//   revelationTimer: 'timer'       frames left
//   dreamPocket: ['x', …]          an object, by its properties
//   smokeClouds: [['x', …]]        a list of such objects
//
// Properties: 'x' as it is; '-life' counts down and '+timer' up by one per
// frame; '~x' moves; '#a' an enemy; '@points' a list of positions.
//
// `player.ownView` is the same for the hero's owner: what only the server knows
// for sure. Lists (what appears at random places) are shown as the server has
// them. Gauges and states are counted by the client itself and set right when
// they stay off, because hits, kills and rolls are the server's. Every hero has
// its form there, which any touch of an enemy ends.
//
// Counters travel as the frame at which they are zero, so what only ages does
// not change: the server sends a field once and then nothing until something
// really happens to it. The client counts on by itself (tickView).

/** Every hero has these. */
const COMMON = {
    transformActive: true, currentForm: true, isGolden: true, invincibleTimer: 'timer',
    _fireAnimTimer: 'timer', dashCooldown: 'timer', dashMaxCooldown: 1, specialCooldown: 'timer',
    fires: [['x', 'y', 'radius', '-life']],
};
const shownOf = (player) => ({ ...COMMON, ...player.netView });

const OWN_COMMON = { transformActive: true, currentForm: true };
const ownOf = (player) => ({ ...OWN_COMMON, ...player.ownView });
const round = (v, step = 0.01) => (typeof v === 'number' ? Math.round(Math.round(v / step) * step * 100) / 100 : v ?? null);

// ── Server ───────────────────────────────────────────────────────────────────
const endOf = (left, frame) => (left > 0 ? frame + Math.round(left) : 0);
function packItem(props, item, frame) {
    return props.map(prop => {
        const v = item[prop.slice(1)];
        switch (prop[0]) {
            case '-': return endOf(v, frame);
            case '+': return frame - Math.round(v || 0);
            case '~': return round(v, 0.1);
            case '#': return v?._id ?? null;
            case '@': return v.map(p => [round(p.x, 1), round(p.y, 1)]);
            default:  return round(item[prop]);
        }
    });
}

function packField(kind, value, frame) {
    if (kind === 'timer') return endOf(value, frame);
    if (!Array.isArray(kind)) return kind === true ? round(value) : round(value || 0, kind);
    if (Array.isArray(kind[0])) return (value || []).map(item => packItem(kind[0], item, frame));
    return value ? packItem(kind, value, frame) : null;
}

/**
 * [frame, the fields that changed since this client's last snapshot], or null.
 * `sent` is what that client has (field → JSON) and is brought up to date.
 */
export function viewChanges(player, sent, frame, spec = shownOf(player)) {
    let changes = null;
    for (const [field, kind] of Object.entries(spec)) {
        const wire = packField(kind, player[field], frame);
        const json = JSON.stringify(wire);
        if (sent[field] === json) continue;
        sent[field] = json;
        (changes ??= {})[field] = wire;
    }
    return changes && [frame, changes];
}

/** The same for the hero's owner. */
export const ownViewChanges = (player, sent, frame) => viewChanges(player, sent, frame, ownOf(player));

// ── Client ───────────────────────────────────────────────────────────────────
function unpackItem(props, wire, now) {
    const item = {};
    props.forEach((prop, i) => {
        const key = prop.slice(1), v = wire[i];
        switch (prop[0]) {
            case '-': item[key] = Math.max(0, v - now); break;
            case '+': item[key] = now - v; break;
            case '~': item[key] = v; (item._to ??= {})[key] = v; break;
            case '#': item[key] = enemies.find(e => e._id === v) || null; break;
            case '@': item[key] = v.map(([x, y]) => ({ x, y })); break;
            default:  item[prop] = v;
        }
    });
    return item;
}

/** A moving object goes on from where it is shown instead of jumping. */
function carryOver(item, before) {
    if (!item._to || !before.length) return item;
    const last = (o, key) => o._to?.[key] ?? o[key] ?? 0;
    const keys = [...new Set(['x', 'y', ...Object.keys(item._to)])];
    const far = (o) => Math.hypot(...keys.map(key => last(o, key) - last(item, key)));
    const same = before.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(same) > 120) return item;
    for (const key of Object.keys(item._to)) item[key] = same[key];
    return item;
}

export function applyView(player, [frame, changes], spec = shownOf(player)) {
    for (const [field, wire] of Object.entries(changes)) {
        const kind = spec[field], before = player[field];
        if (kind === undefined) continue;
        if (kind === 'timer') player[field] = Math.max(0, wire - frame);
        else if (!Array.isArray(kind)) player[field] = wire;
        else if (Array.isArray(kind[0])) player[field] = wire.map(w => carryOver(unpackItem(kind[0], w, frame), before || []));
        else player[field] = wire && carryOver(unpackItem(kind, wire, frame), before ? [before] : []);
    }
}

function tickItem(props, item) {
    for (const prop of props) {
        const key = prop.slice(1);
        if (prop[0] === '-') item[key]--;
        else if (prop[0] === '+') item[key]++;
        else if (prop[0] === '~' && item._to) item[key] += (item._to[key] - item[key]) * 0.35;
    }
}

/** One step on the client: the counters go on, moving things follow. */
export function tickView(player, spec = shownOf(player)) {
    for (const [field, kind] of Object.entries(spec)) {
        const value = player[field];
        if (kind === 'timer') { if (value > 0) player[field]--; }
        else if (!Array.isArray(kind) || !value) continue;
        else if (!Array.isArray(kind[0])) tickItem(kind, value);
        else for (const item of value) tickItem(kind[0], item);
    }
}

// ── Client, own hero ─────────────────────────────────────────────────────────
const PATIENCE = 20; // steps; a shorter difference is only the way to the server and back

/** What the server says about the own hero (`player.ownView`). */
export function applyOwnView(player, view) {
    applyView(player._serverView ??= { off: {} }, view, ownOf(player));
}

/** How far a value may be off: exact, 10 frames of a timer, 5 steps of a gauge. */
const isOff = (kind, mine, theirs) => {
    if (kind === true) return mine !== theirs;
    return Math.abs((mine || 0) - theirs) > (kind === 'timer' ? 10 : 5 * kind);
};

export function tickOwnView(player) {
    const server = player._serverView;
    if (!server) return;
    const own = ownOf(player);
    tickView(server, own);
    let corrected = false;
    for (const [field, kind] of Object.entries(own)) {
        if (server[field] === undefined) continue;
        if (Array.isArray(kind)) { player[field] = server[field]; continue; }
        server.off[field] = isOff(kind, player[field], server[field]) ? (server.off[field] || 0) + 1 : 0;
        if (server.off[field] <= PATIENCE) continue;
        player[field] = server[field];
        server.off[field] = 0;
        corrected = true;
    }
    if (corrected) player.setupSpecial?.(); // its gauge around the special's icon
}
