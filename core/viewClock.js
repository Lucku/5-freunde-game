// viewClock.js — the clock that drawing code animates with.
//
// Draw code must not read Date.now(): wall-clock time keeps running while the
// game is paused, in hit-stop or in photo mode, and it makes two pictures of
// the same game state differ. This clock moves only when the game loop steps
// it, so every pulse, spin and shimmer stops together with the world.
//
// Node-safe: the server loads the entity and DLC files that import this, never
// draws, and never moves the clock.

let _now  = Date.now();
let _prev = _now;   // before the latest step
let _alpha = 1;     // drawn moment between _prev (0) and _now (1)

/** Milliseconds, for animation in draw code. Drop-in for Date.now(). */
export function viewNow() { return _prev + (_now - _prev) * _alpha; }

/** One simulation step (game loop only). `ms` = 0 while the world is frozen. */
export function advanceViewClock(ms) { _prev = _now; _now += ms; }

/** Where between the last two steps the next draw happens. */
export function setViewAlpha(alpha) { _alpha = alpha; }

/** Set the clock (capture tool: every shot starts at the same time). */
export function setViewClock(ms) { _prev = _now = ms; _alpha = 1; }
