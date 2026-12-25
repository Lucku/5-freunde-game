# Architecture

Map of how the codebase fits together, written for someone touching it for the first time. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first for setup.

## High-level shape

```
┌──────────────────────────┐    ┌────────────────────────────┐
│   Browser / Electron     │    │   Node server/             │
│   renderer process       │    │   (online co-op only)      │
│                          │ WS │                            │
│   game.html  → game.js   │◄──►│   server.js                │
│   ├── Entities/          │    │   ├── simulation/          │
│   ├── Managers/          │    │   │   (reuses Player/Enemy │
│   ├── UI/                │    │   │    via loader.js)      │
│   └── dlc/…              │    │   └── SQLite users.db      │
└──────────────────────────┘    └────────────────────────────┘
```

- **Client**: vanilla JS + HTML5 Canvas, packaged via Electron. Single-player and local co-op work fully offline.
- **Server**: Node + `ws` + SQLite. Only needed for online co-op, cloud saves, and leaderboards. Same `Player` / `Enemy` / `Arena` code runs on both sides via `server/simulation/loader.js`.

## Build pipeline

Vite 8 bundles ESM-converted modules. Classic-script files (`<script src>` without `type="module"`) are copied as-is into `dist/` by a small custom plugin in [`vite.config.mjs`](vite.config.mjs). The migration is **partial** — see [`tasks/improvements-2026-05-10.md`](tasks/improvements-2026-05-10.md) #2 for status.

- **Dev**: `npm run dev:electron` → Vite serves at `:5173`, Electron loads it. Hot reload free.
- **Prod**: `npm run build` produces `dist/`. Electron then loads `dist/game.html`.

## Module-by-module

### `game.js` (≈ 7000 lines)

The orchestrator. Holds ~539 module-scope globals (wave, score, enemies, projectiles, particles, …). Updates entities, draws the world, renders HUD overlays, handles input, manages UI state transitions.

[`GameLoop.js`](GameLoop.js) calls `stepFrame()` 60 times per second and `renderFrame(alpha)` once per display refresh. Rules that follow from that split (checked by the lint rules `no-render-in-sim` and `no-sim-in-draw`):
- **Update code draws nothing**: the next draw pass clears it before anyone sees it. Heroes draw their effects in `player.customDraw`, calling `player.drawBody()` for the normal figure.
- **Draw code changes nothing**: no counters, no `runState.rng`. For animation it reads `viewNow()` ([`core/viewClock.js`](core/viewClock.js)), which stops in pause, hit-stop and photo mode; `Date.now()` does not.
- **Between two steps** [`core/interpolation.js`](core/interpolation.js) moves everything to its in-between position for the length of one draw. On 60 Hz displays it does nothing.
- **Weather rules** (drag, strikes, damage) are in `core/updateGameplayPre.js`, its look in [`core/weatherVisuals.js`](core/weatherVisuals.js), which the server never runs.

### `render/`: the GPU renderer

The game is moving from Canvas 2D to WebGL 2 step by step (plan: [`tasks/graphics-overhaul.md`](tasks/graphics-overhaul.md)). Until everything is ported, the page's canvas is where a frame comes together:

1. `_drawGameplayMid(gpu)` draws the world in its fixed order. Unported art uses `ctx`. Ported entities call `gpu.gold(runState)`, `gpu.enemies(runState)` and `gpu.effects(runState)`: the GPU draws them as one batch, which is blended into the canvas right there, so order and blend modes stay exact.
2. `gpu.light(runState)` ends the world. The canvas is uploaded as the unlit picture, lit, and cleared. **Everything drawn after it is HUD**: neither lit nor graded, and put on top in the last pass. Boss intro and death make the same cut and light only the arena and the boss.
3. `_present()` in `game.js` is the only place that decides which canvas is on top. The renderer adds bloom, tonemap, colour mood and vignette, lays the HUD on top and enlarges the result to the window. With lighting off it runs the older post pass instead.
4. Without WebGL 2, with the option off, or while the GPU context is lost, `gpu` is `null`: everything is drawn with Canvas 2D and [`core/postProcess.js`](core/postProcess.js) shows it.

| File | Job |
|---|---|
| [`core/view.js`](core/view.js) | View units (what gameplay sees), pixels and CSS pixels; `screenToWorld` for the mouse. Node-safe. |
| [`render/index.js`](render/index.js) | Frame, warm-up while loading, fallback |
| [`render/gl.js`](render/gl.js) | Context, state cache, programs, textures, targets, GPU timer |
| [`render/sprites.js`](render/sprites.js), [`render/atlas.js`](render/atlas.js) | Instanced sprites straight from the `runState` arrays; pictures baked once with Canvas 2D |
| [`render/layers.js`](render/layers.js) | Lets Canvas 2D code draw in view units at any resolution |
| [`render/scaler.js`](render/scaler.js) | Automatic render scale |
| [`render/lighting.js`](render/lighting.js) | The lit world: relief, shadows, lights, fog, distortion, bloom, grade; what each level leaves out |
| [`render/scene.js`](render/scene.js) | Reads `runState` each frame: what stands on the ground, what shines, what bends the air |
| [`render/forms.js`](render/forms.js), [`render/art.js`](render/art.js) | The form sheet: the shape of everything that stands. Fixed cells are painted once, live cells every frame by the entity's own draw code |
| [`render/lights.js`](render/lights.js) | Light pool, priorities, short flashes |
| [`render/looks.js`](render/looks.js) | Light and colour mood of every biome and weather |
| [`render/level.js`](render/level.js), [`render/benchmark.js`](render/benchmark.js) | Automatic lighting level; `--benchmark` |
| [`render/viewer.js`](render/viewer.js), [`render/stage.js`](render/stage.js) | Forge viewer (`--forge`); the empty stage it shares with the benchmark |
| [`render/forge.js`](render/forge.js), [`render/parts/`](render/parts/materials.js) | New art: parts of characters and props as data (rounded shapes, height, material), sculpted once on the GPU |
| [`render/rigs.js`](render/rigs.js) | Follows every character (gait, wind-up, hits), places its parts; pieces of the fallen |
| [`render/poses/`](render/poses/enemies.js) | How each enemy, boss and hero is put together and moves; crests of elites and states in `extras.js` |
| [`render/ground.js`](render/ground.js), [`render/quads.js`](render/quads.js) | Floors with a material: plates, zones, traps, edge, blocks, marks, props |
| [`render/floors.js`](render/floors.js), [`render/shaders/biomes/`](render/shaders/biomes/volcano.glsl) | Which floor a biome has; one file with ground, edge and blocks for each |
| [`render/weather.js`](render/weather.js) | Weather in the lit world: particles, and what lies on the ground |
| [`render/effects.js`](render/effects.js), [`render/particles.js`](render/particles.js) | What shines: shots, blades, danger marks, blasts; 20,000 particles moved by the vertex shader |
| [`render/slice.js`](render/slice.js) | `--slice`: a fixed fight in the new look |
| [`UI/Hud.js`](UI/Hud.js), [`hud.css`](hud.css) | The HUD (DOM, on top of the picture) |
| [`core/systems/enemyArt.js`](core/systems/enemyArt.js) | Look of the standard enemies, for both renderers. Node-safe. |

**How a drawing gets its relief.** `scene.js` puts each thing on the ground as a *form*: place, size, angle and a cell of the form sheet. The `emboss` shader turns the cell into slope, height, gloss and glow, either from the silhouette and brightness of the drawing or from a painted height map (red = height, green = gloss, blue = glow). `formshade` draws the shadow from the same cell. So new art is lit without extra work; a painted height map in `art.js` makes it better.

**New art (Phase 4, look in [`ART.md`](ART.md)).** It is used while the GPU renderer and lighting are on (`modern()` in `render/index.js`); otherwise, and for everything not ported yet, the Canvas 2D art stays. The drawing code asks: `gpu.ground(arena)`, `gpu.blocks(arena)`, `gpu.hasBody(enemy)`, `gpu.hero(runState, player)`, `gpu.showsShot(…)`. A `false` means "paint it yourself".

- **A character** is a set of parts in `render/parts/` plus a pose in `render/poses/`. The forge sculpts a part when it is first drawn. Its sheet holds what is in play: when it is full, a part is missing for one frame and `tidy()` starts the sheet over. Rigs keep what they need for the motion (gait, springs, wind-up) themselves, on the view clock. They never write to the entity.
- **Enemies come from two places.** In singleplayer they are slots of the entity table (`rigs.enemy(rs, i)`). Online every enemy is a plain object in `runState.bossInstances` with `isBoss: false` (`rigs.body(rs, e)`). Both end in the same function. A pose may only read what snapshots carry; wind-ups travel as `wu`, the last 30 steps of a cooldown (`attackIn` says which one counts).
- **A boss** has a `body` and, for what surrounds it in the world, `around`: strikes, rings, lasers, echoes. Its canvas drawing does not run while it has a body.
- **A floor** is one GLSL file with four functions: `ground`, `beyond` (outside the arena), `top` and `wall` (blocks). `floor.frag` and `block.frag` are the frame around it, compiled once for colour and once for relief. A biome without an entry in `render/floors.js` keeps its Canvas 2D ground. Zones and traps lie on top of any floor, so custom maps can mix them. `gpu.paints(thing)` says which of them the renderer draws.
  - **What a floor knows of its rules** comes from the biome's `BIOME_LOGIC` object, read only: `mood` (four numbers for the shader, such as wind or gravity), `things` (what the rules put on the floor, such as a sanctuary) and `dangers` (warnings, drawn by `render/effects.js`). Online, what the server decides reaches these fields through the biome's `netState`.
  - **Zones** are in two sets of shaders, `base` and `dlc` ([`render/shaders/zones/`](render/shaders/zones/base.glsl)). `ZONES` names the set, the kind and, for round zones, the list in the rules that says where they work.
  - **`drawSigns(ctx, arena)` of a DLC biome** is the part of its `draw` that players need to see. It runs instead of `draw` while the renderer draws the floor.
  - **Floors of the base game compile behind the loading ring, those of the DLCs afterwards**, one shader at a time (`later` in `addProgram`, `compileNext`). A floor that is needed sooner compiles at once.
- **A change of biome** between two waves is one picture of the old world and one of the new, joined along a moving front (`startFront`, `drawFront` in `render/index.js`).
- **Effects are light**, drawn into the lit picture before bloom, so they lie over everything. That is why a blast on a hero's own spot opens in the middle. The simulation asks for one with `globalThis.gameEffects?.blast(…)`; it does not exist on the server.

Rules:
- **`canvas.width` and `canvas.height` are view units.** Never use `window.innerWidth` for drawing, and never `getImageData` on the game canvas (use `window.snapshotFrame()`).
- **Code that runs on the server must not import `render/`.** `core/drawGameplayMid.js` gets the renderer as a parameter for that reason.
- **`shadowBlur` does nothing while the lit world is drawn.** It is slow, and light and bloom replace it. It works in the HUD and in the fallback. Art that needs a glow gets a light in `render/scene.js`.
- **A flash of light:** `globalThis.gameLights?.add({ x, y, color, radius, intensity, ttl })`, a ring in the air: `gameLights?.wave({ x, y, radius })`. The `?.` matters: neither exists on the server. Lights that follow an entity belong in `render/scene.js`.
- **What the player cannot see must not get a light or a shape** (`_netHidden`, burrowed, nearly transparent enemies), or the light gives it away.
- **`draw()` of a hero, boss or DLC enemy runs twice per frame**, once for the picture and once for its shape. It must not count or change anything. On the form sheet, `shadowBlur` and light added with `lighter` or `screen` do not count as shape, and drawing after an absolute `setTransform` is ignored.
- **A new biome** gets a floor in `render/floors.js` (with its zones in `ZONES`; [tests/dlcGround.test.js](tests/dlcGround.test.js) fails without) and an entry in `render/looks.js`, or a `look` on its `BIOME_LOGIC` entry if it comes with a DLC. Check that walls and enemies stay readable: `npm run visual -- --only biome/`.
- **Porting an entity:** put its picture into a shared draw function in its system file, use that for both renderers, add a feed in `render/sprites.js`, then compare with `npm run visual` and `npm run visual:diff`.

### State access

Cross-module access to game.js state goes through:
1. **`GameContext`** (preferred for new code) — single read-only view onto the ~15 cross-cutting globals. See "`GameContext` (#4)" below.
2. **`Object.defineProperties(window, …)` blocks** — live getter/setter pairs for vars like `wave`, `bossActive`, `enemiesKilledInWave`, `isPlayerDying`, `isLevelingUp`, `isShopping`, `companions`, `projectiles`, etc. Pattern is mandatory after ESM migration because bare `var X` in an ES module does NOT auto-attach to `window`.
3. **`window.GAME_API`** — formal contract for DLC code. Stable entry points for game state, mode flags, entity arrays, helpers, registries. New DLCs should prefer this over raw bare globals.
4. **`window.X = X` shims** — bottom of `game.js` exposes specific helpers (`showNotification`, `advanceWave`, `gameOver`, `triggerImpact`, `triggerHitStop`, `applyDamage`, `recordPlayerDamage`, …) to DLC + classic-script callers.

A CI lint step (`.github/workflows/test.yml`) verifies every `let/var/const` tagged `// Exposed for DLC` in game.js has a corresponding window binding. Prevents the gray-enemies regression class.

`tests/undefinedNames.test.js` goes further: it fails for every name in a shipped module that is neither declared, imported, a browser or Node global, nor put on `window` somewhere. It also looks behind `typeof X !== 'undefined'`, where a missing import silently switches a feature off.

### `GameContext` (#4)

[`GameContext.js`](GameContext.js) — single source of truth for the ~15 cross-cutting globals (`canvas`, `ctx`, `gameConfig`, `saveData`, `defaultSaveData`, `wave`, `arena`, `enemies`, `projectiles`, `world`, `player`, `player2`, `enemiesPerWave`, `biomeObstacleDensity`, `platform`, plus `registries.{biomes,heroes,enemies,dlcs}`).

**Current status (session 1):** getter-only view. Each property is an `Object.defineProperty` accessor that delegates to `window.X` so the underlying value stays where it always was. Readers can adopt the API today without breaking writers.

```js
import { GameContext } from './GameContext.js';

const ctx = GameContext.ctx;            // → window.ctx
const cfg = GameContext.gameConfig;     // → window.gameConfig
const wv  = GameContext.wave;           // → window.wave (which already routes via defineProperty to game.js's module var)
```

Or via the window shim for classic-script callers / non-importing modules:

```js
window.gameContext.gameConfig.musicVolume
```

**Migration arc (multi-session):**

| Session | Scope |
|---------|-------|
| 1 (shipped) | Singleton + getter view backed by `window.X`. 3 proof migrations (InputManager / AudioManager / CrashReporter). |
| 2 (shipped) | UI `saveData` reader sweep — `UI/Achievements.js`, `UI/Collection.js`, `UI/HeroDetails.js`, `UI/Statistics.js`, `UI/SkillTree.js` all read through `window.gameContext.saveData`. Tuning numbers (`ENEMIES_PER_WAVE`, `BIOME_OBSTACLE_DENSITY`) already cleanly imported via `Constants.js` ESM — left as-is. |
| 3 (shipped) | Registry API expansion — `GameContext.registries` gains `getBiome(id)` / `getHero(type)` / `getEnemy(type)` / `getDLC(key)` / `callHero(type, method, ...args)` / `listDLCs()` convenience methods that collapse the repeated `&&` guard chain. Base UI readers migrated: `UI/LevelUp.js` (4 sites), `UI/Shop.js` (1), `UI/SkillTree.js` (2), `UI/MainMenu.js` (1). 29 DLC files / 53 raw `HERO_LOGIC[…]` reads inside `dlc/` deferred — DLCs run server-side via `require()` through `server/simulation/loader.js`, so any DLC sweep must validate the server-stub layer. Migration is incremental there. |
| 4 (shipped, partial) | First ownership flip — added `_ownedDescriptor(backingKey, winAlias)` helper that backs the value on `GameContext` itself + re-defines `window.<winAlias>` as a getter pointing at the backing field. Flipped 3 single-writer properties: `canvas`, `ctx`, `defaultSaveData`. Writers in `game.js` now assign via `window.gameContext.X = …`; DLC bare-reads (`window.canvas`/`window.ctx`/`window._defaultSaveData`) still work — the legacy global is a reverse alias now. Multi-writer properties (`gameConfig`, `saveData`, entity arrays) deferred to session 5 once writers are audited. |
| 5 (shipped) | Final multi-writer flip — `gameConfig` (Config.js init writer, 5 mutate sites all in-place via `Object.assign` / deep-prop) and `saveData` (init declaration + `loadGame` result + `importSave` callback + `loadGame` fallback in game.js, plus `CloudSaveManager` merge writer) flipped to GameContext ownership. Object identity preserved across mutations because Config.js + game.js never reassign; only Cloud / fresh-init / import / loadGame swap whole-objects, and those route through the GameContext setter. Reverse aliases on `window.gameConfig` / `window.saveData` keep DLC + UI bare-reads working. Entity arrays (`enemies`/`projectiles`/`wave`/`arena`/`_world`) stayed delegated — coupled to #11 RunState carve which is a separate multi-session arc. |
| 3 | Add registries view audit. DLC consumer survey. |
| 4 | Flip ownership: `GameContext.X` becomes source of truth, `window.X` becomes alias. Couples with #11 RunState for entity arrays. |
| 5 | Drop redundant `window.X` shims where no DLC bare-reads. ARCHITECTURE.md final sweep. |

The flip in session 4 is the risky part — until then, every change is additive.

### `Entities/`

One file per game-object kind. Each is an ES module exporting a class plus a `window.X = X` shim:

- `Player.js`, `Enemy.js`, `Boss.js`, `Companion.js`, `Arena.js`
- `Entities/Projectile.js`, `MeleeSwipe.js`, `Particle.js`, `FloatingText.js`, `GoldDrop.js`, `CardDrop.js`, `HolyMask.js`, `PowerUp.js`, `MemoryShard.js`
- `Entities/PlayerController.js` (`HumanController`, `AIController`, `CompanionAIController`) + `NetworkInputController.js` (`RecordingInputController`)

Pools: `Particle` and `FloatingText` have static `acquire()` / `release()` pools to cut GC churn on long runs. Other entity types still allocate per use.

### Status effects

[`core/systems/statusEffects.js`](core/systems/statusEffects.js) owns everything an enemy can suffer from (Bleed, Drowsy, Revealed, Confused, blind, slowed, stunned, silenced, weakened). Heroes and altar runes only call its functions (`applyBleed`, `reveal`, `slow`, `weaken`, …) and never count a status down themselves, so a status works no matter which hero is played.

- **One ticker per step:** `updateStatusEffects()`, called from `core/updateGameplayMid.js`.
- **Extra damage taken** is applied in the `hp` setter of enemies ([`core/systems/enemySystem.js`](core/systems/enemySystem.js)) and of `Boss`, because every hit in the game is a plain `e.hp -= x`. There is no `Enemy.takeDamage`. Bonuses add up; without a status the value is untouched.
- **Slows** scale the distance an enemy covered in its own `update()` (`updateEnemy`), which also covers DLC enemies and bosses. Writing `vx`, `speedMultiplier` or similar on an enemy has no effect.
- **Player hooks:** `player.onDamaged(dmg)` runs for every way a player loses health to an enemy (contact at most once per half second); never wrap `takeDamage` for this. `player.onHurt(dmg)` returning true dodges a hit, `player.onLethal()` returning true prevents a death, `player.onKill(enemy)` gets the enemy, `player.onMeleeHit(enemy)` runs per melee hit.
- **Runes:** `hasRune(player, id)` reads that player's own list. `runeHolder(id)` finds whoever carries a rune for two heroes; such runes have `team: true` in their definition, which adds "Needs both heroes in play" to the altar card.
- **Online:** the server calculates, `statusBits(e)` travels as `fx` in the snapshot, and clients only draw it: `STATUS` on the body (render/poses/extras.js), the rest as marks above it.

[`core/systems/crimsonGarden.js`](core/systems/crimsonGarden.js) is the garden that Thorn's special and some runes plant.

[`core/systems/burningGround.js`](core/systems/burningGround.js) is the ground set on fire by Fire's Rune III and Hot Streak.

[`core/systems/ritual.js`](core/systems/ritual.js) turns the arena into Sound's or Poison's biome. Its state is `runState.ritual`, so every match on a server has its own. The turned biome is saved with the run.

[`core/systems/projectileLooks.js`](core/systems/projectileLooks.js) knows how the packs' projectiles look, by projectile type. **Never set `draw` on a single projectile:** online each one is a copy made from the snapshot, and it would be a plain disc. Register a look instead (`registerLooks({ TYPE: { draw, sent, step, onPlayer } })`).

**A new rune needs a scenario.** Convergence runes: in [`tests/support/runeScenarios.js`](tests/support/runeScenarios.js), or `tests/convergenceRunes.test.js` fails. Hero runes: [`heroRuneScenarios.js`](tests/support/heroRuneScenarios.js). Types of skill nodes: [`skillNodeScenarios.js`](tests/support/skillNodeScenarios.js). A scenario plays the same seeded situation on a real `GameSession` ([`tests/support/simArena.js`](tests/support/simArena.js)) with and without the rune and measures the outcome.

### `Managers/`

Cross-cutting subsystems, one file per concern:

| Manager | Responsibility |
|---------|---------------|
| `SaveManager` | HMAC-signed save envelope, schema versioning, 5-slot ring-buffer backups (#140), localStorage + Electron disk paths. |
| `AudioManager` | ~60 `Audio` elements, per-category volume sliders (music / SFX / voice / UI), pause low-pass filter (Web Audio `BiquadFilter`), subtitle pipe-through, hero-exclamation text bank. |
| `InputManager` | Keyboard + mouse + gamepad polling, remappable key/button bindings, hold-to-fire toggle, focus-loss / gamepad-disconnect auto-pause. |
| `UIManager` | `setUIState(state)` says which screen is open. `getFocusRoot()` gives the controller the topmost open dialog or else that screen. `getBackButton()` finds what B presses. Announces transitions to the ARIA live region. |
| `StoryManager` | Story-mode chapter unlock + boss reveal flow. |
| `IntroManager` | First-launch intro screens. |
| `NetworkManager` | WebSocket client to `server/server.js`. Snapshot interpolation (cubic Hermite), dead-socket detection (10 s silence → reconnect). |
| `CloudSaveManager` | Save sync to server. |
| `CrashReporter` | Catches `window.onerror` + console breadcrumbs, POSTs to `/api/crash`. |
| `SpatialHash` | Cell-bucket structure for AOE-radius queries. |
| `EventBus` | Pub/sub primitive for cross-module signaling. Used selectively; full carve of game.js into modules is a future arc. |

### `UI/`

Per-screen menu/modal logic. Each file owns its `<div id="…-screen">` in `game.html`:

- `MainMenu`, `Options`, `Shop`, `LevelUp`, `Completion`, `Achievements`, `Collection`, `Statistics`, `SkillTree`, `HeroDetails`, `OnlineLobby`, `VersusMenu`, `InfoDialogueManager`, `MenuBackground`.

`CustomMapsPanel` and `WorkshopPanel` share `MapPanel`.

**Look.** `menus.css` holds everything menus share: colours, sizes, buttons, rows, cards, switches and the three layouts. `main-menu.css` and `screens.css` only hold what a single screen needs. `main.css` is for the HUD, the intro and the notifications. Menus are sized in `em`, and one `em` follows the window size and the text-size option, so they are not in the `zoom` list of `main.css`.

A new screen is an element with the class `menu` and one of these:

| Class | Use |
|-------|-----|
| `menu-page` | Opened from the main menu, with `.page-head` (Back at the top left, title, facts) |
| `menu-run` | On top of a running or finished run |
| `menu-dialog` | A small box above everything else |

- `data-back` marks the button that B presses. `data-focus` marks where the controller starts. A list that is rendered again keeps its focus with `keepFocus()`.
- `UI/dialog.js`: `showMessage()` and `askConfirm()` instead of `alert()` and `confirm()`. Both return a promise.
- `UI/menuKit.js`: small helpers, such as hero symbol and colour, hero tiles, facts and progress bars.
- `data-icon="name"` in `game.html` becomes a symbol. Scripts use `menuIcon()`, or `emojiIcon()` for game data that names its symbol by emoji.
- `UI/heroRoster.js` decides which heroes can be picked, in which order, and holds their one-line texts. The grid and player 2's cursor in `game.js` both use `getMenuHeroes()`.
- `UI/menuIcons.js` holds the symbols. **A new hero** needs a line in each of the two files; without one it gets a neutral symbol and its `description`. `tests/heroRoster.test.js` checks this.
- Controller navigation uses `findNeighbour()` (`Managers/UIManager.js`), which goes by the positions on the screen. `handleGamepadMenu()` in `game.js` holds the exceptions, such as left and right for values in Options. `tests/menuDialogs.test.js` covers dialogs, focus and B.
- `LevelUp` keeps a queue: level-ups that arrive while a choice is open wait in `levelUpUI.waiting`, and `window.levelingUpPlayer` is whoever is choosing now.
- Notices of bundled fonts and icons go into `licenses/`, which the build copies into the game.

### `dlc/`

Eight DLC packs. Each is a drop-in directory with `index.js` (entry, registers heroes/biomes/bosses) plus hero/biome/story modules. DLC files are loaded by `dlc/DLCManager.js` via native dynamic `import()` (since 2026-05-11). Server-side, they're loaded via `require()` through `server/simulation/loader.js` which transparently unwraps `__esModule` namespace objects. A new hero must be added to that list, or it has no abilities online. From each pack's `index.js` the server takes the tables only (hero stats, achievements, cards, altar runes; section 8b of the loader), so hero stats must be set in `injectHero()`. The packs' bosses and enemies are not simulated online yet.

### `Constants.js`

`APP_VERSION`, `BASE_HERO_STATS`, `ACHIEVEMENTS`, `WEATHER_TYPES`, `ELITE_TYPES`, `COLLECTOR_CARDS`, `MUTATORS`, `CHAOS_*`, `UPGRADE_POOL`, `PERM_UPGRADES`. Plus the `GAMEPLAY` magic-number block (#16).

### `Config.js`

`gameConfig` — user-level settings (volumes, accessibility toggles, key bindings, account, cloud-sync metadata). Persisted to `config.json` in Electron user data dir + `localStorage` mirror. `applyConfig()` reads it and pokes the relevant subsystems.

## Save data shape

```
saveData = {
  version: 2,                       // SaveManager.SCHEMA_VERSION
  global: { totalKills, totalGold, totalDamage, … achievement stats … },
  <hero>: { level, prestige, unlocked, hp, … } × 19,
  metaUpgrades: { … },
  collection: [cardId, …],
  daily: { lastCompleted },
  weekly: { lastCompleted },
  story: { unlockedChapters, enabled },
  altar: { active: [nodeId, …] },
  chaos: { shards, unlocked, active },
  savedRun: { mode, wave, player snapshot, companions, … } | null,
}
```

`SaveManager.MIGRATIONS` is a sequential `[{from, to, fn(data)}]` array. Add an entry whenever the shape changes. Backups are written automatically before any migration runs.

## Server architecture

[`server/server.js`](server/server.js) — Express HTTP + `ws` WebSocket. Endpoints:

- `POST /api/register`, `/api/login` (bcrypt, JWT, rate-limited)
- `POST /api/leaderboard` (anti-cheat: signed session tokens, plausibility caps, hero-specific damage limits)
- `GET /api/leaderboard?mode=…&heroFilter=…`
- `POST /api/save` / `GET /api/save` (cloud sync)
- `POST /api/crash` (in-house crash reporter)
- `GET /api/admin/*` (admin dashboard at `/admin`)
- `WS /ws` — lobby + match state, gameplay snapshots (permessage-deflate compressed, server context kept between messages). 5 s ping/pong heartbeat terminates half-open sockets. Origin allowlist via `ALLOWED_WS_ORIGINS` env var.

[`server/simulation/`](server/simulation/) — runs the same `Player` / `Enemy` / `Arena` code as the client. `GameSession` ticks at 60 / 30 / 20 Hz depending on entity load (1 / 2 / 3 sub-stepped 60 fps frames per tick), scheduled on a monotonic wall-clock deadline so the simulation runs at exactly 60 fps on every tier. Inputs come from the client over WS; world state is broadcast back as snapshots, delta-encoded per connection (a rejoining socket starts with a full keyframe; congested sockets skip snapshots instead of queueing).

## Networking

- **Snapshots**: cubic-Hermite-interpolated entity positions (Catmull-Rom tangents). Delta-encoded per entity (first appearance carries full payload, subsequent frames send only changed fields).
- **What a hero shows and leaves in the arena** ([`core/systems/netView.js`](core/systems/netView.js)): a hero's `init` lists the fields its drawing reads in `player.netView`, and the partner's screen gets them (`p1.v`), only when they change. `player.ownView` lists what only the server knows for sure about the own hero (`p2.v`); its own client counts along and is set right when it stays off for more than 20 steps. Every hero's form is in there. A new ability needs its fields in one of the lists, and `tests/netView.test.js` compares both drawings.
- **What a boss shows** ([`core/systems/bossView.js`](core/systems/bossView.js)): `packBoss` on the server and `unpackBoss` on the client hold both ends of the same list. A new boss field that is drawn goes into `SHOWN`. Elites travel as `el`, with the first sight of an enemy.
- **Projectiles** of the packs carry `look` in their first snapshot (life, growth and the look's `sent` fields). The client goes on from there by itself.
- **Own shots** appear at once: `Player.fire()` runs the hero's `shoot` and tags the shots as predicted. The server's copy then takes their place, or hands over what it rolled (`adoptLook`).
- **Biome rituals** travel as `rit` (totems, infection count, turned biome).
- **Input**: held state goes out with `NetworkManager.flushInput`. One-shot presses (melee, dash, special) from the keyboard, mouse and controller are kept with `latchAction` until the next flush, so a short tap is not lost.
- **Compression**: WebSocket `permessage-deflate` (replaced the abandoned Zstd plan — same effect, zero handshake, broader support).
- **One message per snapshot**: entity-count chunking was removed (no benefit over TCP); the client still reassembles `chunk`-tagged parts from older servers. Default-valued enemy fields are omitted and enemy `hp` ships only on change / keyframe.
- **Arena layout**: the host generates the arena like singleplayer and uploads `Arena.serializeLayout()` as `ARENA_LAYOUT`. The server validates it (`GameSession.setArenaLayout`, holding the sim ≤ 5 s at match start until it arrives), simulates on a real `Arena` built via `generateFromMap` with a virtual 1280×800 viewport, and relays it with `Arena.layoutHash` to the guest, which adopts it if its own generation hashes differently.
- **Reconnect grace**: a dropped player's slot is held for 30 s and the session is paused (`GameSession.paused`) until they rejoin; the partner sees `PARTNER_RECONNECTING`, and `PARTNER_DISCONNECTED` only when the grace expires.
- **Anti-cheat**: server-signed session token issued at run start; leaderboard submissions clamped to hero-specific damage caps; rate-limited per IP.

## CI

`.github/workflows/test.yml` runs on every push/PR:

1. `npm install`
2. `npm run lint` — must pass (warnings-only policy; 0 errors).
3. `npm run build` — bundle must succeed.
4. `npm test` — Vitest (48 tests) + parityTest (80 assertions).
5. The `// Exposed for DLC` window-binding check (custom step).

## What is still on the backlog

[`tasks/improvements-2026-05-10.md`](tasks/improvements-2026-05-10.md) has the running list. Highest-leverage items still open: **#1** (split game.js into modules — biggest architectural debt), **#3** (TypeScript/JSDoc), **#77** (achievement-driven cosmetics plumbing), **#101** (mod API), **#118** (i18n), **#119** (Steam SDK), **#123** (adaptive music stems).
