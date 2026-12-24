// Explicit imports for symbols previously read off window shims.
import { emojiIcon } from './menuIcons.js';
import { setMenuHero } from './menuKit.js';
import { applyUpgrade } from '../core/upgrades.js';
import { TelemetryManager } from '../Managers/TelemetryManager.js';

class LevelUpUI {
    constructor() {
        this.waiting = []; // [player, options] of level-ups that come next
    }

    // Displays the Level Up screen with options
    // Delegated from Player.levelUp() usually
    showLevelUp(player, options) {
        const container = document.getElementById('upgrade-options');
        if (!container) return;

        // One step can bring two level-ups, for example when a boss pays both players.
        // Online the server sends them one by one, and repeats one after a reconnect.
        if (window.uiState === 'LEVELUP' && !window.isOnlineMode) {
            this.waiting.push([player, options]);
            return;
        }
        window.levelingUpPlayer = player; // whose controller chooses

        // In co-op the screen says whose turn it is and wears that hero's colour.
        const onlineGuest = typeof isOnlineGuest !== 'undefined' && isOnlineGuest && player === window.player;
        const who = onlineGuest ? 'Your turn: choose' : !window.isCoopMode ? 'Choose' : `Player ${player === window.player2 ? 2 : 1}: choose`;
        document.getElementById('levelup-prompt').textContent = `${who} an upgrade`;
        setMenuHero(player.type, document.getElementById('levelup-screen'));

        container.innerHTML = '';

        // Allow hero to completely replace the option list (e.g. Time hero's Fast Forward / Reverse)
        const _hlCustom = window.gameContext.registries.callHero(player.type, 'getCustomLevelUpOptions', player, options);
        if (_hlCustom !== undefined) options = _hlCustom;

        options.forEach(opt => {
            let displayOpt = { ...opt };

            // Allow Hero to Modify Option (Description/Icon)
            const _hlMod = window.gameContext.registries.callHero(player.type, 'modifyUpgradeOption', player, displayOpt);
            if (_hlMod !== undefined) displayOpt = _hlMod;

            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'upgrade-card m-card';
            card.innerHTML = `
                ${emojiIcon(displayOpt.icon)}
                <b class="upgrade-title">${displayOpt.title}</b>
                <span class="upgrade-desc">${displayOpt.desc}</span>
            `;
            card.onclick = () => this.chooseUpgrade(opt.id, player, displayOpt.title);
            container.appendChild(card);
        });

        document.getElementById('levelup-screen').style.display = 'flex';
        if (window.setUIState) window.setUIState('LEVELUP');

        if (typeof audioManager !== 'undefined') {
            const heroKey = `level_up_${player.type}`;
            audioManager.play(audioManager.tracks[heroKey] ? heroKey : 'level_up');
        }
    }

    chooseUpgrade(type, player, displayTitle) {
        // Online: send choice directly to server (server is now authoritative)
        if (typeof isOnlineMode !== 'undefined' && isOnlineMode && player === window.player) {
            window.networkManager?.send({ type: 'LEVEL_UP_CHOICE', choice: type });
        }

        // Track for the end-of-run breakdown — only log P1 picks (P2/AI/host
        // companion picks come through different paths and aren't part of the
        // local player's narrative).
        if (player === window.player && typeof currentRunStats !== 'undefined') {
            const _wave = (typeof wave !== 'undefined') ? wave : 0;
            const _t = Math.floor((Date.now() - (currentRunStats.startTime || Date.now())) / 1000);
            const _title = displayTitle || this._upgradeTitle(type, player);
            if (!currentRunStats.upgradesPicked) currentRunStats.upgradesPicked = [];
            currentRunStats.upgradesPicked.push({ wave: _wave, timeSec: _t, id: type, title: _title });
            if (!window.isTestingMode) TelemetryManager.track('level_up', { hero: player.type, wave: _wave, timeSec: _t, upgradePicked: type });
        }

        // Hero-specific upgrade logic (e.g. SpiritHero.applyUpgrade) first, then
        // the built-in table — the same code the online server applies.
        const applied = applyUpgrade(player, type, {
            heroLogic: window.gameContext.registries.getHero(player.type),
            onTransform: (p) => {
                if (window.showNotification) window.showNotification(`${p.currentForm} ACTIVATED!`);
                if (window.createExplosion) window.createExplosion(p.x, p.y, '#fff');
                if (typeof audioManager !== 'undefined') audioManager.playHeroExclamation(p.type, 'ultimate');
            },
        });
        if (!applied) console.log("Unknown Upgrade Type: " + type);

        window.isLevelingUp = false;
        document.getElementById('levelup-screen').style.display = 'none';
        if (typeof window._afterUpgradeChosen === 'function') window._afterUpgradeChosen();
        else if (window.setUIState) window.setUIState('GAME');

        const next = this.waiting.shift();
        if (next) {
            window.isLevelingUp = true;
            window._syncSoundBiomeMusic?.();
            this.showLevelUp(...next);
        }
    }
}

// Resolve a friendly title for an upgrade id — preferred over showing the raw
// 'cooldown' / 'radius' tokens on the end-of-run breakdown.
LevelUpUI.prototype._upgradeTitle = function (id, player) {
    const builtIn = {
        health: 'Vitality', radius: 'Blast Radius', projectile: 'Multishot',
        speed: 'Swiftness', cooldown: 'Haste', defense: 'Iron Skin',
        damage: 'Power', luck: 'Fortune', crit: 'Lethality', transform: 'Ultimate Form',
    };
    if (builtIn[id]) return builtIn[id];
    // Hero-specific upgrade pools (e.g. SpiritHero) expose an upgradePool array
    const hl = window.gameContext.registries.getHero(player && player.type);
    if (hl && Array.isArray(hl.upgradePool)) {
        const found = hl.upgradePool.find(u => u.id === id);
        if (found && found.title) return found.title;
    }
    return id;
};

const levelUpUI = new LevelUpUI();
window.levelUpUI = levelUpUI;

export { LevelUpUI, levelUpUI };
export default levelUpUI;
