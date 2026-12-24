'use strict';

// Server constants. The hero stats and `UPGRADE_POOL` are the game's own, from
// `Constants.js` via ESM-from-CJS `require` (Node 24+ honors `__esModule`
// interop). ARENA / TICK constants are server-only.

const _browserConstants = require('../../Constants.js');
// The base heroes; the packs add theirs here as in the game (loader.js, 8b).
const BASE_HERO_STATS = _browserConstants.BASE_HERO_STATS;
const UPGRADE_POOL    = _browserConstants.UPGRADE_POOL;

// ── Server-only constants ──────────────────────────────────────────────────
const ARENA_WIDTH   = 3000;
const ARENA_HEIGHT  = 3000;
const PLAYER_RADIUS = 20;

// Server runs at 30 Hz. Each tick represents TICK_FRAMES equivalent 60-fps
// frames, so all frame-based timers from the client stay numerically
// compatible. Higher tick rate = smaller gaps between snapshots = smoother
// client-side interpolation.
const TICK_MS     = 33;
const TICK_FRAMES = TICK_MS / (1000 / 60); // ≈ 1.98

module.exports = {
    BASE_HERO_STATS,
    UPGRADE_POOL,
    ARENA_WIDTH,
    ARENA_HEIGHT,
    PLAYER_RADIUS,
    TICK_MS,
    TICK_FRAMES,
};
