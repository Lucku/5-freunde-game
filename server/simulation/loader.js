'use strict';

/**
 * server/simulation/loader.js
 *
 * Loads real game-class files into the Node.js global scope.
 * Must be require()'d exactly ONCE (at server startup, before any GameSession
 * is created).  Subsequent require() calls are no-ops due to Node module cache.
 *
 * Strategy:
 *   - Class files (Player, Enemy, Arena, entities) now have UMD footers and are
 *     loaded with regular require(); their exports are assigned to globals.
 *   - DLC registration files do window.HERO_LOGIC[type] = {...} — with
 *     global.window = global these writes land in global.HERO_LOGIC.
 *   - Constants come from server/simulation/constants.js (Node-safe), never
 *     from the browser-only Constants.js.
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../');

function g(relPath) {
    return require(path.join(ROOT, relPath));
}

// `require()`-of-ESM (Node 22.12+, native in Node 24) returns the module
// namespace object: `{ __esModule: true, default: Cls, Cls, ... }`. Entity
// files (Player.js, Enemy.js, etc.) now export their class as both `default`
// and a named export. This helper unwraps the class for `global.X` assignment.
function loadClass(relPath, namedExport) {
    const m = require(path.join(ROOT, relPath));
    if (m && m.__esModule) {
        return (namedExport && m[namedExport]) || m.default;
    }
    return m; // legacy CommonJS file (DLCs, shared/world.js)
}

// ── 1. Window / browser shim ──────────────────────────────────────────────────
global.window   = global;
// Camera.js + others call `window.addEventListener`/`document.addEventListener`
// at module-load to bind keyboard / gamepad input. Server stubs them as no-ops
// — the simulation drives input via `gs.applyInput(...)`, not events.
global.window.addEventListener    = () => {};
global.window.removeEventListener = () => {};
global.canvas   = { width: 3000, height: 3000, getContext: () => _noopCtx };
// No-op canvas context: DLC heroes mix rendering into update(); swallow all
// canvas calls. The Proxy returns itself for every property access so chained
// dereferences (ctx.canvas.width) and method calls (ctx.save()) keep working.
// Symbol.toPrimitive is special-cased so arithmetic (`screenW / 2`) coerces to
// a number; without this, divisions on accidentally-fetched stub objects throw
// `Cannot convert object to primitive value`.
const _noopCtx = new Proxy(function () {}, {
    get(_target, prop) {
        if (prop === Symbol.toPrimitive) return (hint) => (hint === 'string' ? '' : 0);
        if (prop === 'valueOf')          return () => 0;
        if (prop === 'toString')         return () => '';
        return _noopCtx;
    },
    apply: ()  => _noopCtx,
    set:   ()  => true,
});
global.ctx = _noopCtx;
global.document = {
    getElementById: () => ({
        innerText: '', style: {}, innerHTML: '', src: '',
        addEventListener: () => {},
        classList: { add: () => {}, remove: () => {} },
    }),
};
global.Image = class { set src(_) {} };
// Audio constructor stub — AudioManager uses `new Audio(path)` for SFX preload.
// Server never plays audio so all methods are no-ops.
global.Audio = class {
    constructor(_src) {}
    play() { return Promise.resolve(); }
    pause() {}
    load() {}
    cloneNode() { return new global.Audio(); }
    addEventListener() {}
    removeEventListener() {}
    get currentTime() { return 0; }
    set currentTime(_) {}
    get duration() { return 0; }
    get paused() { return true; }
    get volume() { return 0; }
    set volume(_) {}
    get muted() { return true; }
    set muted(_) {}
    get loop() { return false; }
    set loop(_) {}
    get readyState() { return 4; }
    get error() { return null; }
};

// localStorage / sessionStorage shims so Config.js, SaveManager, etc. can
// `getItem`/`setItem` without crashing. In-memory map per process — survives
// across require() calls but doesn't persist across server restarts (server
// gameplay doesn't need persistence; renderer paths are unreachable here).
const _makeStorage = () => {
    const data = new Map();
    return {
        getItem: (k) => data.has(k) ? data.get(k) : null,
        setItem: (k, v) => data.set(k, String(v)),
        removeItem: (k) => data.delete(k),
        clear: () => data.clear(),
        get length() { return data.size; },
        key: (i) => [...data.keys()][i] ?? null,
    };
};
global.localStorage   = _makeStorage();
global.sessionStorage = _makeStorage();

// ── 2. Game constants (Node-safe server constants, not browser Constants.js) ──
const {
    BASE_HERO_STATS, UPGRADE_POOL,
    ARENA_WIDTH, ARENA_HEIGHT,
} = require('./constants');

global.BASE_HERO_STATS = BASE_HERO_STATS;
global.UPGRADE_POOL    = UPGRADE_POOL;
global.ARENA_WIDTH     = ARENA_WIDTH;
global.ARENA_HEIGHT    = ARENA_HEIGHT;

// CHAOS_EFFECTS / ELITE_TYPES / ACHIEVEMENTS / COLLECTOR_CARDS are the real
// tables: requiring ./constants ran Constants.js, whose window shim put them
// on `global`. (Empty stubs here used to overwrite them: no chaos gold bonus,
// and from wave 16 every elite roll threw `undefined.id` inside the tick.)

// ── 3. Per-session game-state globals (stubs; synced from world each tick) ────
// Player constructor reads these globals — they're overwritten before each
// new Player() call via the global.canvas dimension fix above.

// saveData: Proxy returns default hero save-data for unknown hero types so that
// getHeroStats() never crashes on prestige/unlocked access.
global.saveData = new Proxy({
    metaUpgrades: { greed: 0, health: 0, power: 0, swift: 0, defense: 0, wisdom: 0 },
    chaos: { active: [] },
    global: { unlockedAchievements: [], totalDamage: 0 },
    collection: [],
    story: { enabled: false },
    altar: { active: [] },
}, {
    get(target, prop) {
        if (prop in target) return target[prop];
        return { prestige: 0, unlocked: 0 }; // default hero data for any type
    },
});

global.player           = null;
global.player2          = null;
global.wave             = 1;
global.frame            = 0;
global.arena            = { width: ARENA_WIDTH, height: ARENA_HEIGHT, camera: { x: 0, y: 0 }, checkCollision: () => false, update: () => {}, applyToPlayer: () => {} };
global.enemies          = [];
global.projectiles      = [];
global.particles        = [];
global.floatingTexts    = [];
// goldDrops removed in — now lives on runState as typed arrays.
// companions removed in — now lives on runState as typed arrays.
// memoryShards removed in — now lives on runState as typed arrays.
global.meleeAttacks     = [];
// powerUps removed in — now lives on runState as typed arrays.
global.keys             = null;
global.mouse            = null;
global.bossActive       = false;
global.isLevelingUp     = false;
global.isShopping       = false;
global.gamePaused       = false;
global.isCoopMode       = true;
global.isAICompanionMode = false;
global.isEvilMode       = false;
global.isOnlineHost     = false;
global.isChaosShuffleMode = false;
global.isTutorialMode   = false;
global.isPlayerDying    = false;
global.isDailyMode      = false;
global.isWeeklyMode     = false;
global.isVersusMode     = false;
global.activeMutators   = [];
global.forcedEnemyType  = null;
// The active session's story objective (enemies read the bare name: sapling
// damage, untouchable hits) — like the browser's window getter onto runState.
Object.defineProperty(global, 'currentObjective', {
    get: () => (global.runState ? global.runState.currentObjective : null),
    set: (v) => { if (global.runState) global.runState.currentObjective = v; },
    configurable: true,
});
global.currentWeather   = null;
global.currentRunStats  = {
    missilesFired: 0, meleeHits: 0, damageDealt: 0,
    damageTaken: 0, goldCollected: 0, enemiesKilled: 0,
    maxCombo: 0, _noHitBaseline: 0,
};
global.audioManager     = undefined; // undefined → `typeof audioManager !== 'undefined'` is false

// ── 4. Stub functions ─────────────────────────────────────────────────────────
global.createExplosion   = () => {};
global.showNotification  = () => {};
global.getDecoyTarget    = () => null;
// getBiomeEnemyType: see section 8b.
// getCoopTarget / getCollectionBonuses are defined once, in the stub block
// further down — a duplicate here was silently overridden by it.
global.isChaosActive     = () => false;
global.checkChaosEvent   = () => {};
global.triggerImpact     = () => {};
global.togglePause       = () => {};
global.triggerStory      = () => {};
global._stopWeather      = () => {};
global.EvilMode          = { getXpMultiplier: () => 1 };
global.TutorialMode      = null;
global.HERO_LOGIC        = {};
global.ENEMY_LOGIC       = {};
global.BIOME_LOGIC       = {};


// Real skill tree (shared pure module) — online players' stats are computed
// here from their uploaded progression and must match the client's exactly.
global.generateHeroSkillTree = require('../../core/skillTree.js').generateHeroSkillTree;

// Stub level-up UI so Player.levelUp() doesn't crash on server
global.levelUpUI         = null;
global.spawnLevelUpAura  = () => {};

// HumanController stub — Player constructor calls new HumanController(0) for non-CPU players.
// Server always passes isCPU=true so this is only a safety net.
global.HumanController = class {
    constructor() { this.gamepadIndex = 0; }
    getInput() {
        return { x: 0, y: 0, aimAngle: 0, usingGamepad: false,
                 shoot: false, melee: false, dash: false, special: false, pause: false };
    }
};

// ── 5. Load shared World class ────────────────────────────────────────────────
global.World = loadClass('shared/world', 'World');

// ── 6. Load entity classes (ESM since 2026-05-11; unwrap default export) ─────
global.Projectile   = loadClass('Entities/Projectile',   'Projectile');
global.FloatingText = loadClass('Entities/FloatingText', 'FloatingText');
// GoldDrop class removed in — see core/systems/goldDropSystem.js.
global.Particle     = loadClass('Entities/Particle',     'Particle');
global.MeleeSwipe   = loadClass('Entities/MeleeSwipe',   'MeleeSwipe');

// ── 7. Load core game classes ─────────────────────────────────────────────────
// Player.js defines window.getHeroStats at the bottom — with global.window = global
// this becomes global.getHeroStats, which is required by the Player constructor.
global.Player = loadClass('Player', 'Player');
global.Enemy  = loadClass('Enemy',  'Enemy');
global.Boss   = loadClass('Boss',   'Boss');
global.Arena  = loadClass('Arena',  'Arena');

// ── 8. Load DLC HERO_LOGIC registries ─────────────────────────────────────────
// These files do:  window.HERO_LOGIC[type] = { ... }
// With global.window = global, they write to global.HERO_LOGIC.
// They also self-register BASE_HERO_STATS entries where needed (e.g. VoidHero.js).
g('EvilHeroes');
g('dlc/symphony_of_sickness/PoisonHero');
g('dlc/symphony_of_sickness/SoundHero');
g('dlc/waker_of_winds/AirHero');
g('dlc/faith_of_fortune/ChanceHero');
g('dlc/faith_of_fortune/SpiritHero');
g('dlc/champions_of_chaos/VoidHero');
g('dlc/champions_of_chaos/GravityHero');
g('dlc/tournament_of_thunder/LightningHero');
g('dlc/echos_of_eternity/LoveHero');
g('dlc/rise_of_the_rock/EarthHero');
g('dlc/echos_of_eternity/TimeHero');
g('dlc/disciples_of_deception/PsychoHero');
g('dlc/disciples_of_deception/MirrorHero');
g('dlc/disciples_of_deception/SmokeHero');
g('dlc/radiance_of_ruin/LightHero');
g('dlc/radiance_of_ruin/ThornHero');
g('dlc/radiance_of_ruin/DreamHero');

// Files that expose via window.XxxHero but don't self-register to HERO_LOGIC
// (their DLC index.js does that in the browser — we do it here instead).
if (global.LoveHero)      global.HERO_LOGIC['love']      = global.LoveHero;
if (global.EarthHero)     global.HERO_LOGIC['earth']     = global.EarthHero;
if (global.TimeHero)      global.HERO_LOGIC['time']      = global.TimeHero;
// LightningHero.js sets window.LightningHero but then overwrites HERO_LOGIC['lightning']
// with only { applyUpgrade }; restore the full class so Player.init() finds init().
if (global.LightningHero) global.HERO_LOGIC['lightning'] = global.LightningHero;

// ── 8b. The packs' tables: hero stats, achievements, cards, altar runes ──────
// The packs add these to the shared tables in their index.js. A hand-kept copy
// of the hero stats missed changes (online, Spirit dealt less than half its
// damage). Without the other tables the server dropped every achievement and
// card bonus of a pack from an uploaded loadout, and could not tell a real rune
// id from an invented one. Nothing else of a pack may start here: its timers
// wait for a page, and its bosses are not simulated online yet.
{
    const { setInterval: realSetInterval, _DLC_BOSS_REGISTRY: bosses } = global;
    const realLog = console.log;
    global.setInterval = () => 0;
    console.log = () => {};
    try {
        const dlcDir = path.join(ROOT, 'dlc');
        for (const name of fs.readdirSync(dlcDir)) {
            if (fs.existsSync(path.join(dlcDir, name, 'index.js'))) g(`dlc/${name}/index`);
        }
        for (const pack of Object.values(global.DLC_REGISTRY)) {
            (pack.injectHero || pack.injectHeroes)?.call(pack);
            pack.injectAchievements?.();
            pack.injectCards?.();
            pack.injectAltar?.();
        }
    } finally {
        global.setInterval = realSetInterval;
        console.log = realLog;
        global._DLC_BOSS_REGISTRY = bosses;
    }
}
// Sound's and Poison's biome bring their own enemies, whether a wave plays in
// it or a ritual turned the arena.
const { biomeSpawn } = g('core/systems/ritual.js');
global.getBiomeEnemyType = () => biomeSpawn() ?? null;

// ── 9. Renderer helper stubs ──────────────────────────────────────────
// game.js exports _updateGameplayPre / _updateGameplayMid / _drawGameplayMid /
// _drawGameplayPost as the four pure halves of a frame. The server simulation
// drives the update halves via RendererBridge.js and never wants the draws.
// These no-ops let any future code path that calls the draw helpers (e.g. if
// the renderer is fully bridged in) early-return cleanly with no canvas work.
global._drawGameplayMid  = () => {};
global._drawGameplayPost = () => {};

// ── 10. Bare-name helper stubs reached by core/updateGameplay*.js leaf modules.
// The leaf modules read these via bare-name global lookup — renderer-side they
// resolve through `window.X = …` bridges set up in game.js. Server-side, no
// game.js means no bridges, so loader supplies no-op stubs. Functions that
// affect mutation paths the server actually cares about (`applyDamage`,
// `createExplosion`) are wired more thoroughly elsewhere (GameSession owns
// damage authority); the rest are visual / non-authoritative.
const _noop = () => {};
const _false = () => false;
// Boss cinematic helpers — true means "cinematic owns this frame, bail out".
// Story boss intro: the clients play it with their frame frozen, so the sim
// holds for its 150 frames too (the boss used to attack frozen players).
global._renderBossIntroCinematic   = () => {
    const rs = global.runState;
    if (!rs || !(rs.bossIntroTimer > 0)) return false;
    rs.bossIntroTimer--;
    return true;
};
// Boss death: count down the singleplayer cinematic's 3 s with the sim frozen
// (returning true = "cinematic owns this frame"), then go on to the next wave.
// Online has no Continue / Save & Quit screen (runs aren't saved). The stub
// used to return false, so the timer never moved, the wave never advanced and
// the next boss spawned the moment the last one died.
global._renderBossDeathCinematic   = () => {
    const rs = global.runState;
    if (!rs || !(rs.bossDeathTimer > 0)) return false;
    rs.bossDeathTimer--;
    if (rs.bossDeathTimer === 0) global.advanceWave();
    return true;
};
global._renderBossChoiceScreen     = _false;
global._renderMinimap              = _noop;
// FX + camera-mode helpers — visual side effects only, server skips.
global.triggerHitStop              = _noop;
global.triggerImpact               = _noop;
global.triggerScreenShake          = _noop;
global.triggerVibration            = _noop;
global.applyScreenShake            = _noop;
global.isPhotoMode                 = _false;
global.isReducedMotion             = _false;
global.isChaosActive               = _false;
// Notifications + UI side-effects.
global.showNotification            = _noop;
global.updateRevivalMarkers        = _noop;
global.createDeathBurst            = _noop;
// Story / wave-flow helpers — server has its own wave manager so the leaf
// module's calls into these are advisory; no-ops are safe for smoke.
global.triggerStory                = _noop;
// Phase 3g — wave-flow stubs mutate runState. Called by the boss-death
// countdown above (and the leaf's workshop no-boss path). This is the shared
// half of singleplayer's advanceWave; GameSession._onWaveAdvanced does the
// rest (clear the field, revive, wait for the next arena, tell the clients).
global.advanceWave = function () {
    const rs = global.runState;
    if (!rs) return;
    rs.wave++;
    rs.enemiesKilledInWave = 0;
    rs.bossDeathTimer = 0;
    rs.bossActive = false;
};
global.notifyWaveAdvance           = _noop;
global.updateChaosObjective        = _noop;
global.checkChaosEvent             = _noop;
global.isStoryBossWave             = _false;
// Same kill target as singleplayer (Wave.js: 20 + 6 × wave). The stub here
// used the old 30 × wave curve.
global.isWaveCleared = require('../../Wave.js').isWaveCleared;
global.gameOver                    = _noop;
global.getDecoyTarget              = () => null;
// Enemy / boss targeting — mirrors game.js getCoopTarget: nearest LIVING
// player. (This line used to be a stub returning `{ x, y }` — the enemy's own
// position — which overrode the real helper above: atan2(0, 0) = 0, so every
// online enemy walked, and every shooter fired, straight to the right.)
global.getCoopTarget               = (x, y) => {
    const p1 = global._world?.player  ?? global.player;
    const p2 = global._world?.player2 ?? global.player2;
    if (!p2 || p2.isDead) return p1 || p2 || null;
    if (!p1 || p1.isDead) return p2;
    return Math.hypot(p1.x - x, p1.y - y) <= Math.hypot(p2.x - x, p2.y - y) ? p1 : p2;
};
global.getHeroTheme                = () => null;
// `applyDamage(target, dmg)` — server-side damage is owned by GameSession;
// the leaf-module fallback to bare `target.hp -= dmg` is acceptable for
// smoke and matches the renderer behaviour when applyDamage isn't bridged.
global.applyDamage                 = (target, dmg) => {
    if (target && typeof target.hp === 'number') target.hp -= dmg;
    return dmg;
};
global.createExplosion             = _noop;
global.recordPlayerDamage          = _noop;
// Collector-card bonuses per player: the cards that player uploaded with
// their loadout (GameSession `_save.collection`), through the same code as
// UI/Collection.js — `player` is the shooter for damage, the one hit for
// defense. Cached per player per frame like the client's (callers mutate the
// returned object within a frame, and must see the same thing they do).
const { computeCollectionBonuses: _computeCollectionBonuses } = require('../../core/collectionBonuses.js');
global.getPlayerCollection         = (player) => (player && player._save && player._save.collection) || [];
global.getCollectionBonuses        = (targetType, player) => {
    if (!player) return _computeCollectionBonuses([], targetType);
    let c = player._cardBonusCache;
    if (!c || c.frame !== global.frame) c = player._cardBonusCache = { frame: global.frame, byType: {} };
    if (c.byType[targetType] === undefined) {
        c.byType[targetType] = _computeCollectionBonuses(global.getPlayerCollection(player), targetType);
    }
    return c.byType[targetType];
};
global._recordPhase                = _noop;
global.bumpDamageSource            = _noop;
global.logUpgradePick              = _noop;
global.logKeyMoment                = _noop;
// Online net-sync globals — server is the authority; client interp fields
// stay at safe defaults.
global._onlineInterpBuf            = [];
global._onlineExtrapolateBuf       = _noop;
global._onlineRenderTime           = 0;
// Spatial hash globals — broad-phase collision optimization on the renderer
// ( leaf modules read these). Server skips the hash entirely; stubs
// return empty arrays for any `queryEnemiesNear` / `queryProjectilesNear`
// calls so the fall-back linear-scan path inside the helpers runs unhindered.
global._SPATIAL_HASH_MIN     = 30;
global._enemySpatialHash     = null;
global._projectileSpatialHash = null;
global._enemyHashActive      = false;
global._projectileHashActive = false;
// Hash is never built server-side. Fall back to the full live arrays —
// matches the renderer's `queryProjectilesNear` definition in game.js
// (`return (typeof projectiles !== 'undefined') ? projectiles : []`),
// so leaf-module collision passes see every live projectile / enemy.
global.queryEnemiesNear      = () => (typeof global.enemies     !== 'undefined' && global.enemies)     ? global.enemies     : [];
global.queryProjectilesNear  = () => (typeof global.projectiles !== 'undefined' && global.projectiles) ? global.projectiles : [];

// `audioManager` is per-session on the renderer; server stubs it once at
// module load so any bare-name `audioManager.play(...)` call inside leaf
// modules (collision hit-sound, damage SFX) becomes a no-op instead of
// crashing on undefined.
// Silent stand-in: data fields read by gameplay code have neutral values,
// and ANY method (play, playHeroExclamation, playCapped, register*, …) is a
// no-op, so a newly used audio call can never throw inside a server tick.
const _silentAudioData = { tracks: {}, sfxEnabled: false, musicEnabled: false };
global.silentAudioManager = new Proxy(_silentAudioData, {
    get: (t, k) => {
        if (k in t) return t[k];
        if (typeof k === 'symbol' || k === 'then') return undefined; // not a thenable / primitive
        return k === 'isStoryMode' ? () => false : () => {};
    },
});
global.audioManager = global.audioManager || global.silentAudioManager;
// Spawner helpers reached by core/updateGameplayMid.js boss-kill / wave-end paths.
global.spawnEnemy            = _noop;
global.spawnBoss             = _noop;
// `masksDroppedInWave` is a per-wave counter; ECS-fied in but
// the leaf module reads it bare. Init to 0.
global.masksDroppedInWave    = 0;
// Achievement + card-drop hooks reached by the kill-rewards branch in
// `core/updateGameplayMid.js:1241+`. Server-sim doesn't persist
// achievements / collector cards, so these are no-ops here.
global.checkAchievements     = _noop;
global.unlockAchievement     = _noop;
global.checkDrop             = _noop;
// Pickups that write the save (holy mask, card, memory shard) call
// saveGame(). The server has no save — undefined, it threw inside the tick
// every frame a player stood on a mask (no snapshots, bridge swaps leaked).
global.saveGame              = _noop;
// `window.DLC_STORY_ACHIEVEMENTS` — bare-name map read by `:1303`.
global.DLC_STORY_ACHIEVEMENTS = {};
global.window.DLC_STORY_ACHIEVEMENTS = global.DLC_STORY_ACHIEVEMENTS;
// World-events XP multiplier — `window.worldEvents.getXpMultiplier()` at
// `:1354`. Provide a stub that returns 1 (no multiplier).
global.window.worldEvents    = global.window.worldEvents || {
    getXpMultiplier: () => 1,
};
