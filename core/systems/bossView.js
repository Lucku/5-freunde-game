// bossView.js — what a boss shows besides its body: shock rings, echoes, portals,
// beams, how far it is with a move. Much of it hurts, so a partner's screen has to
// show it too. The server packs these fields into the snapshot (packBoss) and the
// client puts them back on its ghost (unpackBoss); then the same drawing works on
// both sides (the draw hooks of the DLCs and render/poses/).
//
// A plain name is a value; a list is a field that holds things: its name, then
// what of each thing travels.

import { windingUp } from './enemySystem.js';

const SHOWN = {
    MAKUTA: ['mkSweepAngle'],
    GREEN_GOBLIN: ['goblinState', 'diveWindupTimer', 'magnetTimer', ['diveTarget', 'x', 'y'], ['diveVelocity', 'x', 'y']],
    DARK_GOLEM: ['_charging'],
    MIMIC_KING: ['_wheelTelegraph', '_wheelSpinAngle', '_wheelResult', ['_decoys', 'x', 'y']],
    CLOUD_GOLEM: ['_chargeState', '_chargeFrames', '_chargeVelX', '_chargeVelY', ['_lightningStrikes', 'x', 'y', 'radius', 'life', 'maxLife']],
    TORNADO_MACHINA: ['_dashing'],
    VOID_WALKER_BOSS: ['_phaseActive'],
    GLITCH_BOSS: [['_decoys', 'x', 'y']],
    ENTROPY_LORD: ['_shieldAngle'],
    TIME_WRAITH: [['clones', 'x', 'y', 'life', 'maxLife']],
    TEMPORAL_RIFT: [['rifts', 'angle', 'dist'], ['_shockwaves', 'x', 'y', 'r', 'life']],
    ETERNAL_COLLAPSE: ['_absorbing', '_orbitAngle'],
    MASK_GUARDIAN: ['_shielded', '_charging'],
    MAKUTA_ECHO: ['_spiralAngle', ['_echoes', 'x', 'y', 'life', 'maxLife']],
    CHROME_LEVIATHAN: ['_segOffset', '_laserActive', '_laserAngle', ['_stompRings', 'x', 'y', 'r', 'life']],
    TEMPORAL_WARDEN: ['_bladeAngle', '_dashing', '_dashVx', '_dashVy', ['_eraseTimers', 'x', 'y', 'size', 'life', 'maxLife']],
    BOSS_THUNDER: ['_chargeAngle', ['_lightningArcs', 'x', 'y', 'life', 'maxLife']],
    BOSS_SPIRIT: ['_ghostPulse', ['_orbs', '_wx', '_wy', 'angle', 'hp', 'maxHp']],
};

const short = v => (typeof v !== 'number' ? v ?? null : Math.round(v * 100) / 100);

/** What the snapshot says about a boss, besides what it says about every enemy. Left out: whatever is as always. */
export function packBoss(b) {
    const v = {}, t = b.telegraphData;
    if (b.phase && b.phase !== 1) v.ph = b.phase;
    if (b.immune) v.im = 1;
    if (b.state) v.st = b.state;
    if (windingUp(b.attackCooldown)) v.wu = Math.ceil(b.attackCooldown);
    if (b.telegraphTimer > 0 && t) v.tg = [Math.round(t.x), Math.round(t.y), Math.round(t.radius || 0), t.type, b.telegraphTimer];
    if (b.pendingBombs?.length) v.bb = b.pendingBombs.map(k => [Math.round(k.x), Math.round(k.y), k.timer, k.maxTimer, k.radius]);
    if (b.mkState && b.mkState !== 'IDLE') v.ms = b.mkState;
    const shown = SHOWN[b.type];
    // The server may run a kind without its own rules; then the ghost keeps what it began with.
    if (shown?.some(f => b[typeof f === 'string' ? f : f[0]] !== undefined)) v.bv = shown.map(field => {
        if (typeof field === 'string') return short(b[field]);
        const [name, ...keys] = field, row = thing => keys.map(k => short(thing[k])), held = b[name];
        return !held ? null : Array.isArray(held) ? held.map(row) : { one: row(held) };
    });
    return v;
}

/** Back onto the client's ghost. Things that were there before are used again. */
export function unpackBoss(b, v) {
    if (b._baseState === undefined) b._baseState = b.state;
    b.phase = v.ph || 1;
    b.immune = !!v.im;
    b.attackCooldown = v.wu ?? 180; // only the last steps before an attack travel
    b.state = v.st !== undefined ? v.st : b._baseState;
    b.telegraphTimer = v.tg ? v.tg[4] : 0;
    b.telegraphData = v.tg ? { x: v.tg[0], y: v.tg[1], radius: v.tg[2], type: v.tg[3] } : null;
    if (b.pendingBombs) b.pendingBombs = v.bb ? v.bb.map(k => ({ x: k[0], y: k[1], timer: k[2], maxTimer: k[3], radius: k[4] })) : [];
    if (b.mkState !== undefined) b.mkState = v.ms || 'IDLE';
    if (v.bv) SHOWN[b.type]?.forEach((field, i) => {
        const value = v.bv[i];
        if (typeof field === 'string') { b[field] = value; return; }
        const [name, ...keys] = field, thing = (row, known) => { const t = known || {}; keys.forEach((k, j) => { t[k] = row[j]; }); return t; };
        if (Array.isArray(value)) b[name] = value.map((row, j) => thing(row, Array.isArray(b[name]) ? b[name][j] : null));
        else b[name] = value ? thing(value.one) : Array.isArray(b[name]) ? [] : null;
    });
}
