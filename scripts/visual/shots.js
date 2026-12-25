'use strict';

// The capture list: every biome, hero pose, enemy, elite, boss phase, weather,
// pickup and screen. Each shot is { id, run } where `run` is JavaScript evaluated
// in the game page after a fresh, seeded testing run started (`arena: true`) or
// on the main menu. `moves: true` shots fail when the game did not advance. Helpers used here live in `PAGE_HELPERS`.
//
// Content lists come from the running game (see `inventory` in electron-main.js),
// so a new hero, biome or boss is captured without touching this file.

// Evaluated once in the page. `V` = shot helpers.
const PAGE_HELPERS = `
window.V = {
    // Lone hero in the middle of an empty arena of the given biome.
    stage(biome) {
        TestingGrounds.clearAll();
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
    boss(id, hpFraction) {
        TestingGrounds.spawnBoss(id);
        const b = enemies[0];
        b.x = 1500; b.y = 1330;
        if (hpFraction) b.hp = b.maxHp * hpFraction;
        return b;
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
    traps(types) {
        arena.generate(arena.biomeType, 1, 'SPIKE'); // the Trap class itself is not global
        const T = arena.traps[0].constructor;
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
const SHOW = "['BASIC','SHOOTER','BRUTE','BOMBER','SHIELDER']";

function buildShots(inv) {
    const shots = [];
    const arena = (id, run, steps = 12, extra = {}) => shots.push({ id, arena: true, moves: !id.startsWith('ui/'), run, steps, ...extra });

    for (const b of inv.biomes) {
        arena(`biome/${b}`, `V.stage(${q(b)}); ${SHOW}.forEach((t, i) => V.enemy(t, 1300 + i * 100, 1330));`, 30);
    }
    arena('world/traps', `V.stage('metal'); V.traps(${JSON.stringify(TRAPS)});`);
    arena('world/edge', `V.stage('fire'); player.x = 120; player.y = 120;`);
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
    for (const t of inv.elites) {
        arena(`elite/${t}`, `V.stage('metal'); V.elite(${q(t)}, 1500, 1360);`, 24);
    }
    for (const b of inv.bosses) {
        arena(`boss/${b}`, `V.stage('metal'); V.boss(${q(b)});`, 40);
        arena(`boss/${b}-low`, `V.stage('metal'); V.boss(${q(b)}, 0.25);`, 70);
    }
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

module.exports = { buildShots, PAGE_HELPERS };
