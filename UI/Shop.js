import { menuIcon } from './menuIcons.js';
import { fmt, fact, openPage, keepFocus } from './menuKit.js';

const PERM_ICONS = { health: 'heart', greed: 'coins', power: 'sword', swift: 'shoe', defense: 'shield', wisdom: 'psycho' };

/** A price, and in words how much is missing. */
function priceTag(icon, cost, owned) {
    const missing = Math.ceil(cost - owned);
    return `<span class="m-price">${menuIcon(icon)}${fmt(cost)}${missing > 0 ? `<small>${fmt(missing)} too little</small>` : ''}</span>`;
}

const SHOP_POOL = [
    { id: 'dmg', icon: 'sword', name: 'Sharpening Stone', baseCost: 250, desc: '+5% Damage', action: () => { player.damageMultiplier += 0.05; player.runBuffs.damage += 0.05; } },
    { id: 'spd', icon: 'shoe', name: 'Light Boots', baseCost: 200, desc: '+5% Speed', action: () => { player.speedMultiplier += 0.05; player.runBuffs.speed += 0.05; } },
    { id: 'hp', icon: 'heart', name: 'Heart Container', baseCost: 300, desc: '+20 Max HP', action: () => { player.maxHp += 20; player.hp += 20; player.runBuffs.maxHp += 20; } },
    { id: 'cd', icon: 'time', name: 'Hourglass', baseCost: 350, desc: '-5% Cooldown', action: () => { player.cooldownMultiplier *= 0.95; player.runBuffs.cooldown += 0.05; } },
    { id: 'crit', icon: 'clover', name: 'Lucky Charm', baseCost: 400, desc: '+5% Crit Chance', action: () => { player.critChance += 0.05; } },
    { id: 'def', icon: 'shield', name: 'Iron Plating', baseCost: 400, desc: '+2% Dmg Reduction', action: () => { player.damageReduction = Math.min(0.75, player.damageReduction + 0.02); player.runBuffs.defense += 0.02; } },
    { id: 'range', icon: 'magnet', name: 'Magnet', baseCost: 150, desc: '+20 Pickup Range', action: () => { player.pickupRadius += 20; } }
];

class ShopUI {
    constructor() {
        this.currentShopItems = [];
    }

    // --- Permanent Shop Logic ---
    openPermShop() {
        openPage('perm-shop-screen');
        this.renderPermShop();
        if (window.setUIState) window.setUIState('PERMSHOP');
    }

    renderPermShop() {
        const gold = window.saveData.global.totalGold;
        document.getElementById('permGoldVal').textContent = fmt(gold);
        const container = document.getElementById('perm-shop-container');

        // A hero may bring an own set. Levels are stored by key and shared by all heroes.
        const heroLogic = window.gameContext.registries.getHero(window.selectedHeroType || 'fire');
        const upgrades = heroLogic?.permUpgrades || PERM_UPGRADES;

        keepFocus(container, () => container.replaceChildren(...Object.entries(upgrades).map(([key, up]) => {
            const level = window.saveData.metaUpgrades[key] || 0;
            const cost = Math.floor(up.baseCost * Math.pow(up.costMult, level));
            return this._offer({
                icon: PERM_ICONS[key] || 'sparkle', name: up.name, desc: `${up.desc} per level`,
                fact: fact(level, 'Level'), price: priceTag('coins', cost, gold), poor: gold < cost,
                onclick: () => this.buyPermUpgrade(key, cost),
            });
        })));
    }

    /** One line of a shop: what it is, what it does, what it costs. The whole line is the button. */
    _offer({ icon, name, desc, fact, price, poor, onclick }) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `m-row shop-offer${poor ? ' is-poor' : ''}`;
        row.innerHTML = `${icon ? menuIcon(icon) : ''}<span class="m-row-text"><b>${name}</b><small>${desc}</small></span>${fact}${price}`;
        row.onclick = onclick;
        return row;
    }

    buyPermUpgrade(key, cost) {
        if (window.saveData.global.totalGold >= cost) {
            window.saveData.global.totalGold -= cost;
            window.saveData.metaUpgrades[key] = (window.saveData.metaUpgrades[key] || 0) + 1;

            // Track Void Spending
            window.saveData.global.totalVoidGoldSpent = (window.saveData.global.totalVoidGoldSpent || 0) + cost;

            if (window.saveGame) window.saveGame(); // Or SaveManager.saveGame()
            this.renderPermShop();
            if (window.showNotification) window.showNotification("Upgrade Purchased!");

            // Check for Void Shop achievements
            if (window.checkAchievements) window.checkAchievements();
        } else {
            if (window.showNotification) window.showNotification("Not enough Total Gold!");
        }
    }

    closePermShop() {
        document.getElementById('perm-shop-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }

    // --- Chaos Shop Logic ---
    isChaosActive(effectId) {
        return window.saveData.chaos && window.saveData.chaos.active && window.saveData.chaos.active.includes(effectId);
    }

    openChaosShop() {
        openPage('chaos-shop-screen');
        this.renderChaosShop();
        if (window.setUIState) window.setUIState('CHAOSSHOP');
    }

    renderChaosShop() {
        // Ensure chaos data exists
        if (!window.saveData.chaos) window.saveData.chaos = { shards: 0, unlocked: [], active: [] };
        const { shards, unlocked, active } = window.saveData.chaos;

        document.getElementById('chaosShardsVal').textContent = shards;
        const container = document.getElementById('chaos-shop-container');

        keepFocus(container, () => container.replaceChildren(...CHAOS_EFFECTS.map(effect => {
            const owned = unlocked.includes(effect.id), on = active.includes(effect.id);
            const row = this._offer({
                name: effect.name, desc: effect.desc,
                fact: fact(`+${Math.round(effect.bonus * 100)}%`, 'Gold'),
                price: owned ? `<span class="m-toggle${on ? ' active' : ''}">${on ? 'On' : 'Off'}</span>` : priceTag('chaosShop', effect.cost, shards),
                poor: !owned && shards < effect.cost,
                onclick: () => owned ? this.toggleChaosEffect(effect.id) : this.buyChaosEffect(effect.id, effect.cost),
            });
            if (owned) row.setAttribute('aria-pressed', on);
            return row;
        })));
    }

    buyChaosEffect(id, cost) {
        if (window.saveData.chaos.shards >= cost) {
            window.saveData.chaos.shards -= cost;
            window.saveData.chaos.unlocked.push(id);
            if (window.saveGame) window.saveGame();
            this.renderChaosShop();
            if (window.showNotification) window.showNotification("Chaos Effect Unlocked!");
        } else {
            if (window.showNotification) window.showNotification("Not enough Chaos Shards!");
        }
    }

    toggleChaosEffect(id) {
        const index = window.saveData.chaos.active.indexOf(id);
        if (index > -1) {
            window.saveData.chaos.active.splice(index, 1);
            if (window.showNotification) window.showNotification("Effect Disabled");
        } else {
            window.saveData.chaos.active.push(id);
            if (window.showNotification) window.showNotification("Effect Enabled");
        }
        if (window.saveGame) window.saveGame();
        this.renderChaosShop();
    }

    closeChaosShop() {
        document.getElementById('chaos-shop-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }

    // --- In-Game Shop Logic ---
    openShop() {
        window.isShopping = true;
        document.getElementById('shop-screen').style.display = 'flex';

        // Generate Shop Items if new visit (empty list)
        if (!this.currentShopItems || this.currentShopItems.length === 0) {
            this.currentShopItems = [];
            // Always add Heal
            this.currentShopItems.push({
                id: 'heal',
                icon: 'poison',
                name: 'Health Potion',
                baseCost: 100,
                desc: 'Heal 50 HP',
                action: () => { player.hp = Math.min(player.hp + 50, player.maxHp); }
            });

            // Pick 3 random unique items from pool
            const pool = [...SHOP_POOL];
            for (let i = 0; i < 3; i++) {
                if (pool.length === 0) break;
                const idx = Math.floor(Math.random() * pool.length);
                this.currentShopItems.push(pool[idx]);
                pool.splice(idx, 1);
            }
        }

        this.renderShopItems();
        if (window.setUIState) window.setUIState('SHOP');
    }

    renderShopItems() {
        document.getElementById('shopGoldVal').textContent = fmt(player.gold);
        document.getElementById('shopHealthVal').textContent = Math.ceil(player.hp);
        document.getElementById('shopMaxHealthVal').textContent = Math.ceil(player.maxHp);

        const container = document.getElementById('shop-container');

        // Calculate Multipliers
        // Price increases with wave and items bought
        // Helpers for currentRunStats usage
        const itemsBought = (window.currentRunStats && window.currentRunStats.itemsBought) ? window.currentRunStats.itemsBought : 0;
        const wave = window.wave || 1;

        const waveMult = 1 + (wave * 0.1);
        const boughtMult = 1 + (itemsBought * 0.2); // 20% increase per item bought

        keepFocus(container, () => container.replaceChildren(...this.currentShopItems.map(item => {
            const cost = Math.floor(item.baseCost * waveMult * boughtMult);

            const card = document.createElement('button');
            card.type = 'button';
            card.className = `shop-item m-card${player.gold < cost ? ' is-poor' : ''}`;
            card.innerHTML = `
                ${menuIcon(item.icon)}
                <b>${item.name}</b>
                <span>${item.desc}</span>
                ${priceTag('coins', cost, player.gold)}
            `;
            card.onclick = () => {
                if (player.gold >= cost) {
                    player.gold -= cost;
                    if (window.currentRunStats) {
                        window.currentRunStats.moneySpent = (window.currentRunStats.moneySpent || 0) + cost;
                        window.currentRunStats.itemsBought = (window.currentRunStats.itemsBought || 0) + 1;
                    }

                    item.action();

                    if (window.showNotification) window.showNotification("Purchased!");
                    this.renderShopItems(); // Re-render to update prices and health
                } else {
                    if (window.showNotification) window.showNotification("Not enough Gold!");
                }
            };
            return card;
        })));
    }

    closeShop() {
        window.isShopping = false;
        document.getElementById('shop-screen').style.display = 'none';
        this.currentShopItems = []; // Reset for next shop
        if (window.advanceWave) window.advanceWave();
    }
}

const shopUI = new ShopUI();

// Global Functions for backwards compatibility
window.openPermShop = () => shopUI.openPermShop();
window.closePermShop = () => shopUI.closePermShop();
window.openChaosShop = () => shopUI.openChaosShop();
window.closeChaosShop = () => shopUI.closeChaosShop();
window.isChaosActive = (id) => shopUI.isChaosActive(id);
window.openShop = () => shopUI.openShop();
window.closeShop = () => shopUI.closeShop();
// window.buyPermUpgrade was used in onclicks, must expose
window.buyPermUpgrade = (key, cost) => shopUI.buyPermUpgrade(key, cost);
window.buyChaosEffect = (id, cost) => shopUI.buyChaosEffect(id, cost);
window.toggleChaosEffect = (id) => shopUI.toggleChaosEffect(id);

export { ShopUI, shopUI, SHOP_POOL };
export default shopUI;
