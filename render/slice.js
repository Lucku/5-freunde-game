// slice.js — the part of the game that is finished in the new look: the Fire
// hero in the Volcano against BASIC, SHOOTER, BRUTE and BOMBER, a TANK at the
// end of every wave. Started with the launch option `--slice` (`npm run slice`).
//
// It is a custom map like any other, so all rules and level-ups are the ones of
// the game. The arena is always the same one.

const POOL = ['BASIC', 'BASIC', 'BASIC', 'SHOOTER', 'SHOOTER', 'BRUTE', 'BOMBER'];

const BLOCKS = [ // x, y, width, height
    [1060, 1160, 200, 200], [1780, 1100, 100, 100], [1840, 1700, 200, 200], [1140, 1780, 100, 100],
    [560, 760, 300, 100], [2180, 640, 200, 200], [480, 1480, 100, 300], [2440, 1400, 100, 300],
    [740, 2240, 200, 200], [1480, 2360, 300, 100], [2260, 2220, 200, 200], [1420, 480, 100, 200],
];

const MAP = {
    name: 'Volcano slice', biomeType: 'fire', biomeZones: [], traps: [], // traps still have their old look
    obstacles: BLOCKS.map(([x, y, w, h]) => ({ x, y, w, h, biomeType: 'fire' })),
    waveConfig: { waveCount: 5, enemiesPerWave: 14, bossType: 'TANK', enemyPool: POOL },
};

/** Nothing of it is saved (saveGame in game.js), so every way out starts the page afresh. */
function watchTheWayOut() {
    setInterval(() => {
        if (document.getElementById('start-screen').getClientRects().length) location.href = location.pathname; // back in the menu
        for (const b of document.querySelectorAll('.game-over-play-btn')) b.onclick = () => location.reload();
    }, 200);
}

export async function runSlice() {
    // The boss brings company of any type. Here it is one of the four.
    window.getBiomeEnemyType = () => POOL[Math.floor(window.runState.rng() * POOL.length)];
    window.saveData.story = { ...window.saveData.story, enabled: false }; // its events bring other enemies
    window.selectedHeroType = 'fire';
    window.pendingCustomMap = MAP;
    document.getElementById('menu-overlay').style.display = 'none';
    await window.startGame('WORKSHOP');
    watchTheWayOut();
}
