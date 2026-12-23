// stage.js — an empty arena for the tools that run inside the game: benchmark.js
// and viewer.js.

/** Start an endless testing run, past all menus. */
export async function enterStage(hero = 'fire') {
    if (!gameRenderer.active) throw new Error('the GPU renderer is off or not available');
    window.selectedHeroType = hero;
    document.getElementById('menu-overlay').style.display = 'none';
    window.isTestingMode = true;
    await startGame('TESTING');
    window.gamePaused = false;
    window.setUIState('GAME');
}

/** The hero alone in the middle of a biome, invincible, with nobody at the controls. */
export function clearStage(biome) {
    TestingGrounds.clearAll();
    window.currentBiomeType = biome;
    arena.generate(biome, 1);
    Object.assign(player, { x: 1500, y: 1500, aimAngle: 0, isInvincible: true, xp: 0, maxXp: 1e9 }); // no level-ups: they pause
    player.controller = { getInput: () => ({ x: 0, y: 0, aimAngle: player.aimAngle, usingGamepad: true }) };
    window.waveTimer = 1e9;
}
