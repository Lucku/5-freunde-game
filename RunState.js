// RunState.js — extracted from game.js (improvement phase D + ).
//
// Two distinct exports here:
//
//   1. createRunStats() — the per-run statistics object factory + helpers.
//      Canonical instance lives in game.js as `currentRunStats`.
//
//  2. createRunState() — NEW. Container schema for the
//      ~70 module-scope `let`/`var` globals in game.js that are run-scoped
//      (entity arrays, lifecycle scalars, mode flags, story/objective/weather,
//      combat/cinematic, players + revival). No fields are wired up yet —
//      this phase only lands the schema + factory so later phases can migrate
//      consumers one slice at a time without churning the type definition.
//
// Public surface (also mirrored on `window.RunState` for DLC use):
//   createRunStats({ startTime? })         — fresh stats object
//   resetRunStats(rs, { startTime? })      — mutate in place
//   bumpDamageSource(rs, src, n)           — pure version of game.js helper
//   logUpgradePick(rs, wave, sec, id, t)   — append timeline entry
//   logKeyMoment(rs, wave, sec, kind, lbl) — append timeline entry
//   createRunState()                       — fresh run-state container

export function createRunStats({ startTime = Date.now() } = {}) {
    return {
        missilesFired: 0,
        startTime,
        damageTaken:   0,
        damageDealt:   0,
        moneyGained:   0,
        moneySpent:    0,
        enemiesKilled: 0,
        bossesKilled:  0,
        maxCombo:      0,
        itemsBought:   0,
        // End-of-run breakdown buckets.
        upgradesPicked: [],   // [{ wave, timeSec, id, title }, ...]
        keyMoments:     [],   // [{ wave, timeSec, kind, label }, ...]
        damageBySource: {},   // 'melee'|'projectile'|'special'|'dot' → number
        // Speedrun splits — populated only when isSpeedrunMode. Pushed every 10
        // cleared waves and on THE_END so the final win-wave row always exists.
        splits:         [],   // [{ wave, timeSec }, ...]
    };
}

export function resetRunStats(rs, opts = {}) {
    const fresh = createRunStats(opts);
    for (const k of Object.keys(fresh)) rs[k] = fresh[k];
    return rs;
}

export function bumpDamageSource(rs, src, n) {
    if (!rs || !rs.damageBySource || !(n > 0)) return;
    rs.damageBySource[src] = (rs.damageBySource[src] || 0) + n;
}

export function logUpgradePick(rs, wave, timeSec, id, title) {
    if (!rs || !rs.upgradesPicked) return;
    rs.upgradesPicked.push({ wave, timeSec, id, title });
}

export function logKeyMoment(rs, wave, timeSec, kind, label) {
    if (!rs || !rs.keyMoments) return;
    rs.keyMoments.push({ wave, timeSec, kind, label });
}

// ECS systems init bridge. Each component-array system
// owns a per-runState `init<Entity>(rs)` that allocates typed arrays. The
// container calls them so a fresh `runState` has both legacy class-array
// fields (entity types not yet migrated) and ECS typed arrays for the
// migrated ones.
import { initPowerUps } from './core/systems/powerUpSystem.js';
import { initCardDrops } from './core/systems/cardDropSystem.js';
import { initParticles } from './core/systems/particleSystem.js';
import { initFloatingTexts } from './core/systems/floatingTextSystem.js';
import { initMemoryShards } from './core/systems/memoryShardSystem.js';
import { initGoldDrops } from './core/systems/goldDropSystem.js';
import { initHolyMasks } from './core/systems/holyMaskSystem.js';
import { initCompanions } from './core/systems/companionSystem.js';
import { initProjectiles } from './core/systems/projectileSystem.js';
import { initEnemies } from './core/systems/enemySystem.js';

// ───────────────────────────────────────────────────────────────────────────
// RunState container schema.
//
// The fields below mirror the run-scoped module-scope globals currently in
// game.js. Later phases (.2 – .7) migrate consumers slice-by-slice. The
// per-phase mapping lives in tasks/active-work.md.
//
// IMPORTANT — defaults must match game.js's initial values byte-for-byte so a
// later phase can flip `let foo = X` into `runState.foo` without behavior
// drift. Entity arrays are fresh `[]` per call so each session gets its own.
// ───────────────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} RunState
 *
 * Phase 2 — entity arrays (mutated in place by spawners + entity loops):
 * @property {Array} particles
 * @property {Array} floatingTexts
 * @property {Array} meleeAttacks
 * @property {Array} cardDrops
 * (`powerUps` migrated to ECS typed arrays.
 *  core/systems/powerUpSystem.js.)
 * (`cardDrops` migrated to ECS typed arrays.
 *  core/systems/cardDropSystem.js.)
 * (`particles` migrated to ECS typed arrays + palette
 *  interning. See core/systems/particleSystem.js.)
 * (`floatingTexts` migrated to ECS typed arrays + palette
 *  interning + string side-table. See core/systems/floatingTextSystem.js.)
 * (`memoryShards` migrated to ECS typed arrays + palette
 *  interning + heroType side-table. See core/systems/memoryShardSystem.js.)
 * (`goldDrops` migrated to ECS typed arrays.
 *  core/systems/goldDropSystem.js.)
 * (`holyMasks` migrated to ECS typed arrays.
 *  core/systems/holyMaskSystem.js.)
 * (`companions` migrated to ECS typed arrays + AI tick.
 *  See core/systems/companionSystem.js.)
 * (`projectiles` migrated to ECS typed arrays + hybrid
 *  hook layout. See core/systems/projectileSystem.js + compat shim in
 *  Entities/Projectile.js.)
 * (`enemies` migrated to ECS typed arrays + slot proxy
 *  via Enemy.js compat-ctor pattern. Mixed-storage sentinel iterates
 *  ECS Enemy slots + Boss class instances side-by-side.)
 *
 * Phase 3 — run-lifecycle scalars:
 * @property {number}  wave
 * @property {number}  score
 * @property {number}  frame
 * @property {boolean} gameRunning
 * @property {boolean} gamePaused
 * @property {boolean} isLevelingUp
 * @property {boolean} isShopping
 * @property {boolean} bossActive
 * @property {number}  enemiesKilledInWave
 * @property {number}  coopZoom
 * @property {number}  _hitStopFrames
 *
 * Phase 4 — mode flags (isPhotoMode stays Camera-owned, not migrating):
 * @property {boolean} isCoopMode
 * @property {boolean} isAICompanionMode
 * @property {boolean} isEvilMode
 * @property {boolean} isDailyMode
 * @property {boolean} isWeeklyMode
 * @property {boolean} isTutorialMode
 * @property {boolean} isOnlineMode
 * @property {boolean} isOnlineHost
 * @property {boolean} isOnlineGuest
 * @property {boolean} isVersusMode
 * @property {boolean} isWorkshopMode
 * @property {boolean} isTestingMode
 * @property {boolean} isChaosShuffleMode
 * @property {boolean} isSpeedrunMode
 *
 * Phase 5 — story / objective / weather:
 * @property {Object|null} currentStoryEvent
 * @property {Object|null} currentObjective
 * @property {boolean}     isStoryOpen
 * @property {string}      currentBiomeType
 * @property {Object}      ritual           Sound's totems and Poison's infection (core/systems/ritual.js)
 * @property {string|null} currentWeather
 * @property {string|null} currentWeather2
 * @property {number}      weatherTimer
 * @property {number}      weatherDuration
 * @property {number}      weatherDuration2
 * @property {Array}       weatherParticles
 * @property {number}      _weatherFlash
 * @property {Array}       _weatherBolts
 * @property {Array}       activeMutators
 *
 * Phase 6 — combat / cinematic:
 * @property {number}  bossDeathTimer
 * @property {number}  bossIntroTimer
 * @property {string}  bossIntroName
 * @property {boolean} bossIntroSkippable
 * @property {number}  bossIntroCamStartX
 * @property {number}  bossIntroCamStartY
 * @property {number}  bossIntroCamTargetX
 * @property {number}  bossIntroCamTargetY
 * @property {boolean} _bossChoiceScreen
 * @property {number}  _bossChoiceFrame
 * @property {number}  _bossChoiceFocus
 * @property {Object}  _bossChoiceGpPrev
 * @property {boolean} isPlayerDying
 * @property {number}  playerDeathTimer
 * @property {number}  versusWinTimer       frames until a versus KO shows the victory screen
 *
 * Phase 7 — players + revival + stats:
 * @property {Object|null} player
 * @property {Object|null} player2
 * @property {Object|null} p1RevivalMarker
 * @property {Object|null} p2RevivalMarker
 * @property {Object}      currentRunStats
 */

/** Sound's totems, Poison's infection and the biome they turned the run into (core/systems/ritual.js). */
export const createRitual = () => ({ biome: null, turnedWave: null, wave: null, totems: [], infected: 0, needed: 0 });

/**
 * Fresh per-session run-state container.
 *
 * Phase 1 lands the schema only — no consumer reads or writes through
 * this object yet. Subsequent phases migrate one field group at a time.
 *
 * @returns {RunState}
 */
export function createRunState() {
    const rs = {
        // Phase 2 — entity arrays.
        // PowerUp migrated to ECS in — see initPowerUps below.
        // CardDrop migrated to ECS in — see initCardDrops below.
        // Particle migrated to ECS in — see initParticles below.
        //   (Entities/Particle.js stays as a compat shim for the ~115 existing
        //    `Particle.acquire` callers; they route to spawnParticle via a
        //    ParticleSlot proxy.)
        // FloatingText migrated to ECS in — see initFloatingTexts
        // below. Same compat-shim pattern as Particle.
        // Projectile migrated to ECS in — see initProjectiles
        // below. Compat shim in Entities/Projectile.js.
        // Enemy migrated to ECS in — see initEnemies +
        // mixed-storage sentinel in Enemy.js.
        meleeAttacks:    [],

        // Phase 3 — run-lifecycle scalars.
        wave:                1,
        score:               0,
        frame:               0,
        gameRunning:         false,
        gamePaused:          false,
        isLevelingUp:        false,
        isShopping:          false,
        bossActive:          false,
        enemiesKilledInWave: 0,
        coopZoom:            1.0,
        _hitStopFrames:      0,
        statusStep:          0,  // steps seen by core/systems/statusEffects.js
        statusArcs:          [], // its lightning arcs, drawn for a few frames

        // Phase 3 — deterministic RNG. Default fallback to `Math.random` so
        // the renderer's existing behaviour is unchanged when no seed is
        // installed. Server-sim re-points `rs.rng` to a `mulberry32` instance
        // in `GameSession._resetEcsState()` for per-session reproducibility.
        // Leaf-module spawn code at `core/updateGameplayPre.js:477-588`
        // reads `runState.rng()` instead of `Math.random()` so seeded
        // sessions roll identical spawns / mutator events / drop rolls.
        rng: Math.random,

        // Phase 4 — mode flags.
        isCoopMode:         false,
        isAICompanionMode:  false,
        isEvilMode:         false,
        isDailyMode:        false,
        isWeeklyMode:       false,
        isTutorialMode:     false,
        isOnlineMode:       false,
        isOnlineHost:       false,
        isOnlineGuest:      false,
        isVersusMode:       false,
        isWorkshopMode:     false,
        isTestingMode:      false,
        isChaosShuffleMode: false,
        isSpeedrunMode:     false,

        // Phase 5 — story / objective / weather.
        currentStoryEvent: null,
        currentObjective:  null,
        isStoryOpen:       false,
        currentBiomeType:  'fire',
        ritual:            createRitual(),
        currentWeather:    null,
        currentWeather2:   null,
        weatherTimer:      3600,
        weatherDuration:   0,
        weatherDuration2:  0,
        weatherParticles:  [],
        _weatherFlash:     0,
        _weatherBolts:     [],
        activeMutators:    [],

        // Phase 6 — combat / cinematic.
        bossDeathTimer:      0,
        bossIntroTimer:      0,
        bossIntroName:       '',
        bossIntroSkippable:  false,
        bossIntroCamStartX:  0,
        bossIntroCamStartY:  0,
        bossIntroCamTargetX: 0,
        bossIntroCamTargetY: 0,
        _bossChoiceScreen:   false,
        _bossChoiceFrame:    0,
        _bossChoiceFocus:    0,
        _bossChoiceGpPrev:   {},
        isPlayerDying:       false,
        playerDeathTimer:    0,
        versusWinTimer:      0,

        // Phase 7 — players + revival + stats.
        player:          null,
        player2:         null,
        p1RevivalMarker: null,
        p2RevivalMarker: null,
        currentRunStats: createRunStats({ startTime: 0 }),
    };

    // ECS system inits — see tasks/ecs-design.md.
    initPowerUps(rs);
    initCardDrops(rs);
    initParticles(rs);
    initFloatingTexts(rs);
    initMemoryShards(rs);
    initGoldDrops(rs);
    initHolyMasks(rs);
    initCompanions(rs);
    initProjectiles(rs);
    // Skeleton — typed-array storage allocated, no
    // consumers wired yet. Enemy class still owns instances; ECS
    // storage migrates in 5.11b.
    initEnemies(rs);

    return rs;
}

// Singleton instance. game.js no longer owns the canonical
// `runState`; leaf modules `import { runState } from './RunState.js'` to read
// run-scoped state without coupling to game.js's module scope. The renderer
// + DLC also see it via `window.runState` (set below) for bare-name access.
//
// (step 4, post step-3 server-sim arc) — per-session indirection. The
// renderer uses a single `runState` per process; the server runs multiple
// `GameSession` instances concurrently and each needs its own state. The
// exported `runState` is now a Proxy that forwards every read/write to
// whichever object `_activeState` points at. Server-side `bridge.runUpdate`
// (via `GameSession._tick`) sets the active state to the session's own
// `createRunState()` instance for the duration of the tick, then restores
// the previous active state. Renderer-side: `_activeState` stays pointed
// at the default singleton — `import { runState }` reads behave identically
// to pre-Proxy. Performance: Proxy.get adds one indirection per access.
// Per-tick hot loops (`runState.enemyCount`, typed-array index reads) take
// the hit once per attribute access; V8 caches the Proxy handler so cost
// is small in steady state.
let _activeState = createRunState();
export function setActiveRunState(rs) {
    const prev = _activeState;
    _activeState = rs;
    return prev;
}
export const runState = new Proxy({}, {
    get(_t, prop) { return _activeState[prop]; },
    set(_t, prop, val) { _activeState[prop] = val; return true; },
    has(_t, prop) { return prop in _activeState; },
    ownKeys() { return Reflect.ownKeys(_activeState); },
    getOwnPropertyDescriptor(_t, prop) { return Object.getOwnPropertyDescriptor(_activeState, prop); },
    deleteProperty(_t, prop) { return delete _activeState[prop]; },
});
if (typeof window !== 'undefined') window.runState = runState;

// Players an area hazard (lava, acid fog, exploders, slams, …) can hit: P1,
// plus a living second player simulated on this machine — the local co-op /
// AI companion / versus P2, or the online guest on the server. Hazards used to
// target `runState.player` only, so P2 and the online guest were immune. The
// online partner ghost on a client is skipped: the server applies its hazards.
export function hazardTargets(rs = runState) {
    const p2 = rs.player2;
    return (p2 && !p2._ghost && !p2.isDead) ? [rs.player, p2] : [rs.player];
}

if (typeof window !== 'undefined') {
    window.RunState = {
        createRunStats, resetRunStats, bumpDamageSource,
        logUpgradePick, logKeyMoment,
        createRunState,
    };
}
