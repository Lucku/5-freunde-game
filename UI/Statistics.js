import { fmt, openPage } from './menuKit.js';

class StatisticsUI {
    openStatistics() {
        openPage('highscore-screen');

        const { stats, global } = window.gameContext.saveData;
        const time = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        const lifetime = this.calculateTotalTimeAndHeroes();

        const records = [
            ['Longest run', time(stats.timeSurvived || 0)],
            ['Waves cleared', fmt(stats.wavesCleared)],
            ['Level reached', fmt(stats.levelReached)],
            ['Enemies killed', fmt(stats.enemiesKilled)],
            ['Bosses killed', fmt(stats.bossesKilled)],
            ['Best combo', fmt(stats.maxCombo)],
            ['Damage dealt', fmt(stats.damageDealt)],
            ['Damage taken', fmt(stats.damageTaken)],
            ['Shots fired', fmt(stats.missilesFired)],
            ['Gold gained', fmt(stats.moneyGained)],
            ['Gold spent', fmt(stats.moneySpent)],
        ];
        const totals = [
            ['Play time', lifetime.formattedTime],
            ['Runs', fmt(global.totalGames)],
            ['Highest wave', fmt(global.maxWave)],
            ['Enemies killed', fmt(global.totalKills)],
            ['Bosses killed', fmt(global.totalBosses)],
            ['Damage dealt', fmt(global.totalDamage)],
            ['Gold in the void shop', fmt(global.totalGold)],
            ['Most played hero', lifetime.mostPlayed],
            ['Least played hero', lifetime.leastPlayed],
        ];
        const table = (title, rows) => `<section><h2 class="m-h2">${title}</h2><table class="m-table">${
            rows.map(([name, value]) => `<tr class="stat-row"><td>${name}</td><td>${value}</td></tr>`).join('')}</table></section>`;
        document.getElementById('highscore-content').innerHTML = table('Best in a single run', records) + table('All runs together', totals);

        if (window.setUIState) window.setUIState('HIGHSCORE');
    }

    closeStatistics() {
        document.getElementById('highscore-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }

    calculateTotalTimeAndHeroes() {
        // Time
        const totalSeconds = window.gameContext.saveData.global.totalTimePlayed || 0;
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const formattedTime = `${hours}h ${minutes}m`;

        // Heroes
        const runs = window.gameContext.saveData.global.heroRuns || {};
        const allStats = window.gameContext.saveData; // To check unlocked heroes

        let maxVal = -1;
        let minVal = Infinity;
        let maxHero = "None";
        let minHero = "None";

        // Filter heroes to those that exist in saveData root (excluding global, etc.)
        const heroKeys = Object.keys(allStats).filter(k => 
            allStats[k] && typeof allStats[k] === 'object' && 'unlocked' in allStats[k]
        );

        if (heroKeys.length > 0) {
            // Find Most Played
            let hasRuns = false;
            for (const h of heroKeys) {
                const count = runs[h] || 0;
                if (count > maxVal) {
                    maxVal = count;
                    maxHero = h;
                    hasRuns = true;
                }
            }
            if (!hasRuns) maxHero = "None";

            // Find Least Played (only among unlocked heroes that have actually been played)
            const playedHeroes = heroKeys.filter(h => allStats[h].unlocked && (runs[h] || 0) > 0);

            if (playedHeroes.length > 0) {
                for (const h of playedHeroes) {
                    const count = runs[h] || 0;
                    if (count < minVal) {
                        minVal = count;
                        minHero = h;
                    }
                }
            } else {
                minHero = "None";
            }
            
            // Format Names
            const fmt = (s) => s === 'None' ? s : s.charAt(0).toUpperCase() + s.slice(1);
            maxHero = fmt(maxHero);
            minHero = fmt(minHero);
        }

        return { formattedTime, mostPlayed: maxHero, leastPlayed: minHero };
    }
}

const statisticsUI = new StatisticsUI();
// Bind Global
window.openStatistics = () => statisticsUI.openStatistics();
window.closeStatistics = () => statisticsUI.closeStatistics();

// Backward Compatibility
window.openHighScores = () => statisticsUI.openStatistics();
window.closeHighScores = () => statisticsUI.closeStatistics();

export { StatisticsUI, statisticsUI };
export default statisticsUI;
