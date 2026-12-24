import { getHeroProfile } from './heroRoster.js';
import { fact, heroSymbol, openPage } from './menuKit.js';

const line = (name, value) => `<tr class="stat-row"><td>${name}</td><td>${value}</td></tr>`;
const none = text => `<tr><td class="m-note">${text}</td></tr>`;

class HeroDetailsUI {
    // --- Hero Details Screen Logic ---
    openHeroDetails() {
        openPage('stats-screen');
        this.renderStatsScreen();
        if (window.setUIState) window.setUIState('STATS');
    }

    closeHeroDetails() {
        document.getElementById('stats-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }

    renderStatsScreen() {
        // Safety check for selectedHeroType
        const heroType = window.selectedHeroType || 'fire';
        document.getElementById('stats-hero-title').textContent = getHeroProfile(heroType).name;
        document.getElementById('stats-hero-symbol').innerHTML = heroSymbol(heroType);

        // 1. Initialize Accumulators
        const totals = {
            damage: 0,      // %
            healthPct: 0,   // %
            healthFlat: 0,  // Flat
            speed: 0,       // %
            cooldown: 0,    // %
            defense: 0,     // %
            gold: 0,        // % (Greed)
            xp: 0,          // % (Wisdom)
            luck: 0,        // %
            projectiles: 0, // Flat
            revives: 0      // Flat
        };

        // --- A. VOID SHOP (Meta Upgrades) ---
        let voidHtml = '';
        if (typeof PERM_UPGRADES !== 'undefined' && window.gameContext.saveData && window.gameContext.saveData.metaUpgrades) {
            for (const key in PERM_UPGRADES) {
                const level = window.gameContext.saveData.metaUpgrades[key] || 0;
                if (level > 0) {
                    let effect = "";
                    if (key === 'health') { totals.healthFlat += level * 5; effect = `+${level * 5} max health`; }
                    if (key === 'power') { totals.damage += level; effect = `+${level}% damage`; }
                    if (key === 'swift') { totals.speed += level; effect = `+${level}% speed`; }
                    if (key === 'greed') { totals.gold += level * 5; effect = `+${level * 5}% gold`; }
                    if (key === 'defense') { totals.defense += level; effect = `+${level}% defense`; }
                    if (key === 'wisdom') { totals.xp += level * 2; effect = `+${level * 2}% XP`; }

                    voidHtml += line(`${PERM_UPGRADES[key].name}, level ${level}`, effect);
                }
            }
        }
        if (voidHtml === '') voidHtml = none('Nothing bought yet');
        const voidListFn = document.getElementById('stats-void-list');
        if (voidListFn) voidListFn.innerHTML = voidHtml;

        // --- B. ACHIEVEMENTS ---
        let achHtml = '';
        if (window.gameContext.saveData && window.gameContext.saveData.global.unlockedAchievements) {
            window.gameContext.saveData.global.unlockedAchievements.forEach(id => {
                const ach = ACHIEVEMENTS.find(a => a.id === id);
                if (ach) {
                    const val = ach.bonus.val;
                    let effect = "";

                    if (ach.bonus.type === 'damage') { totals.damage += val * 100; effect = `+${(val * 100).toFixed(0)}% damage`; }
                    if (ach.bonus.type === 'health') { totals.healthPct += val * 100; effect = `+${(val * 100).toFixed(0)}% health`; }
                    if (ach.bonus.type === 'speed') { totals.speed += val * 100; effect = `+${(val * 100).toFixed(0)}% speed`; }
                    if (ach.bonus.type === 'cooldown') { totals.cooldown += val * 100; effect = `+${(val * 100).toFixed(0)}% shorter cooldown`; }
                    if (ach.bonus.type === 'gold') { totals.gold += val * 100; effect = `+${(val * 100).toFixed(0)}% gold`; }
                    if (ach.bonus.type === 'defense') { effect = `+${(val * 100).toFixed(0)}% defense`; }

                    achHtml += line(ach.title, effect || ach.bonus.text);
                }
            });
        }
        if (achHtml === '') achHtml = none('Nothing unlocked yet');
        const achListFn = document.getElementById('stats-ach-list');
        if (achListFn) achListFn.innerHTML = achHtml;

        // --- C. SKILL TREE ---
        let treeHtml = '';
        // Assuming generateHeroSkillTree is global or we move it here?
        // If it logic, it should probably be available.
        // For now, let's assume it's global or attached to window.
        // If moved, we call it via appropriate referencing.
        if (typeof window.generateHeroSkillTree === 'function') {
            const treeData = window.generateHeroSkillTree(heroType);
            const unlockedCount = window.gameContext.saveData[heroType].unlocked;

            const treeStats = { damage: 0, health: 0, speed: 0, cooldown: 0, defense: 0, projectiles: 0, other: [] };

            for (let i = 0; i < unlockedCount; i++) {
                const node = treeData[i];
                if (node.type === 'DAMAGE') { treeStats.damage += node.value; totals.damage += node.value * 100; }
                else if (node.type === 'HEALTH') { treeStats.health += node.value; totals.healthPct += node.value * 100; }
                else if (node.type === 'SPEED') { treeStats.speed += node.value; totals.speed += node.value * 100; }
                else if (node.type === 'COOLDOWN') { treeStats.cooldown += node.value; totals.cooldown += node.value * 100; }
                else if (node.type === 'ARMOR') { treeStats.defense += node.value; totals.defense += node.value * 100; }
                else if (node.type === 'SPLIT' || node.type === 'PIERCE') {
                    treeStats.projectiles += node.value;
                    totals.projectiles += node.value;
                    treeStats.other.push(node.desc);
                }
                else {
                    treeStats.other.push(node.desc);
                }
            }

            if (treeStats.damage > 0) treeHtml += line('Damage', `+${(treeStats.damage * 100).toFixed(0)}%`);
            if (treeStats.health > 0) treeHtml += line('Health', `+${(treeStats.health * 100).toFixed(0)}%`);
            if (treeStats.speed > 0) treeHtml += line('Speed', `+${(treeStats.speed * 100).toFixed(0)}%`);
            if (treeStats.cooldown > 0) treeHtml += line('Cooldown', `-${(treeStats.cooldown * 100).toFixed(0)}%`);
            if (treeStats.defense > 0) treeHtml += line('Defense', `+${(treeStats.defense * 100).toFixed(0)}%`);

            const uniqueNodes = [...new Set(treeStats.other)];
            uniqueNodes.forEach(desc => {
                if (desc) treeHtml += line('Special', desc);
            });

            if (unlockedCount === 0) treeHtml = none('No skills unlocked yet');
        }
        const treeListFn = document.getElementById('stats-tree-list');
        if (treeListFn) treeListFn.innerHTML = treeHtml;

        // --- D. RENDER TOTALS ---
        document.getElementById('stats-summary-grid').innerHTML = [
            fact(`+${totals.damage.toFixed(0)}%`, 'Damage'),
            fact(`+${totals.healthPct.toFixed(0)}%, +${totals.healthFlat}`, 'Health'),
            fact(`+${totals.speed.toFixed(0)}%`, 'Speed'),
            fact(`${totals.cooldown > 0 ? '-' : ''}${totals.cooldown.toFixed(0)}%`, 'Cooldown'),
            fact(`+${totals.defense.toFixed(0)}%`, 'Defense'),
            fact(`+${totals.gold.toFixed(0)}%`, 'Gold'),
            fact(`+${totals.xp.toFixed(0)}%`, 'XP'),
            fact(`+${totals.projectiles}`, 'Projectiles'),
            fact(window.gameContext.saveData[heroType].prestige, 'Hard mode'),
        ].join('');
    }
}

// Instantiate and expose
const heroDetailsUI = new HeroDetailsUI();

// Global Functions
window.openHeroDetails = () => heroDetailsUI.openHeroDetails();
window.closeHeroDetails = () => heroDetailsUI.closeHeroDetails();

// Backwards compatibility
window.openStats = () => heroDetailsUI.openHeroDetails();
window.closeStats = () => heroDetailsUI.closeHeroDetails();

export { HeroDetailsUI, heroDetailsUI };
export default heroDetailsUI;

