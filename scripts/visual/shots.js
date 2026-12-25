'use strict';

// The capture list: every biome, hero pose, enemy, elite, boss phase, weather,
// pickup and screen. Each shot is { id, run } where `run` is JavaScript evaluated
// in the game page after a fresh, seeded testing run started (`arena: true`) or
// on the main menu. `moves: true` shots fail when the game did not advance. Helpers used here live in `PAGE_HELPERS`.
//
// Content lists come from the running game (see `inventory` in electron-main.js),
// so a new hero, biome or boss is captured without touching this file.

const shader = name => require('fs').readFileSync(require('path').join(__dirname, `../../render/shaders/${name}.glsl`), 'utf8');

// Evaluated once in the page. `V` = shot helpers.
const PAGE_HELPERS = `
document.head.insertAdjacentHTML('beforeend', '<style>body.lineup > :not(canvas) { visibility: hidden !important; }</style>');
window.V = {
    // Lone hero in the middle of an empty arena of the given biome.
    stage(biome) {
        TestingGrounds.clearAll();
        gameRenderer.lighting.inspect = 0;
        document.body.classList.remove('lineup');
        window.additionalPlayers = undefined; delete arena.updateCamera;
        currentBiomeType = biome;
        arena.generate(biome, 1);
        player.x = 1500; player.y = 1500; player.aimAngle = 0;
        player.isInvincible = true;
        // Nobody at the keyboard: stand still, aim right.
        player.controller = { getInput: () => ({ x: 0, y: 0, aimAngle: player.aimAngle, usingGamepad: true }) };
        window.waveTimer = 1e9;
    },
    enemy(type, x, y) {
        TestingGrounds.spawnEnemy(type);
        const e = enemies[enemies.length - 1];
        e.x = x; e.y = y; e.speed = 0;
        return e;
    },
    elite(id, x, y) {
        TestingGrounds.spawnElite(id);
        const e = enemies[enemies.length - 1];
        e.x = x; e.y = y; e.speed = 0;
        return e;
    },
    /** One of each, in rows around the hero. The function gets every one of them. */
    lineup(types, more = () => {}, columns = 6) {
        arena.obstacles.length = 0;
        document.body.classList.add('lineup');
        const rows = Math.ceil(types.length / columns), y = n => (rows > 3 ? [1190, 1345, 1655, 1810] : [1200, 1345, 1660])[n];
        types.forEach((t, i) => more(V.enemy(t, 1500 + (i % columns - (columns - 1) / 2) * 180, y(Math.floor(i / columns))), i));
    },
    /** Heroes that only stand there. Each is the player, but for what is given. */
    heroes(list, columns = 6) {
        arena.obstacles.length = 0;
        document.body.classList.add('lineup');
        const rows = Math.ceil(list.length / columns);
        window.additionalPlayers = list.map((more, i) => Object.assign(Object.create(player), {
            customDraw: null, update() {}, stats: BASE_HERO_STATS[more.type] || player.stats, radius: { green_goblin: 30, makuta: 34 }[more.type] || 20, buffs: {}, draft: true,
            x: 1500 + (i % columns - (columns - 1) / 2) * 180, y: (rows > 3 ? [1190, 1345, 1500, 1655, 1810] : [1200, 1345, 1660])[Math.floor(i / columns)],
        }, more));
        player.x = 200; player.y = 200;
        arena.updateCamera = () => Object.assign(arena.camera, { x: 1500 - 640, y: 1500 - 400 });
        return window.additionalPlayers;
    },
    /** From now on: black shapes on grey, see render/shaders/inspect.frag.glsl. */
    shapes() {
        gameRenderer.device.addProgram('inspect', ${JSON.stringify(shader('screen.vert'))}, ${JSON.stringify(shader('inspect.frag'))});
        gameRenderer.lighting.inspect = 4;
    },
    boss(id, hpFraction) {
        TestingGrounds.spawnBoss(id);
        const b = enemies[0];
        b.x = 1500; b.y = 1330;
        if (hpFraction) b.hp = b.maxHp * hpFraction;
        return b;
    },
    /** Bosses that only stand there. The function gets every one of them. */
    bosses(types, more = () => {}, columns = 4) {
        arena.obstacles.length = 0;
        document.body.classList.add('lineup');
        const all = types.map((t, i) => Object.assign(V.boss(t), { update() {}, attackCooldown: 1e9, x: 1500 + (i % columns - (columns - 1) / 2) * 310, y: 1500 + (Math.floor(i / columns) - 1) * 250 }));
        all.forEach(more);
        player.x = 1500; player.y = 2900;
        arena.updateCamera = () => Object.assign(arena.camera, { x: 1500 - 640, y: 1500 - 400 });
        return all;
    },
    // Pickup tables are plain arrays on runState; no spawn function is global.
    pickups() {
        const rs = runState;
        for (let i = 0; i < 3; i++) {
            rs.goldDropX[i] = 1380 + i * 60; rs.goldDropY[i] = 1360; rs.goldDropTier[i] = i;
            rs.goldDropAngle[i] = 0.4 + i * 0.3; rs.goldDropBobOffset[i] = i;
        }
        rs.goldDropCount = 3;
        rs.cardDropX[0] = 1600; rs.cardDropY[0] = 1360; rs.cardDropScale[0] = 1; rs.cardDropScaleDir[0] = 0.01;
        rs.cardDropKey[0] = Object.keys(COLLECTOR_CARDS)[0]; rs.cardDropCount = 1;
        for (let i = 0; i < 2; i++) { rs.holyMaskX[i] = 1400 + i * 200; rs.holyMaskY[i] = 1640; rs.holyMaskAngle[i] = 0; rs.holyMaskIsTrueGolden[i] = i; }
        rs.holyMaskCount = 2;
        for (let i = 0; i < 5; i++) { rs.powerUpX[i] = 1300 + i * 100; rs.powerUpY[i] = 1740; rs.powerUpType[i] = i; rs.powerUpTimer[i] = 600; rs.powerUpOscill[i] = i; }
        rs.powerUpCount = 5;
    },
    /** Six shots of enemies that hardly move, on an empty floor. */
    enemyShots(biome) {
        V.stage(biome); V.traps(Array(6).fill('TURRET'));
        for (const t of arena.traps) t.timer = 121;
        arena.obstacles.length = 0; // before the step: a shot ends at the block it is born in
        __vis.step(1); arena.traps.length = 0;
        const rs = runState;
        rs.goldDropCount = rs.cardDropCount = rs.holyMaskCount = rs.powerUpCount = 0;
        for (let i = 0; i < 6; i++) { rs.projectileX[i] = 1130 + i * 150; rs.projectileY[i] = 1330 + (i % 2) * 340; rs.projectileVX[i] = 0.6; rs.projectileVY[i] = 0; }
    },
    zones(types) {
        const Z = arena.biomeZones[0].constructor;
        arena.obstacles.length = 0;
        arena.biomeZones = types.map((t, i) => new Z(1130 + (i % 3) * 260, 1230 + Math.floor(i / 3) * 290, 230, 250, t));
        types.forEach((t, i) => V.enemy('BASIC', 1200 + (i % 3) * 260, 1300 + Math.floor(i / 3) * 290));
    },
    traps(types) {
        arena.generate(arena.biomeType, 1, 'SPIKE'); // the Trap class itself is not global
        const some = arena.traps[0] ? arena : new arena.constructor(3000, 3000); // the biomes of Ruin have none
        if (some !== arena) some.generate('metal', 1, 'SPIKE');
        const T = some.traps[0].constructor;
        arena.traps.length = 0;
        arena.obstacles = arena.obstacles.filter(o => o.w > 100);
        types.forEach((t, i) => { const tr = new T(1200 + (i % 3) * 250, 1250 + Math.floor(i / 3) * 400, t); tr.active = true; arena.traps.push(tr); });
    },
};
1`;

const q = s => JSON.stringify(s);

const OPEN_REMAP = `[...document.querySelectorAll('#options-categories button')].find(b => b.textContent === 'Accessibility').click(); document.getElementById('opt-remap-btn').click();`;
const NO_SERVER = `V.net = { connect: networkManager.connect, connected: networkManager.connected, role: networkManager.role, account: gameConfig.account };
    networkManager.connect = () => {}; networkManager.connected = true; gameConfig.account = { username: 'Host', token: 'x' };`;
const SERVER_BACK = `gameConfig.account = V.net.account; delete networkManager.connect; networkManager.connected = V.net.connected; networkManager.role = V.net.role;`;

// Screens reachable from the main menu: [id, open, close].
const MENU_SCREENS = [
    ['options', 'openOptions()', 'closeOptions()'],
    ['skill-tree', 'openSkillTree()', 'closeSkillTree()'],
    ['void-shop', 'openPermShop()', 'closePermShop()'],
    ['chaos-shop', 'openChaosShop()', 'closeChaosShop()'],
    ['altar', 'openAltar()', 'closeAltar()'],
    ['collection', 'openCollection()', 'closeCollection()'],
    ['achievements', 'openAchievements()', 'closeAchievements()'],
    ['statistics', 'openStatistics()', 'closeStatistics()'],
    ['hero-details', 'openHeroDetails()', 'closeHeroDetails()'],
    ['completion', 'openCompletion()', 'closeCompletion()'],
    ['dlc-vault', 'openDLCMenu()', 'closeDLCMenu()'],
    ['versus', 'openVersusMenu()', 'closeVersusMenu()'],
    ['remap', `openOptions(); ${OPEN_REMAP}`, 'closeRemap(); closeOptions()'],
    ['daily', 'startDailyChallenge()', 'closeDailyInfo()'],
    ['manual', 'Manual.open()', 'Manual.close()'],
    ['custom-maps', 'openCustomMaps()', 'customMapsPanel.close()'],
    ['server', 'openServerConfigModal()', 'closeServerConfigModal()'],
    ['bug-report', 'openBugReport()', 'closeBugReport()'],
    // No server needed: the messages it would send are handed in.
    ['online-connect', `${NO_SERVER} await onlineLobby.open();`, `onlineLobby.close(); ${SERVER_BACK}`],
    ['online-lobby', `${NO_SERVER} await onlineLobby.open(); networkManager._dispatch({ type: 'LOBBY_CREATED', code: 'ABC123' }); networkManager._dispatch({ type: 'GUEST_JOINED', guestUsername: 'Partner', guestHero: 'ice' });`,
        `onlineLobby.close(); ${SERVER_BACK}`],
    ['online-pre-game', `${NO_SERVER} networkManager.role = 'host'; versusMenu.openOnlinePreGame({ hostHero: 'fire', guestHero: 'ice', hostUsername: 'Host', guestUsername: 'Partner' });`,
        `versusMenu.closeOnline(); initMenu(); ${SERVER_BACK}`],
    ['lobby-menu', 'initMenu(); toggleLobbyMenu();', 'toggleLobbyMenu();'],
    ['login', 'openLoginModal()', 'closeLoginModal()'],
    ['save-backups', 'openSaveBackups()', 'closeSaveBackups()'],
];

const TRAPS = ['SLOW', 'CONVEYOR', 'SPIKE', 'TURRET', 'LASER_BEAM', 'TELEPORTER'];
const ZONES = ['LAVA', 'ICE', 'MUD', 'WATER', 'MAGNET', 'DARK_ENERGY'];
const BASE = ['ice', 'water', 'plant', 'metal', 'black']; // 'fire': world/edge
// One name for each floor of the DLC, see render/floors.js.
const DLC = ['earth', 'lightning', 'gravity', 'void', 'air', 'spirit', 'chance', 'sound', 'poison', 'time', 'love', 'psycho', 'mirror', 'smoke', 'light', 'thorn', 'dream'];
const DLC_ZONES = ['RUBBLE', 'QUICKSAND', 'STORM', 'GLITCH', 'UPDRAFT', 'SAFE_ZONE', 'TIME_RIFT', 'HEART_NEXUS', 'SMOG_POCKET'];
const SHOW = "['BASIC','SHOOTER','BRUTE','BOMBER','SHIELDER']";

function buildShots(inv) {
    const shots = [];
    const arena = (id, run, steps = 12, extra = {}) => shots.push({ id, arena: true, moves: !id.startsWith('ui/'), run, steps, ...extra });

    for (const b of inv.biomes) {
        arena(`biome/${b}`, `V.stage(${q(b)}); ${SHOW}.forEach((t, i) => V.enemy(t, 1300 + i * 100, 1330));`, 30);
    }
    arena('world/traps', `V.stage('metal'); V.traps(${JSON.stringify(TRAPS)});`);
    arena('world/traps-later', `V.stage('fire'); V.traps(${JSON.stringify(TRAPS)}); arena.traps.forEach(t => { t.active = false; t.timer = t.type === 'TELEPORTER' ? 60 : t.type === 'TURRET' ? 100 : 172; });`);
    arena('world/edge', `V.stage('fire'); player.x = 120; player.y = 120;`);
    for (const b of [...BASE, ...DLC]) arena(`edge/${b}`, `V.stage(${q(b)}); V.enemy('BASIC', 420, 260); player.x = 220; player.y = 170;`, 240);
    arena('world/flowers', `V.stage('plant'); for (let i = 0; i < 9; i++) { player.x = 1280 + i * 44; player.y = 1490 + 40 * Math.sin(i * 0.9); __vis.step(12); }`, 20);
    for (const [a, b, n] of [['fire', 'ice', 24], ['ice', 'fire', 44], ['plant', 'black', 34]]) arena(`world/front-${b}`, `V.stage(${q(a)}); ${SHOW}.forEach((t, i) => V.enemy(t, 1300 + i * 100, 1330)); __vis.step(20); runState.wave++; runState.currentBiomeType = ${q(b)}; arena.generate(${q(b)});`, n);
    for (const b of ['fire', ...BASE, ...DLC]) arena(`shots/${b}`, `V.enemyShots(${q(b)});`, 20);
    arena('world/zones', `V.stage('metal'); V.zones(${JSON.stringify(ZONES)});`);
    for (const [n, list] of [DLC_ZONES.slice(0, 6), DLC_ZONES.slice(3)].entries()) arena(`world/zones-dlc-${n + 1}`, `V.stage('metal'); V.zones(${JSON.stringify(list)});`);
    // Round zones, and what the rules of a biome put on the floor.
    const at = (id, biome, where, more = '', steps = 40) => arena(`world/${id}`, `V.stage(${q(biome)}); const rules = BIOME_LOGIC[${q(biome)}]; const z = ${where}; player.x = z.x - 30; player.y = z.y + 40; ${more}`, steps);
    at('light-shaft', 'light', 'rules.shafts[0]'); at('bloom-patch', 'thorn', 'rules.blooms[0]'); at('dream-pocket', 'dream', 'rules.pockets[0]'); at('mother-rose', 'thorn', 'rules.motherRose');
    const pool = type => `(p => ({ x: p.x + 40, y: p.y + 60 }))(arena.biomeZones.find(z => z.type === '${type}'))`;
    at('pool-void', 'gravity', pool('VOID')); at('pool-fracture', 'psycho', pool('FRACTURE'));
    arena('world/pool-sludge', `V.stage('metal'); const Z = arena.biomeZones[0].constructor; V.stage('poison'); arena.biomeZones = [new Z(1560, 1380, 300, 220, 'SLUDGE'), new Z(1150, 1560, 200, 180, 'SLUDGE')];`);
    arena('world/rockfall', `V.stage('earth'); arena.hazards = [100, 60, 30, 14, 4].map((timer, i) => ({ x: 1220 + i * 150, y: 1360 + (i % 2) * 260, radius: 60, timer: timer + 8 }));`, 8);
    arena('world/falling-floor', `V.stage('chance'); player.x = 1125; player.y = 1425; __vis.step(3); const t = BIOME_LOGIC.chance.tiles, rows = Math.ceil(arena.height / 150); [['WARNING', 170], ['WARNING', 60], ['FALLING', 50], ['FALLING', 22], ['VOID', 500], ['VOID', 400]].forEach(([state, timer], i) => Object.assign(t[(6 + i % 3) * rows + 7 + Math.floor(i / 3) * 3], { state, timer }));`, 5);
    arena('world/sanctuary', `V.stage('spirit'); __vis.step(2); BIOME_LOGIC.spirit.sanctuaries = [{ x: 1300, y: 1250, r: 100, life: 400 }, { x: 1560, y: 1480, r: 100, life: 590 }];`, 6);
    // A map of the workshop: its own size, blocks of several worlds, zones and traps side by side.
    arena('world/custom-map', `V.stage('ice'); arena.generateFromMap({ biomeType: 'ice', arenaWidth: 1700, arenaHeight: 1200,
        obstacles: ['ice', 'metal', 'plant', 'water', 'black', 'fire'].map((biomeType, i) => ({ x: 130 + i * 170, y: 110, w: 100, h: 100, biomeType })),
        biomeZones: ['LAVA', 'MUD', 'WATER'].map((type, i) => ({ x: 170 + i * 320, y: 300, w: 220, h: 140, type })),
        traps: ['SPIKE', 'CONVEYOR', 'SLOW'].map((type, i) => ({ x: 240 + i * 320, y: 540, type })) });
        player.x = 620; player.y = 480; V.enemy('BASIC', 520, 500); V.enemy('BRUTE', 760, 500);`);
    arena('world/pickups', `V.stage('plant'); V.pickups();`);
    arena('world/objective-sapling', `V.stage('plant'); currentObjective = { type: 'DEFENSE', state: 'ACTIVE', current: 0, target: 100, data: { sapling: { x: 1500, y: 1380, radius: 30, hp: 70, maxHp: 100 } } };`, 4);
    arena('world/objective-eye', `V.stage('fire'); currentObjective = { type: 'EYE_OF_STORM', state: 'ACTIVE', current: 3, target: 30, data: { stormEye: { x: 1620, y: 1420, radius: 150, vx: 0, vy: 0 } } };`, 4);

    for (const h of inv.heroes) {
        const pose = (name, run, steps) => arena(`hero/${h}-${name}`, `V.stage('metal'); ${run}`, steps, { hero: h });
        pose('idle', '', 6);
        pose('attack', 'player.rangeCooldown = 0; player.shoot(); player.meleeCooldown = 0; player.melee();', 5);
        pose('special', 'player.specialCooldown = 0; player.useSpecial();', 14);
        pose('ultimate', `player.transformActive = true;
            const _l = window.HERO_LOGIC && window.HERO_LOGIC[player.type];
            if (_l && _l.applyUpgrade) _l.applyUpgrade(player, 'transform');
            else { player.currentForm = 'VISUAL'; }`, 14);
    }

    for (const t of inv.enemies) {
        arena(`enemy/${t}`, `V.stage('metal'); [0, 1, 2].forEach(i => V.enemy(${q(t)}, 1350 + i * 150, 1360));`, 24);
    }
    const everyone = `V.stage('ice'); V.lineup(${q(inv.enemies)}`;
    arena('lineup/enemies', `${everyone});`, 24);
    arena('lineup/enemies-shapes', `${everyone}); V.shapes();`, 24);
    arena('lineup/elites', `V.stage('fire'); V.lineup([].concat(...['BASIC', 'SHOOTER', 'BRUTE', 'SNIPER'].map(t => Array(4).fill(t))), (e, i) => { e.isElite = true; e.eliteType = ELITE_TYPES[i % 4]; }, 4);`, 24);
    const friends = q(['fire', 'water', 'ice', 'plant', 'metal', 'black', 'earth', 'lightning', 'gravity', 'void', 'air', 'spirit', 'chance', 'sound', 'poison', 'time', 'love', 'psycho', 'mirror', 'smoke', 'green_goblin', 'makuta', 'light', 'thorn', 'dream'].map(type => ({ type })));
    // Every boss of a world together: whole, worn down, as a black shape.
    [inv.bosses.slice(0, 12), inv.bosses.slice(12, 24), inv.bosses.slice(24)].forEach((list, i) => {
        const them = `V.stage('ice'); const all = V.bosses(${q(list)}`;
        arena(`lineup/bosses-${i + 1}`, `${them});`, 60);
        arena(`lineup/bosses-${i + 1}-worn`, `${them}, b => { b.hp = b.maxHp * 0.2; b.phase = { MAKUTA: 3, GREEN_GOBLIN: 3, DARK_GOLEM: 3, ZEUS: 3, SHADOW_CLONE: 3, MIMIC_KING: 3, VOID_WALKER_BOSS: 3, GLITCH_BOSS: 3, ENTROPY_LORD: 3, TIME_WRAITH: 3, TEMPORAL_RIFT: 3, ETERNAL_COLLAPSE: 4 }[b.type] || 2; });`, 60);
        arena(`lineup/bosses-${i + 1}-shapes`, `${them}); V.shapes();`, 60);
    });
    // What bosses leave in the world. All of it hurts or misleads, so all of it has to be seen.
    arena('lineup/boss-marks-1', `V.stage('earth'); const at = (b, x, y) => ({ x: b.x + x, y: b.y + y });
        V.bosses(['MIMIC_KING', 'CLOUD_GOLEM', 'TEMPORAL_RIFT', 'CHROME_LEVIATHAN', 'MAKUTA', 'GREEN_GOBLIN'], b => {
            if (b.type === 'MIMIC_KING') Object.assign(b, { _wheelTelegraph: 50, _wheelSpinAngle: 1, _wheelResult: 2, phase: 2, _decoys: [at(b, -10, 260), at(b, 130, 170)] });
            if (b.type === 'CLOUD_GOLEM') Object.assign(b, { _chargeState: 'telegraph', _chargeVelX: 1, _chargeVelY: 1.2, _lightningStrikes: [{ ...at(b, -40, 190), radius: 90, life: 26, maxLife: 60 }, { ...at(b, 120, -10), radius: 90, life: 4, maxLife: 60 }] });
            if (b.type === 'TEMPORAL_RIFT') b._shockwaves = [{ ...at(b, 0, 0), r: 190, life: 40 }];
            if (b.type === 'CHROME_LEVIATHAN') Object.assign(b, { _laserActive: true, _laserAngle: 2.2, _stompRings: [{ ...at(b, 0, 0), r: 170, life: 44 }] });
            if (b.type === 'MAKUTA') Object.assign(b, { mkState: 'SWEEP', mkSweepAngle: 0.5 });
            if (b.type === 'GREEN_GOBLIN') Object.assign(b, { goblinState: 'DIVE_WINDUP', diveWindupTimer: 14, phase: 2, pendingBombs: [{ ...at(b, 70, 170), timer: 70, maxTimer: 90, radius: 60 }, { ...at(b, -60, 210), timer: 14, maxTimer: 90, radius: 60 }] });
        });`, 60);
    arena('lineup/boss-marks-2', `V.stage('earth'); const at = (b, x, y) => ({ x: b.x + x, y: b.y + y });
        V.bosses(['TEMPORAL_WARDEN', 'BOSS_THUNDER', 'BOSS_SPIRIT', 'TIME_WRAITH', 'GLITCH_BOSS', 'MAKUTA_ECHO', 'ETERNAL_COLLAPSE', 'MASK_GUARDIAN', 'ENTROPY_LORD', 'RHINO', 'TORNADO_MACHINA', 'STORM_CROW'], b => {
            if (b.type === 'TEMPORAL_WARDEN') b._eraseTimers = [50, 34, 28, 18].map((life, i) => ({ ...at(b, -60 + (i % 2) * 90, 90 + (i >> 1) * 74), size: 64, life, maxLife: 60 }));
            if (b.type === 'BOSS_THUNDER') b._lightningArcs = [{ ...at(b, -90, 120), life: 10, maxLife: 12 }, { ...at(b, 60, 130), life: 5, maxLife: 12 }];
            if (b.type === 'BOSS_SPIRIT') b._orbs = [0, 1, 2].map(i => ({ _wx: b.x + 110 * Math.cos(i * 2.1), _wy: b.y + 110 * Math.sin(i * 2.1), angle: i, hp: 3 - i, maxHp: 3 }));
            if (b.type === 'TIME_WRAITH') b.clones = [{ ...at(b, -100, 70), life: 80, maxLife: 100 }, { ...at(b, 90, 90), life: 20, maxLife: 100 }];
            if (b.type === 'GLITCH_BOSS') b._decoys = [at(b, 110, 110), at(b, -110, 100)];
            if (b.type === 'MAKUTA_ECHO') b._echoes = [{ ...at(b, -110, 60), life: 80, maxLife: 100 }, { ...at(b, 100, 90), life: 40, maxLife: 100 }];
            if (b.type === 'ETERNAL_COLLAPSE') b._absorbing = true;
            if (b.type === 'MASK_GUARDIAN') b._shielded = true;
            if (b.type === 'RHINO') Object.assign(b, { attackCooldown: 14 });
            if (b.type === 'TORNADO_MACHINA') b._dashing = true;
            if (b.type === 'STORM_CROW') b.state = 'DIVE';
        });`, 60);
    arena('lineup/heroes', `V.stage('metal'); V.heroes(${friends}, 5);`, 30);
    arena('lineup/heroes-shapes', `V.stage('metal'); V.heroes(${friends}, 5); V.shapes();`, 30);
    arena('lineup/heroes-run', `V.stage('ice'); const all = V.heroes(${friends}, 5); all.forEach(p => { p.x -= 80; }); for (let n = 0; n < 40; n++) { all.forEach(p => { p.x += 4; }); __vis.step(1); }`, 1);
    arena('lineup/heroes-ultimate', `V.stage('metal'); V.heroes(${friends}, 5).forEach(p => { p.transformActive = true; });`, 30);
    // What a hero does: shoots, casts, dashes, is hurt, lies on the ground, golden, invincible.
    arena('lineup/hero-poses', `V.stage('fire'); const all = V.heroes([].concat(...['fire', 'water', 'metal'].map(type => ['shot', 'cast', 'dash', 'hurt', 'down', 'gold', 'shell'].map(pose => ({ type, pose })))), 7);
        all.forEach(p => { p.specialCooldown = 0; if (p.pose === 'gold') p.isGolden = true; if (p.pose === 'dash') p.x -= 110; if (p.pose === 'shell') p.invincibleTimer = 999; }); __vis.step(20);
        const until = { shot: p => { p._fireAnimTimer = 8; }, cast: p => { p.specialCooldown = 600; }, hurt: p => { p.hp = player.hp - 12; }, down: p => { p.isDead = true; } };
        all.filter(p => p.pose === 'down').forEach(until.down); __vis.step(24);
        for (let n = 0; n < 8; n++) { all.forEach(p => { if (p.pose === 'dash') p.x += 16; if (n === 5) until[p.pose]?.(p); }); __vis.step(1); }`, 1);
    // Every friend where they are hardest to see: at home. Left on the floor, right in a zone of their biome.
    for (const type of inv.heroes.filter(h => inv.biomes.includes(h))) arena(`home/${type}`, `V.stage(${q(type)}); const [zone] = arena.biomeZones.splice(0);
        const all = V.heroes([{ type: ${q(type)} }, { type: ${q(type)} }], 2); all.forEach(p => { p.y = 1500; });
        if (zone) { zone.x = all[1].x - 85; zone.y = 1415; zone.w = zone.h = 170; arena.biomeZones.push(zone); }`, 30);
    // Two at once: side by side, one down with the other reviving them, and a companion.
    const pair = (id, more) => arena(`pair/${id}`, `V.stage('fire'); arena.obstacles.length = 0; runState.isCoopMode = true;
        const p2 = runState.player2 = new player.constructor('ice', false, { getInput: () => ({ x: 0, y: 0, aimAngle: Math.PI, usingGamepad: true }) });
        Object.assign(p2, { x: 1640, y: 1500, isInvincible: true, aimAngle: Math.PI }); player.x = 1400; ${more}`, 30, { after: 'runState.isCoopMode = runState.isAICompanionMode = false; runState.player2 = null; runState.p2RevivalMarker = null; runState.companionCount = 0;' });
    pair('co-op', '');
    pair('revive', `player.x = 1610; player.y = 1480; p2.isDead = true; runState.p2RevivalMarker = { x: 1640, y: 1500, progress: 60, maxProgress: 180 };`);
    pair('friends', `runState.isCoopMode = false; runState.player2 = null; ['fire', 'water', 'ice', 'plant', 'metal'].forEach((type, i) => { // the small ones that go around the hero
        Object.assign(runState, { companionCount: i + 1 }); runState.companionType[i] = type; runState.companionActive[i] = 1; runState.companionPlayer[i] = player; runState.companionAngle[i] = i * 1.257; runState.companionX[i] = player.x; runState.companionY[i] = player.y; }); V.enemy('BRUTE', 1560, 1420);`);
    // One state per column: burning, frozen, poisoned, charmed, stunned, slowed, marked.
    arena('lineup/states', `V.stage('plant'); const states = [{ burnTimer: 999, _fxOn: true }, { frozenTimer: 999 }, { poisonStacks: 60 }, { _loveCharmed: 999 }, { _stunTimer: 999, _fxOn: true }, { _slowTimer: 999, _slowFactor: 0.5, _fxOn: true }, { _lightRevealed: 999, _fxOn: true }]; V.lineup([].concat(...['BASIC', 'BRUTE', 'SHOOTER'].map(t => Array(7).fill(t))), (e, i) => Object.assign(e, states[i % 7]), 7);`, 24);
    for (const t of inv.elites) {
        arena(`elite/${t}`, `V.stage('metal'); V.elite(${q(t)}, 1500, 1360);`, 24);
    }
    for (const b of inv.bosses) {
        arena(`boss/${b}`, `V.stage('metal'); V.boss(${q(b)});`, 40);
        arena(`boss/${b}-low`, `V.stage('metal'); V.boss(${q(b)}, 0.25);`, 70);
    }
    for (const [w, b] of [['BLIZZARD', 'plant'], ['THUNDERSTORM', 'metal'], ['SANDSTORM', 'metal'], ['BLIZZARD', 'ice']]) arena(`weather-ground/${w}-${b}`, `V.stage(${q(b)}); ${SHOW}.forEach((t, i) => V.enemy(t, 1300 + i * 100, 1330)); currentWeather = WEATHER_TYPES.find(w => w.id === ${q(w)}); weatherDuration = currentWeather.duration - 130; player.maxXp = 1e9;`, 440);
    for (const w of inv.weathers) {
        // Jump past the 2 s fade-in, then let the particles fill the screen.
        arena(`weather/${w}`, `V.stage('metal'); TestingGrounds.setWeather(${q(w)}); weatherDuration -= 130;`, 150);
    }

    arena('scene/swarm', `V.stage('fire'); for (let i = 0; i < 90; i++) { const a = i * 2.399, r = 130 + i * 4; V.enemy(${JSON.stringify(inv.enemies.slice(0, 11))}[i % 11], 1500 + Math.cos(a) * r, 1500 + Math.sin(a) * r * 0.7); }`, 20);
    // A fight in the Volcano: pools, shots, a blade, somebody falling apart, soot.
    arena('scene/volcano', `V.stage('fire'); player.x = 1220; player.y = 1090; const v = [['BASIC', 1400, 1010], ['BASIC', 1330, 1190], ['BRUTE', 1450, 1130], ['SHOOTER', 1080, 900], ['BOMBER', 1000, 1120], ['BASIC', 1160, 1230]].map(e => V.enemy(...e));
        __vis.step(10); createExplosion(1330, 1190, '#e67e22', 30); v[1].hp = 0; player.rangeCooldown = 0; player.shoot(); __vis.step(4); player.meleeCooldown = 0; player.melee();`, 9);
    arena('scene/slam', `V.stage('fire'); const b = V.boss('TANK', 0.4); b.phase = 2; b.attackCooldown = 1e9; __vis.step(5); b.telegraphData = { x: b.x, y: b.y, radius: 150, type: 'CIRCLE' }; b.telegraphTimer = 60;`, 42);
    arena('scene/slam-after', `V.stage('fire'); const b = V.boss('TANK', 0.4); b.phase = 2; b.attackCooldown = 1e9; __vis.step(5); b.telegraphData = { x: b.x, y: b.y, radius: 150, type: 'CIRCLE' }; b.telegraphTimer = 60;`, 82);
    arena('scene/low-hp', `V.stage('ice'); player.hp = player.maxHp * 0.1;`);
    arena('scene/boss-intro', `V.stage('fire'); V.boss('TANK'); runState.bossIntroName = 'TANK'; runState.bossIntroTimer = 180;`, 100);
    arena('scene/boss-death', `V.stage('fire'); runState.bossDeathTimer = 180;`, 90);
    arena('ui/level-up', `V.stage('fire'); player.levelUp();`, 30);
    arena('ui/pause', `V.stage('fire'); __vis.step(5); togglePause();`, 30);
    arena('ui/shop', `V.stage('fire'); __vis.step(5); player.gold = 500; openShop();`, 30);
    arena('ui/game-over', `V.stage('fire'); __vis.step(5); gameOver();`, 60);

    arena('ui/victory', `V.stage('fire'); __vis.step(5); runState.wave = 101; gameOver(true);`, 60);
    arena('ui/chaos-shuffle', `V.stage('fire'); __vis.step(5); openChaosGamble();`, 30);
    const story = (id, more) => arena(`ui/${id}`, `V.stage('fire'); __vis.step(5); openStory({ id: 'visual', hero: 'FIRE', wave: 12, title: 'The bridge', type: 'NARRATIVE', text: 'The five friends reach the bridge. Below them the river burns, and on the other side somebody is waiting.'${more} });`, 60,
        { after: `document.getElementById('story-screen').style.display = 'none';` });
    story('story', '');
    story('story-choice', `, choices: [{ text: 'Cross the bridge', effect: 'HEAL' }, { text: 'Wait for the night', effect: 'DAMAGE' }]`);

    // The shots without an arena differ between runs (~0.1 %): the drifting dots start on real time.
    shots.push({ id: 'ui/main-menu', run: 'initMenu();', steps: 30 });
    // The menu's other shapes, put back afterwards.
    const menu = (id, run, undo) => shots.push({ id: `ui/main-menu-${id}`, run: `${run} initMenu();`, after: `${undo} initMenu();`, steps: 30 });
    menu('few-heroes', `V.stats = { ...BASE_HERO_STATS }; Object.keys(BASE_HERO_STATS).slice(5).forEach(h => delete BASE_HERO_STATS[h]);`, 'Object.assign(BASE_HERO_STATS, V.stats);');
    menu('saved-run', `saveData.savedRun = { mode: 'STORY', wave: 12, player: { type: 'water' } }; saveData.fire.storyCompleted = true; saveData.fire.prestige = 1;`,
        'saveData.savedRun = null; saveData.fire.storyCompleted = false; saveData.fire.prestige = 0;');
    menu('two-players', 'toggleCoopMode();', 'toggleCoopMode();');
    for (const [id, open, close] of MENU_SCREENS) shots.push({ id: `ui/${id}`, run: open, after: close, steps: 30 });
    shots.push({ id: 'scene/museum', run: 'openMuseum()', steps: 40, last: true });

    return shots;
}

module.exports = { buildShots, PAGE_HELPERS, DLC };
