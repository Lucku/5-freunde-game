// Explicit imports for symbols previously read off window shims.
import { FloatingText } from './Entities/FloatingText.js';
import { Particle } from './Entities/Particle.js';
import { Projectile } from './Entities/Projectile.js';
import { drawHeroSprite, cachedRadial } from './Utils.js';
import { ACHIEVEMENTS } from './Constants.js';

import { MeleeSwipe } from './Entities/MeleeSwipe.js';
import { HumanController } from './Entities/PlayerController.js'; // Was window.HumanController
import { runState } from './RunState.js'; // Seeded RNG for deterministic crit/spread
import { TutorialMode } from './TutorialMode.js';
import { viewNow } from './core/viewClock.js';
import { drawFires, lightFire, tickFires } from './core/systems/burningGround.js';
import {
    applyBleed, applyDrowsy, applyPoison, burn, drowsyStacks, evades, fireMult, hasRune, isRevealed, refreshDrowsy, reveal, slow,
    tookHit,
} from './core/systems/statusEffects.js';

// Uniform Fisher–Yates over the seeded RNG. Replaces the biased
// `sort(() => 0.5 - Math.random())` shuffle used for level-up options, which
// both skewed the distribution and broke daily/weekly/replay determinism.
function _shuffleUpgradePool(src) {
    const pool = [...src];
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(runState.rng() * (i + 1));
        const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    return pool;
}

class Player {
    constructor(type, isCPU = false) {
        this.type = type;
        this._world = null;
        this.isCPU = isCPU; // Flag for UI suppression
        this.stats = getHeroStats(type);
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.radius = 20;
        this.maxHp = this.stats.hp;
        this.hp = this.maxHp;
        this.rangeCooldown = 0;
        this.meleeCooldown = 0;
        this.meleeMaxCooldown = this.stats.meleeCd;
        this.meleeRadius = 80 * (this.stats.meleeRadiusMult || 1);
        this.level = 1;
        this.xp = 0;
        this.maxXp = 100;
        this.extraProjectiles = this.stats.extraProjectiles || 0;
        this.buffs = { speed: 0, multi: 0, autoaim: 0 };

        // New Stats
        this.damageReduction = this.stats.defense || 0;
        this.damageMultiplier = 1;
        this.maskChance = 0.01;
        this.speedMultiplier = 1;
        this.trapSpeedMod = 1; // Added for traps
        this.cooldownMultiplier = 1;
        this.gold = 0;
        this.goldMultiplier = this.stats.goldMultiplier || 1;

        // Debug
        this.isInvincible = false;

        // Apply Meta Greed
        this.goldMultiplier += (saveData?.metaUpgrades?.greed || 0) * 0.05;

        // Apply Chaos Gold Bonus
        if (saveData.chaos && saveData.chaos.active) {
            saveData.chaos.active.forEach(id => {
                const effect = CHAOS_EFFECTS.find(e => e.id === id);
                if (effect) {
                    this.goldMultiplier += effect.bonus;
                }
            });
        }

        // Biome Modifier
        this.biomeSpeedMod = 1;

        // Crit Stats
        this.critChance = 0.05 + (this.stats.critChance || 0); // 5% base + skill tree
        this.critMultiplier = 1.5; // 150% damage

        // Run Buff Tracking
        this.runBuffs = {
            damage: 0,
            maxHp: 0,
            speed: 0,
            cooldown: 0,
            defense: 0,
            projectiles: 0,
            luck: 0
        };

        // Combo
        this.combo = 0;
        this.comboTimer = 0;

        // Transformation Logic
        this.transformActive = false;
        this.currentForm = 'NONE';

        // Dash Properties
        this.dashCooldown = 0;
        this.dashMaxCooldown = 180;
        this.isDashing = false;
        this.dashFrames = 0;

        // Special Ability
        this.specialCooldown = 0;
        this.specialMaxCooldown = 600; // 10 seconds default
        this.invincibleTimer = 0;
        this.setupSpecial();

        // Controller Support
        this.aimAngle = 0;
        this.usingGamepad = false;
        this.pauseDebounce = 0;
        this.moveInput = { x: 0, y: 0 };

        // (Achievement gold bonus is already folded into stats.goldMultiplier by
        // getHeroStats — re-adding it here double-counted every gold achievement.)

        // Chaos Effects (Constructor)
        if (typeof isChaosActive === 'function') {
            if (isChaosActive('TINY_PLAYER')) this.radius *= 0.5;
            if (isChaosActive('ONE_HIT')) {
                this.maxHp = 1;
                this.hp = 1;
            }
        }

        // Ability buff for everyone in play (The Unveiling)
        this.empowerTimer = 0;
        this.empowerMult = 1;

        this.fires = []; // burning ground this player left behind

        // Physics State for Slippery
        this.vx = 0;
        this.vy = 0;

        // Animation state
        this._lean          = 0;
        this._fireAnimTimer = 0;

        // DLC Hero Initialization
        if (window.HERO_LOGIC && window.HERO_LOGIC[this.type]) {
            window.HERO_LOGIC[this.type].init(this);
        }
        this.baseCritChance = this.critChance; // hero, skill tree and runes, without what the run adds

        // Input Controller
        if (this.isCPU) {
            // Controller will be assigned by spawner usually, but nice to have distinct check
            this.controller = null;
        } else {
            this.controller = new HumanController(0); // Default to P1 Human
        }
    }

    /** `mult` times the damage for `frames`, on top of whatever else raises it. */
    empower(mult, frames) {
        if (this.empowerTimer <= 0) {
            this.empowerMult = mult;
            this.damageMultiplier *= mult;
        }
        this.empowerTimer = Math.max(this.empowerTimer, frames);
    }

    gainGold(amount) {
        this.gold += amount;
        if (window.HERO_LOGIC && window.HERO_LOGIC[this.type] && window.HERO_LOGIC[this.type].onGainGold) {
            window.HERO_LOGIC[this.type].onGainGold(this, amount);
        }
    }

    gainXp(amount) {
        let mult = this.stats.xpMultiplier || 1;
        if (typeof isEvilMode !== 'undefined' && isEvilMode && typeof EvilMode !== 'undefined') {
            mult *= EvilMode.getXpMultiplier();
        }
        this.xp += amount * mult;
        if (this.xp >= this.maxXp) {
            this.xp -= this.maxXp;
            this.levelUp();
        }
    }

    addCombo() {
        const _w = this._world ?? window._world;
        const { currentRunStats } = _w ?? {};
        this.combo++;
        if (currentRunStats && this.combo > currentRunStats.maxCombo) currentRunStats.maxCombo = this.combo;
        this.comboTimer = (typeof GAMEPLAY !== 'undefined') ? GAMEPLAY.COMBO_TIMEOUT_FRAMES : 240; // 4 seconds

        // Combo Buffs (multiplicative on top of meta/achievement bonuses set in constructor)
        if (this._goldMultBase === undefined) this._goldMultBase = this.goldMultiplier;
        let comboMult = 1;
        if (this.combo > 50) comboMult = 2;
        else if (this.combo > 25) comboMult = 1.5;
        this.goldMultiplier = this._goldMultBase * comboMult;
    }

    resetCombo() {
        this.combo = 0;
        this.comboTimer = 0;
        this.goldMultiplier = 1;
    }

    levelUp() {
        if (typeof isPlayerDying !== 'undefined' && isPlayerDying) return; // Prevent level up during death animation

        this.level++;
        this.maxXp = Math.floor(this.maxXp * 1.2);
        isLevelingUp = true;

        this.playLevelUpFx();

        let options = [];

        if (this.level % 10 === 0) {
            const formName = this.getFormName();
            let desc = `Transform into ${formName}! Lasts until you take damage.`;
            if (this.type === 'earth') desc = `Transform into ${formName}! Lasts 15 seconds. Unstoppable Momentum.`;

            const transformOption = {
                id: 'transform',
                title: 'ULTIMATE FORM',
                desc: desc,
                icon: '🌟'
            };

            // Check for Hero-Specific Upgrade Pool
            let currentPool = UPGRADE_POOL;
            if (window.HERO_LOGIC && window.HERO_LOGIC[this.type] && window.HERO_LOGIC[this.type].upgradePool) {
                currentPool = window.HERO_LOGIC[this.type].upgradePool;
            }

            const pool = _shuffleUpgradePool(currentPool);
            options = [transformOption, pool[0]];
        } else {
            // Check for Hero-Specific Upgrade Pool
            let currentPool = UPGRADE_POOL;
            if (window.HERO_LOGIC && window.HERO_LOGIC[this.type] && window.HERO_LOGIC[this.type].upgradePool) {
                currentPool = window.HERO_LOGIC[this.type].upgradePool;
            }

            const pool = _shuffleUpgradePool(currentPool);
            options = pool.slice(0, 2);
        }

        // Online host: intercept level-up routing
        if (typeof isOnlineHost !== 'undefined' && isOnlineHost) {
            if (this === window.player2) {
                // Guest's character leveled up — relay options to guest, don't show local UI
                window._onlineP2LevelUpOptions = options;
                window.networkManager?.relay({ type: 'LEVEL_UP', player: 'p2', options });
                window.levelingUpPlayer = this;
                // isLevelingUp stays true; game pauses until LEVEL_UP_CHOICE comes back
                return;
            } else {
                // Host's own character leveling — tell guest to show wait overlay
                window.networkManager?.relay({ type: 'PARTNER_LEVELING' });
            }
        }

        if (typeof window._syncSoundBiomeMusic === 'function') window._syncSoundBiomeMusic();
        if (window.levelUpUI) {
            window.levelUpUI.showLevelUp(this, options);
        } else {
            console.error("LevelUpUI not initialized");
        }
    }

    // Level-up presentation (run breakdown entry, rumble, aura, voice line).
    // Separate from levelUp() so an online client can play it when the
    // server, which runs levelUp(), says this player leveled.
    playLevelUpFx() {
        // End-of-run breakdown — note the level-up moment for the local player.
        if (this === window.player && typeof currentRunStats !== 'undefined' && currentRunStats.keyMoments) {
            const _t = Math.floor((Date.now() - (currentRunStats.startTime || Date.now())) / 1000);
            currentRunStats.keyMoments.push({ wave: (typeof wave !== 'undefined') ? wave : 0, timeSec: _t, kind: 'level_up', label: `Lv ${this.level}` });
        }
        // Level-up — soft upward pulse
        if (typeof triggerImpact !== 'undefined') triggerImpact(2, 8, 0.05, 0.22, 280);

        if (window.spawnLevelUpAura) {
            const heroColor = (typeof BASE_HERO_STATS !== 'undefined' && BASE_HERO_STATS[this.type])
                ? BASE_HERO_STATS[this.type].color : '#ffffff';
            window.spawnLevelUpAura(this.x, this.y, heroColor);
        }

        // 60% chance to play a level-up exclamation (skips if another line is already playing)
        if (Math.random() < 0.6) {
            const _wLU = this._world ?? window._world;
            _wLU?.audioManager?.playHeroExclamation(this.type, 'level_up');
        }
    }

    getFormName() {
        if (this.type === 'ice') return 'BLACK ICE';
        if (this.type === 'fire') return 'LAVA';
        if (this.type === 'metal') return 'IRON';
        if (this.type === 'plant') return 'CREEPER';
        if (this.type === 'water') return 'OCEAN';
        if (this.type === 'black') return 'THE SHADOW';
        if (this.type === 'earth') return 'OBSIDIAN GOLEM';
        if (this.type === 'green_goblin') return 'MANIC GOBLIN';
        if (this.type === 'makuta') return 'SHADOW GOD';
        return 'ULTIMATE';
    }

    dash() {
        const _w = this._world ?? window._world;
        const { audioManager, createExplosion, particles } = _w ?? {};
        // Chaos Hook
        if (typeof isChaosShuffleMode !== 'undefined' && isChaosShuffleMode) checkChaosEvent('DASH');

        // Mutator: No Dash
        if (typeof activeMutators !== 'undefined' && activeMutators.some(m => m.id === 'NO_DASH')) return;

        if (this.dashCooldown > 0 || this.isDashing) return;

        // Note: Controller already provides dx,dy via getInputs which are stored in this.moveInput eventually in update(), 
        // but existing logic reads this.moveInput properties. 
        // We need to ensure moveInput is updated before dash() is called if we call it from controller input loop.

        const dx = this.moveInput.x;
        const dy = this.moveInput.y;

        /*
        // Keyboard fallback if moveInput is zero (though update handles this)
        if (dx === 0 && dy === 0) {
            if (keys['w'] || keys['arrowup']) dy = -1;
            if (keys['s'] || keys['arrowdown']) dy = 1;
            if (keys['a'] || keys['arrowleft']) dx = -1;
            if (keys['d'] || keys['arrowright']) dx = 1;
        }
        */

        if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
            this.isDashing = true;
            this.dashFrames = 10;
            this.dashCooldown = this.dashMaxCooldown;
            if (this.type === 'void') audioManager?.play('dash_void');
            else audioManager?.play('dash');
            createExplosion(this.x, this.y, '#fff');
            if (typeof isTutorialMode !== 'undefined' && isTutorialMode) TutorialMode.onDash();
            // Dash — quick high-frequency buzz, no low rumble
            if (typeof triggerImpact !== 'undefined') triggerImpact(1.5, 4, 0.25, 0.0, 65);
        }
    }

    setupSpecial() {
        // Evil Mode villain heroes: delegate special to HERO_LOGIC
        if (this.type === 'green_goblin' || this.type === 'makuta') {
            const hl = window.HERO_LOGIC && window.HERO_LOGIC[this.type];
            if (hl) {
                this.specialMaxCooldown = 720; // 12 s
                this.specialName = this.type === 'makuta' ? 'VOID BLINK' : 'GLIDER DIVE';
                this.customSpecial = () => hl.customSpecial(this);
                if (!this.isCPU) {
                    const iconEl = document.getElementById('special-icon');
                    if (iconEl) iconEl.innerText = this.type === 'makuta' ? '🌀' : '💣';
                }
            }
            return;
        }

        // Name + base cooldown (frames) + HUD icon per base hero. Shared by the
        // local player and CPU players (AI companions, the online server's
        // heroes) — the CPU path used to return early with its own table, so it
        // skipped the altar perks below and had no Spirit / Chance entries:
        // online heroes' special cooldowns differed from singleplayer. DLC
        // heroes set theirs in HERO_LOGIC.init(), which runs after this.
        const BASE_SPECIALS = {
            fire:   ['INFERNO',       900,  '🔥'], // 15s
            water:  ['TIDAL WAVE',    600,  '🌊'], // 10s
            ice:    ['DEEP FREEZE',   1200, '❄️'], // 20s
            plant:  ['OVERGROWTH',    1800, '🌿'], // 30s
            metal:  ['IRON WILL',     1200, '🛡️'], // 20s
            black:  ['VOID ERUPTION', 900,  '🌑'], // 15s
            spirit: ['TRANSCEND',     0,    '🧘'], // usage based
            chance: ['SLOTS',         900,  '🎰'], // 15s
        };
        const _spec = BASE_SPECIALS[this.type];
        if (_spec) [this.specialName, this.specialMaxCooldown] = _spec;

        // HUD only for the main player.
        if (!this.isCPU) {
            const iconEl = document.getElementById('special-icon');
            // Reset the shared #special-container background. Gravity Hero paints an
            // inline purple charge gradient onto it every frame and nothing else ever
            // cleared it, so after a Gravity run every other hero inherited that
            // frozen purple fill. Gravity re-applies its own gradient in its update.
            const _specialContainer = document.getElementById('special-container');
            if (_specialContainer) _specialContainer.style.background = '';
            if (_spec && iconEl) iconEl.innerText = _spec[2];
        }

        const active = saveData?.altar?.active ?? [];
        const has = (id) => active.includes(id);

        // Cooldown Reductions
        if (this.type === 'fire' && has('f1')) this.specialMaxCooldown *= 0.9;
        if (this.type === 'water' && has('w1')) this.specialMaxCooldown *= 0.9;
        if (this.type === 'ice' && has('i1')) this.specialMaxCooldown *= 0.9;
        if (this.type === 'plant' && has('p1')) this.specialMaxCooldown *= 0.9;
        if (this.type === 'metal' && has('m1')) this.specialMaxCooldown *= 0.9;
    }

    takeDamage(amount) {
        const _w = this._world ?? window._world;
        const { audioManager, floatingTexts } = _w ?? {};
        if (this.isInvincible || evades(this, amount)) return;

        // Apply Defense
        let actualDamage = amount * (1 - this.damageReduction);
        if (actualDamage < 0) actualDamage = 0;

        this.hp -= actualDamage;
        tookHit(this, actualDamage);

        if (actualDamage > 0) audioManager?.play('damage');
        floatingTexts?.push(FloatingText.acquire(this.x, this.y - 40, actualDamage.toFixed(0), "#ff0000", 25));
    }

    useSpecial() {
        const _w = this._world ?? window._world;
        const { enemies, projectiles, floatingTexts, particles, audioManager,
                createExplosion, showNotification, saveData } = _w ?? {};
        if (this.specialCooldown > 0) return;

        // Chaos Hook
        if (typeof isChaosShuffleMode !== 'undefined' && isChaosShuffleMode) checkChaosEvent('SPECIAL');
        if (typeof isTutorialMode !== 'undefined' && isTutorialMode) TutorialMode.onAbility();
        // Special activation — medium build-up pulse
        if (typeof triggerImpact !== 'undefined') triggerImpact(2.5, 7, 0.12, 0.30, 130);

        // --- DLC HOOK: Custom Special ---
        if (this.customSpecial) {
            if (this.customSpecial()) {
                this.specialCooldown = this.specialMaxCooldown * this.cooldownMultiplier;
            }
            return; // Custom logic overrides default completely (prevents fallback cooldown)
        }

        showNotification(`${this.specialName}!`);
        this.specialCooldown = this.specialMaxCooldown * this.cooldownMultiplier;

        // Altar Checks
        const active = (saveData.altar && saveData.altar.active) ? saveData.altar.active : [];
        const has = (id) => active.includes(id);

        if (this.type === 'fire') {
            audioManager?.play('special_fire');
            // Ring of explosions
            let radius = 150;
            if (has('f2')) radius *= 1.2; // +20% Radius

            // Convergence: Thermal Shock (c3)
            const isThermal = has('c3');
            // Convergence: Meteor Impact (c11)
            const isMeteor = has('c11');
            // Convergence: Plasma (c16)
            const isPlasma = has('c16');

            // Central burst + outward ember ring
            createExplosion(this.x, this.y, '#ff6600');
            for (let i = 0; i < 24; i++) {
                const a = (Math.PI * 2 / 24) * i;
                const spd = 3.5 + Math.random() * 3;
                const p = Particle.acquire(this.x, this.y, i % 3 === 0 ? '#ffd700' : '#ff4500');
                p.velocity.x = Math.cos(a) * spd; p.velocity.y = Math.sin(a) * spd;
                p.life = 0.018; particles.push(p);
            }
            // Inner ring at half radius fills the gap
            for (let i = 0; i < 16; i++) {
                const a = (Math.PI * 2 / 16) * i + Math.PI / 16;
                const p = Particle.acquire(this.x + Math.cos(a) * radius * 0.5, this.y + Math.sin(a) * radius * 0.5, '#e67e22');
                p.life = 0.022; particles.push(p);
            }

            for (let i = 0; i < 12; i++) {
                const angle = (Math.PI * 2 / 12) * i;
                const ex = this.x + Math.cos(angle) * radius;
                const ey = this.y + Math.sin(angle) * radius;
                setTimeout(() => {
                    createExplosion(ex, ey, '#e74c3c');
                    // Ember scatter at each explosion
                    for (let j = 0; j < 6; j++) {
                        const ep = Particle.acquire(ex, ey, j % 2 === 0 ? '#ff4500' : '#ffd700');
                        ep.life = 0.03; particles.push(ep);
                    }
                    if (has('f3')) lightFire(this, ex, ey, 60, 300); // Lingering Flame, 5 seconds

                    enemies.forEach(e => {
                        if (Math.hypot(e.x - ex, e.y - ey) < 80) {
                            e.hp -= 50 * this.damageMultiplier * fireMult(e);
                            floatingTexts?.push(FloatingText.acquire(e.x, e.y - 20, "50", "#e74c3c", 20));

                            if (isThermal) {
                                e.frozenTimer = 60; // 1s Freeze
                                floatingTexts?.push(FloatingText.acquire(e.x, e.y - 40, "FREEZE", "#aaddff", 16));
                            }
                            if (isMeteor) {
                                const angle = Math.atan2(e.y - ey, e.x - ex);
                                e.x += Math.cos(angle) * 50;
                                e.y += Math.sin(angle) * 50;
                            }
                            if (isPlasma) {
                                createExplosion(e.x, e.y, '#ffff00');
                                e.hp -= 20 * this.damageMultiplier * fireMult(e);
                            }
                        }
                    });
                }, i * 50);
            }
        } else if (this.type === 'water') {
            audioManager?.play('special_water');
            // Tidal burst: central explosion + 3 expanding ripple rings
            createExplosion(this.x, this.y, '#3498db');
            createExplosion(this.x, this.y, '#74b9ff');
            // Radial spray from center
            for (let i = 0; i < 32; i++) {
                const a = (Math.PI * 2 / 32) * i;
                const spd = 4 + Math.random() * 5;
                const p = Particle.acquire(this.x, this.y, i % 4 === 0 ? '#ffffff' : '#3498db');
                p.velocity.x = Math.cos(a) * spd; p.velocity.y = Math.sin(a) * spd;
                p.life = 0.02; particles.push(p);
            }
            // Three staggered ripple rings at increasing radii
            [80, 160, 240].forEach((r, wave) => {
                setTimeout(() => {
                    for (let i = 0; i < 20; i++) {
                        const a = (Math.PI * 2 / 20) * i;
                        const p = Particle.acquire(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, wave === 0 ? '#74b9ff' : '#3498db');
                        p.velocity.x = Math.cos(a) * 1.5; p.velocity.y = Math.sin(a) * 1.5;
                        p.life = 0.025; particles.push(p);
                    }
                    createExplosion(this.x + Math.cos(wave * 1.1) * r * 0.4, this.y + Math.sin(wave * 1.1) * r * 0.4, '#3498db');
                }, wave * 80);
            });
            // Convergence: Hydro-Shield (c8)
            if (has('c8')) {
                if (typeof isChaosActive === 'function' && !isChaosActive('NO_REGEN')) this.hp = Math.min(this.maxHp, this.hp + 20); // Temp HP / Heal
                floatingTexts?.push(FloatingText.acquire(this.x, this.y - 40, "SHIELD", "#3498db", 20));
            }

            this.tidalWave(1);
            if (has('w3')) this.tsunamiTimer = 60; // Tsunami: a second wave after 1 s
        } else if (this.type === 'ice') {
            audioManager?.play('special_ice');
            // Frost shockwave: central burst + two expanding rings + 8 crystal spikes
            createExplosion(this.x, this.y, '#aaddff');
            createExplosion(this.x, this.y, '#ffffff');
            // Dense inner ring — the "freeze pulse" emanating outward
            for (let i = 0; i < 36; i++) {
                const a = (Math.PI * 2 / 36) * i;
                const spd = 3 + Math.random() * 3;
                const p = Particle.acquire(this.x, this.y, i % 3 === 0 ? '#ffffff' : '#aaddff');
                p.velocity.x = Math.cos(a) * spd; p.velocity.y = Math.sin(a) * spd;
                p.life = 0.016; particles.push(p);
            }
            // 8 crystal shards shooting out in cardinal + diagonal directions
            for (let i = 0; i < 8; i++) {
                const a = (Math.PI * 2 / 8) * i;
                for (let r = 30; r <= 150; r += 30) {
                    const p = Particle.acquire(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, r < 90 ? '#ffffff' : '#aaddff');
                    p.velocity.x = Math.cos(a) * 1; p.velocity.y = Math.sin(a) * 1;
                    p.life = 0.02; particles.push(p);
                }
            }
            // Outer frost ring delayed — frost spreading across the arena
            setTimeout(() => {
                for (let i = 0; i < 28; i++) {
                    const a = (Math.PI * 2 / 28) * i;
                    const p = Particle.acquire(this.x + Math.cos(a) * 200, this.y + Math.sin(a) * 200, '#aaddff');
                    p.velocity.x = Math.cos(a) * 1.2; p.velocity.y = Math.sin(a) * 1.2;
                    p.life = 0.022; particles.push(p);
                }
            }, 150);
            // Freeze
            let duration = 180;
            if (has('i2')) duration *= 1.5; // +50% Duration


            // Convergence: Permafrost (c6)
            const isPermafrost = has('c6');
            // Convergence: Glacial Shatter (c13)
            const isGlacial = has('c13');

            enemies.forEach(e => {

                e.frozenTimer = duration;
                floatingTexts?.push(FloatingText.acquire(e.x, e.y - 40, "FROZEN", "#aaddff", 16));

                if (isPermafrost) {
                    const angle = Math.atan2(e.y - this.y, e.x - this.x);
                    e.x += Math.cos(angle) * 150;
                    e.y += Math.sin(angle) * 150;
                }
                if (isGlacial) {
                    e.hp -= 30 * this.damageMultiplier;
                    floatingTexts?.push(FloatingText.acquire(e.x, e.y - 60, "CRUSH", "#8d6e63", 20));
                }
            });
        } else if (this.type === 'plant') {
            audioManager?.play('special_plant');
            // Heal + Turret
            let healAmount = this.maxHp * 0.3;
            if (has('p2')) healAmount *= 1.2; // +20% Heal

            if (typeof isChaosActive === 'function' && !isChaosActive('NO_REGEN')) this.hp = Math.min(this.maxHp, this.hp + healAmount);
            floatingTexts?.push(FloatingText.acquire(this.x, this.y - 40, "HEAL", "#2ecc71", 20));
            // Healing bloom: central green burst + rising life particles + outward spore ring
            createExplosion(this.x, this.y, '#2ecc71');
            for (let i = 0; i < 20; i++) {
                setTimeout(() => {
                    const ox = (Math.random() - 0.5) * 40;
                    const p = Particle.acquire(this.x + ox, this.y, i % 3 === 0 ? '#f9ca24' : '#2ecc71');
                    p.velocity.x = (Math.random() - 0.5) * 1.5;
                    p.velocity.y = -(2.5 + Math.random() * 2.5);
                    p.life = 0.014; particles.push(p);
                }, i * 20);
            }
            // Radial spore burst at ground level
            for (let i = 0; i < 24; i++) {
                const a = (Math.PI * 2 / 24) * i;
                const spd = 2.5 + Math.random() * 3;
                const p = Particle.acquire(this.x, this.y, i % 5 === 0 ? '#f9ca24' : '#27ae60');
                p.velocity.x = Math.cos(a) * spd; p.velocity.y = Math.sin(a) * spd;
                p.life = 0.02; particles.push(p);
            }

            // Convergence: Bio-Electricity (c20)
            if (has('c20')) {
                enemies.forEach(e => {
                    if (Math.hypot(e.x - this.x, e.y - this.y) < 250) {
                        e.hp -= 40 * this.damageMultiplier;
                        createExplosion(e.x, e.y, '#ffff00');
                        floatingTexts?.push(FloatingText.acquire(e.x, e.y - 30, "SHOCK", "#ffff00", 18));
                    }
                });
            }

            // Thornmail (p3)
            if (has('p3')) {
                this.thornmailTimer = 300; // 5s
                floatingTexts?.push(FloatingText.acquire(this.x, this.y - 60, "THORNMAIL", "#2ecc71", 20));
            }

            // Convergence: Ironbark (c10)
            if (has('c10')) {
                if (!(this.ironbarkTimer > 0)) {
                    // Lift DR to a 0.5 floor by adding only the missing amount.
                    this._ironbarkBonus = Math.max(0, 0.5 - this.damageReduction);
                    this.damageReduction += this._ironbarkBonus;
                }
                this.ironbarkTimer = 300; // 5s @ 60fps (refreshes without re-adding)
                floatingTexts?.push(FloatingText.acquire(this.x, this.y - 80, "IRONBARK", "#95a5a6", 20));
            }

            // Convergence: Stone Roots (c14)
            if (has('c14')) {
                this.invincibleTimer = 60; // 1s Invincibility
                floatingTexts?.push(FloatingText.acquire(this.x, this.y - 80, "STONE SKIN", "#8d6e63", 20));
            }

            // Convergence: Wildfire (c4)
            const isWildfire = has('c4');
            // Convergence: Cryo-Flora (c9)
            const isCryo = has('c9');
            const isBlessed = has('cv_ror_lit_plant'); // Sanctified Grove
            const isSleepy = has('cv_ror_drm_plant');  // Slumberbloom
            const thornHit = !isBlessed && !isSleepy ? null : function (e) {
                if (isSleepy) applyDrowsy(e, this.owner);
                if (isBlessed && isRevealed(e)) this.damage *= 1.3; // these shots hit only once
            };

            // Burst of thorns
            for (let i = 0; i < 20; i++) {
                const angle = (Math.PI * 2 / 20) * i;
                const p = Projectile.acquire(this.x, this.y, { x: Math.cos(angle) * 10, y: Math.sin(angle) * 10 }, 30 * this.damageMultiplier, '#2ecc71', 5, 'plant', 10, false);
                p.owner = this;
                if (isWildfire) p.color = '#e67e22'; // Orange thorns
                if (isCryo) p.color = '#aaddff'; // Blue thorns
                // We need to handle these effects in Projectile collision or just assume basic damage for now
                // Since Projectile class handles collision, we might need to add flags to projectile
                // But Projectile constructor doesn't take flags.
                // Let's hack it by adding properties after creation
                if (isWildfire) p.isWildfire = true;
                if (isCryo) p.isCryo = true;
                p.onHit = thornHit;

                projectiles.push(p);
            }
        } else if (this.type === 'metal') {
            audioManager?.play('special_metal');
            // Invincible
            let duration = 300;
            if (has('m2')) duration *= 1.5; // +50% Duration

            this.invincibleTimer = duration;
            floatingTexts?.push(FloatingText.acquire(this.x, this.y - 40, "INVINCIBLE", "#95a5a6", 20));
            // Armor activation: silver flash + steel spark ring + delayed shockwave
            createExplosion(this.x, this.y, '#ecf0f1');
            createExplosion(this.x, this.y, '#95a5a6');
            // Steel sparks radiating in 16 directions
            for (let i = 0; i < 16; i++) {
                const a = (Math.PI * 2 / 16) * i;
                const spd = 5 + Math.random() * 4;
                const p = Particle.acquire(this.x, this.y, i % 2 === 0 ? '#ecf0f1' : '#bdc3c7');
                p.velocity.x = Math.cos(a) * spd; p.velocity.y = Math.sin(a) * spd;
                p.life = 0.025; particles.push(p);
            }
            // Outer shockwave ring — delayed, feels like armour locking on
            setTimeout(() => {
                createExplosion(this.x, this.y, '#95a5a6');
                for (let i = 0; i < 24; i++) {
                    const a = (Math.PI * 2 / 24) * i;
                    const p = Particle.acquire(this.x + Math.cos(a) * 120, this.y + Math.sin(a) * 120, i % 3 === 0 ? '#ecf0f1' : '#7f8c8d');
                    p.velocity.x = Math.cos(a) * 2; p.velocity.y = Math.sin(a) * 2;
                    p.life = 0.022; particles.push(p);
                }
            }, 120);

            // Magnetic Field (m3)
            if (has('m3')) {
                enemies.forEach(e => {
                    if (Math.hypot(e.x - this.x, e.y - this.y) < 400) {
                        const angle = Math.atan2(this.y - e.y, this.x - e.x);
                        e.x += Math.cos(angle) * 100;
                        e.y += Math.sin(angle) * 100;
                    }
                });
            }

            // Convergence: Frostbite Armor (c2)
            if (has('c2')) this.hasFrostbiteArmor = true;

            // Convergence: Heavy Metal (c15)
            if (has('c15')) {
                createExplosion(this.x, this.y, '#8d6e63');
                enemies.forEach(e => {
                    if (Math.hypot(e.x - this.x, e.y - this.y) < 150) {
                        const angle = Math.atan2(e.y - this.y, e.x - this.x);
                        e.x += Math.cos(angle) * 200;
                        e.y += Math.sin(angle) * 200;
                        e.hp -= 50 * this.damageMultiplier;
                    }
                });
            }

            // Convergence: Molten Core (c5)
            if (has('c5')) {
                // Pulse fire
                createExplosion(this.x, this.y, '#e74c3c');
                enemies.forEach(e => {
                    if (Math.hypot(e.x - this.x, e.y - this.y) < 200) {
                        e.hp -= 30 * this.damageMultiplier;
                        floatingTexts?.push(FloatingText.acquire(e.x, e.y - 20, "BURN", "#e74c3c", 16));
                    }
                });
            }
        } else if (this.type === 'black') {
            // Massive Area Damage + Heal
            // Play Sound
            audioManager?.play('special_black');

            const radius = 300;

            // Burst Heal
            if (typeof isChaosActive === 'function' && !isChaosActive('NO_REGEN')) {
                this.hp = Math.min(this.maxHp, this.hp + 50);
                floatingTexts?.push(FloatingText.acquire(this.x, this.y - 40, "+50 HP", "#2ecc71", 20));
            }

            createExplosion(this.x, this.y, '#9b59b6');
            createExplosion(this.x, this.y, '#2c3e50');

            // Void implosion: particles rush inward first, then the shockwave erupts
            for (let i = 0; i < 28; i++) {
                const a = (Math.PI * 2 / 28) * i;
                const startR = radius * 0.8;
                const p = Particle.acquire(this.x + Math.cos(a) * startR, this.y + Math.sin(a) * startR, '#8e44ad');
                p.velocity.x = -Math.cos(a) * 4; p.velocity.y = -Math.sin(a) * 4; // pull inward
                p.life = 0.04; particles.push(p);
            }
            // Eruption rings at 3 radii, staggered
            [60, 130, 200].forEach((r, idx) => {
                setTimeout(() => {
                    for (let i = 0; i < 24; i++) {
                        const a = (Math.PI * 2 / 24) * i;
                        const p = Particle.acquire(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, idx === 0 ? '#d7bde2' : idx === 1 ? '#8e44ad' : '#6c3483');
                        p.velocity.x = Math.cos(a) * 2; p.velocity.y = Math.sin(a) * 2;
                        p.life = 0.022; particles.push(p);
                    }
                    if (idx < 2) createExplosion(this.x, this.y, '#9b59b6');
                }, idx * 80);
            });

            // Convergence: Void Storm (c22)
            const isVoidStorm = has('c22');

            enemies.forEach(e => {
                if (Math.hypot(e.x - this.x, e.y - this.y) < radius) {
                    e.hp -= 100 * this.damageMultiplier;
                    floatingTexts?.push(FloatingText.acquire(e.x, e.y - 20, "100", "#8e44ad", 25));
                    createExplosion(e.x, e.y, '#9b59b6');

                    if (isVoidStorm) {
                        e.hp -= 50 * this.damageMultiplier;
                        e.frozenTimer = 60; // Mini-stun
                        createExplosion(e.x, e.y, '#ffff00'); // Lightning visual
                        floatingTexts?.push(FloatingText.acquire(e.x, e.y - 50, "STORM", "#ffff00", 20));
                    }
                }
            });
        }
    }

    /** One wave of Water's special, across the whole arena. */
    tidalWave(strength) {
        const _w = this._world ?? window._world;
        const { enemies, floatingTexts, createExplosion } = _w ?? {};
        const has = (id) => hasRune(this, id);
        const pushForce = 200 * (has('w2') ? 1.3 : 1) * strength; // +30% Pushback
        const damage = this.damageMultiplier * strength;
        const isBoiling    = has('c1');      // Boiling Wave
        const isAlgae      = has('c7') && typeof isChaosActive === 'function' && !isChaosActive('NO_REGEN'); // Algae Bloom
        const isMuddy      = has('c12');     // Muddy Waters
        const isStormSurge = has('c19');     // Storm Surge
        const isAcidRain   = has('cv_po_w'); // Acid Rain
        const reveals = has('cv_ror_lit_water'); // Tidewash
        const bleeds  = has('cv_ror_thr_water'); // Blood Tide
        const lulls   = has('cv_ror_drm_water'); // Tidedream

        enemies.forEach(e => {
            const angle = Math.atan2(e.y - this.y, e.x - this.x);
            e.x += Math.cos(angle) * pushForce;
            e.y += Math.sin(angle) * pushForce;
            e.hp -= 20 * damage;

            if (isStormSurge) {
                e.hp -= 25 * damage;
                if (Math.random() < 0.5) {
                    floatingTexts?.push(FloatingText.acquire(e.x, e.y - 40, "ZAP", "#ffff00", 16));
                    // Check if createExplosion supports color
                    createExplosion(e.x, e.y, '#ffff00');
                }
            }

            if (isBoiling) {
                burn(e, 180, this); // 3 seconds
                floatingTexts?.push(FloatingText.acquire(e.x, e.y - 40, "BOIL", "#e74c3c", 16));
            }
            if (isAlgae) this.hp = Math.min(this.maxHp, this.hp + strength);
            if (isMuddy) {
                slow(e, 0.5, 180);
                floatingTexts?.push(FloatingText.acquire(e.x, e.y - 60, "SLOW", "#8d6e63", 16));
            }
            if (isAcidRain) {
                applyPoison(e, this, 30 * strength);
                floatingTexts?.push(FloatingText.acquire(e.x, e.y - 80, "TOXIC", "#76ff03", 16));
            }
            if (reveals) reveal(e, 300);
            if (bleeds) applyBleed(e, this, 2 * strength);
            if (lulls) applyDrowsy(e, this, 2 * strength);
        });
    }

    onKill() {
        const _w = this._world ?? window._world;
        const { floatingTexts } = _w ?? {};
        if (this.type === 'black') {
            if (typeof isChaosActive === 'function' && !isChaosActive('NO_REGEN')) {
                // Buffed Healing: 3 HP per kill (was 1)
                this.hp = Math.min(this.maxHp, this.hp + 3);
                floatingTexts?.push(FloatingText.acquire(this.x, this.y - 30, "+3", "#2ecc71", 14));
            }
        }
    }

    update() {
        const _w = this._world ?? window._world;
        const { frame, wave, currentWeather, particles, enemies, floatingTexts,
                arena, saveData, createExplosion, currentRunStats, keys } = _w ?? {};
        // Trap modifier for THIS frame was set by arena.update / applyToPlayer
        // (which run before player.update); consume it, then reset for the
        // next frame. Resetting before reading — as before — meant the SLOW
        // trap never slowed anyone.
        const _trapSpeedMod = this.trapSpeedMod;
        this.trapSpeedMod = 1;

        if (this.buffs.speed > 0) this.buffs.speed--;
        if (this.buffs.multi > 0) this.buffs.multi--;
        if (this.buffs.autoaim > 0) this.buffs.autoaim--;
        if (this.specialCooldown > 0) this.specialCooldown--;
        if (this.invincibleTimer > 0) {
            this.invincibleTimer--;
            if (this.invincibleTimer <= 0) this.hasFrostbiteArmor = false;
        }
        // Iron Lullaby: Iron Will keeps enemies nearby Drowsy
        if (this.type === 'metal' && this.invincibleTimer > 0 && hasRune(this, 'cv_ror_drm_metal')) {
            enemies.forEach(e => {
                if (Math.hypot(e.x - this.x, e.y - this.y) >= 200) return;
                if (drowsyStacks(e) > 0) refreshDrowsy(e, 60);
                else applyDrowsy(e, this);
            });
        }
        if (this.empowerTimer > 0 && --this.empowerTimer === 0) {
            this.damageMultiplier /= this.empowerMult;
            this.empowerMult = 1;
        }
        if (this.tsunamiTimer > 0 && --this.tsunamiTimer === 0) {
            createExplosion(this.x, this.y, '#3498db');
            createExplosion(this.x, this.y, '#74b9ff');
            this.tidalWave(0.5);
        }
        tickFires(this);
        if (this.thornmailTimer > 0) this.thornmailTimer--;
        if (this.dreamSpeedTimer > 0) this.dreamSpeedTimer--;
        // Ironbark (c10): frame-based expiry. Removes exactly the bonus it added
        // (a delta, not an absolute snapshot) so DR gained mid-window survives.
        if (this.ironbarkTimer > 0) {
            this.ironbarkTimer--;
            if (this.ironbarkTimer <= 0 && this._ironbarkBonus) {
                this.damageReduction -= this._ironbarkBonus;
                this._ironbarkBonus = 0;
            }
        }
        // Earth AUTOAIM ram-damage boost: frame-based expiry (pause-safe,
        // no stale-player wall-clock callback).
        if (this.ramBoostFrames > 0) {
            this.ramBoostFrames--;
            if (this.ramBoostFrames <= 0 && this._ramBoostBonus) {
                this.stats.ramDmgMult = (this.stats.ramDmgMult || 1) - this._ramBoostBonus;
                this._ramBoostBonus = 0;
            }
        }
        if (this.pauseDebounce > 0) this.pauseDebounce--;

        if (this.dashCooldown > 0) this.dashCooldown--;

        // Black Hero Passive: DoT & Aura
        if (this.type === 'black') {
            // Self Damage (DoT) - Increases with wave
            // Base: 1 HP per 20 frames. Scaling: +0.1 per wave
            if (frame % 20 === 0 && this.hp > 1) {
                const dotDamage = 1 + (wave * 0.1);
                this.hp -= dotDamage;
                currentRunStats.damageTaken += dotDamage;

                // Visual indicator for high DoT
                if (dotDamage > 2) {
                    floatingTexts?.push(FloatingText.acquire(this.x, this.y - 20, "-" + dotDamage.toFixed(1), "#555", 12));
                }
            }

            // Dark Aura (Damage nearby enemies)
            if (frame % 30 === 0) { // Twice a second
                enemies.forEach(e => {
                    if (Math.hypot(e.x - this.x, e.y - this.y) < 150) {
                        e.hp -= 5 * this.damageMultiplier;
                        createExplosion(e.x, e.y, '#9b59b6'); // Purple pop
                    }
                });
            }
        }

        // Combo Decay
        if (this.comboTimer > 0) {
            this.comboTimer--;
            if (this.comboTimer <= 0) this.resetCombo();
        }

        // Transformation Updates
        if (this.transformActive) {
            if (this.currentForm === 'IRON') {
                enemies.forEach(e => {
                    const d = Math.hypot(e.x - this.x, e.y - this.y);
                    if (d < 150) {
                        const angle = Math.atan2(e.y - this.y, e.x - this.x);
                        e.x += Math.cos(angle) * 5;
                        e.y += Math.sin(angle) * 5;
                        e.hp -= 2;
                        currentRunStats.damageDealt += 2; // Track Damage
                        saveData.global.totalDamage += 2;
                        if (typeof bumpDamageSource === 'function') bumpDamageSource('special', 2);
                        if (frame % 10 === 0) createExplosion(e.x, e.y, '#aaa');
                    }
                });
            }
        }

        // --- Input Handling (Keyboard & Controller) ---
        let dx = 0; let dy = 0;

        // Keyboard — remappable bindings
        const _im = (typeof window !== 'undefined') ? window.inputManager : null;
        if (_im) {
            if (_im.isAction('moveUp'))    dy = -1;
            if (_im.isAction('moveDown'))  dy = 1;
            if (_im.isAction('moveLeft'))  dx = -1;
            if (_im.isAction('moveRight')) dx = 1;
        } else if (keys) {
            if (keys['w'] || keys['arrowup']) dy = -1;
            if (keys['s'] || keys['arrowdown']) dy = 1;
            if (keys['a'] || keys['arrowleft']) dx = -1;
            if (keys['d'] || keys['arrowright']) dx = 1;
        }

        // Controller Input
        if (this.controller) {
            const input = this.controller.getInput(this);
            dx = input.x;
            dy = input.y;
            this.aimAngle = input.aimAngle;
            this.usingGamepad = input.usingGamepad;

            if (input.shoot) this.fire(_w);
            if (input.melee) this.melee(_w);
            if (input.dash && !this.isDashing) this.dash(_w);
            if (input.special) this.useSpecial(_w);

            if (input.pause && this.pauseDebounce <= 0) {
                // Track which gamepad triggered the pause so the pause menu routes to them
                window.pausedByGamepadIndex = this.controller ? (this.controller.gamepadIndex ?? 0) : 0;
                if (typeof togglePause === 'function') togglePause();
                this.pauseDebounce = 30;
            }
        }

        /* 
           Compatibility/Legacy Fallback Removed:
           Direct Input polling moved to HumanController.
        */

        /*
        // Gamepad Polling
        const gamepads = navigator.getGamepads();
        let gp = null;
        for (let g of gamepads) { if (g && g.connected) { gp = g; break; } }

        if (gp) {
            // Movement (Left Stick)
            if (Math.abs(gp.axes[0]) > 0.1) dx = gp.axes[0];
            if (Math.abs(gp.axes[1]) > 0.1) dy = gp.axes[1];

            // Aiming (Right Stick)
            if (Math.abs(gp.axes[2]) > 0.1 || Math.abs(gp.axes[3]) > 0.1) {
                this.aimAngle = Math.atan2(gp.axes[3], gp.axes[2]);
                this.usingGamepad = true;
            }

            // Actions — routed through gamepadBindings ( gamepad parity).
            const im = (typeof window !== 'undefined') ? window.inputManager : null;
            const act = (a, fallback) => (im && typeof im.isGamepadAction === 'function')
                ? im.isGamepadAction(gp, a)
                : fallback();

            if (act('shoot', () => gp.buttons[7].pressed || gp.buttons[5].pressed)) this.shoot();
            if (act('melee', () => gp.buttons[6].pressed || gp.buttons[2].pressed)) this.melee();
            if (act('dash',  () => gp.buttons[1].pressed || gp.buttons[4].pressed || gp.buttons[0].pressed) && !this.isDashing) this.dash();
            if (act('special', () => gp.buttons[3].pressed)) this.useSpecial();
            if (act('pause',   () => gp.buttons[9].pressed) && this.pauseDebounce <= 0) {
                togglePause();
                this.pauseDebounce = 30;
            }
        }

        // Mouse Fallback & Auto-fire
        if (!this.usingGamepad) {
            // Adjust mouse coordinates by camera position
            const camX = arena ? arena.camera.x : 0;
            const camY = arena ? arena.camera.y : 0;
            this.aimAngle = Math.atan2((mouse.y + camY) - this.y, (mouse.x + camX) - this.x);
            if (mouse.leftDown) this.shoot();
            if (mouse.rightDown) this.melee();
        }
        */

        // Chaos: Inverted Controls
        if (typeof isChaosActive === 'function' && isChaosActive('INVERTED')) {
            dx = -dx;
            dy = -dy;
        }

        // Auto-aim: override aimAngle toward nearest enemy when buff is active,
        // or when accessibility aim-assist is dialled up. Aim-assist blends
        // current aim toward nearest target by slider weight (0..1) so a partial
        // value still feels mouse-driven but pulls toward enemies.
        const _cfg = (typeof window !== 'undefined') ? window.gameConfig : null;
        const aimAssist = Math.max(0, Math.min(1, Number(_cfg?.aimAssist) || 0));
        const autoOn = (this.buffs.autoaim > 0);
        if ((autoOn || aimAssist > 0) && typeof enemies !== 'undefined') {
            let nearest = null, minDst = Infinity;
            enemies.forEach(e => {
                if (e.hp <= 0) return;
                const d = Math.hypot(e.x - this.x, e.y - this.y);
                if (d < minDst) { minDst = d; nearest = e; }
            });
            if (nearest) {
                const target = Math.atan2(nearest.y - this.y, nearest.x - this.x);
                if (autoOn) {
                    this.aimAngle = target;
                } else {
                    // Shortest-arc lerp from current aimAngle toward target.
                    const TWO_PI = Math.PI * 2;
                    const diff = ((target - this.aimAngle + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
                    this.aimAngle += diff * aimAssist;
                }
            }
        }

        // Store input for dash direction
        this.moveInput = { x: dx, y: dy };

        // --- DLC HOOK: Custom Update ---
        if (this.customUpdate) {
            // If customUpdate returns true, it handles movement/physics completely
            if (this.customUpdate(dx, dy, _w)) return;
        }

        let currentSpeed = this.stats.speed * this.speedMultiplier * _trapSpeedMod;
        if (this.buffs.speed > 0) currentSpeed *= 1.5;
        if (this.buffs.tempSpeed) currentSpeed *= 1 + this.buffs.tempSpeed; // Chance: Windfall
        if (this.dreamSpeedTimer > 0) currentSpeed *= 1.25; // Dream: Sky Walker

        // Apply Biome Modifier
        currentSpeed *= this.biomeSpeedMod;

        // Weather Slow
        if (currentWeather && currentWeather.id === 'BLIZZARD') currentSpeed *= 0.8;
        if (currentWeather && currentWeather.id === 'HEATWAVE') currentSpeed *= 0.85;

        // Chaos: Double Speed
        if (typeof isChaosActive === 'function' && isChaosActive('DOUBLE_SPEED')) {
            currentSpeed *= 2;
        }

        if (this.transformActive) {
            currentSpeed *= this.stats.ultModifiers.speed;
            if (this.currentForm === 'OCEAN') currentSpeed *= 2.0;
            if (this.currentForm === 'IRON') currentSpeed *= 0.6;
        }

        if (this.isDashing) {
            currentSpeed *= 4 * (this.dashSpeedMult || 1);
            this.dashFrames--;
            if (this.dashFrames <= 0) this.isDashing = false;
            if (frame % 2 === 0) particles.push(Particle.acquire(this.x, this.y, this.stats.color));
        }

        // Calculate Movement Vector
        let moveX = 0;
        let moveY = 0;

        if (typeof isChaosActive === 'function' && isChaosActive('SLIPPERY')) {
            // Slippery logic
            if (dx !== 0 || dy !== 0) {
                const moveLen = Math.sqrt(dx * dx + dy * dy);
                const scale = (moveLen > 1 ? 1 : moveLen);
                const targetVx = (dx / (moveLen || 1)) * currentSpeed * scale;
                const targetVy = (dy / (moveLen || 1)) * currentSpeed * scale;

                this.vx += (targetVx - this.vx) * 0.05;
                this.vy += (targetVy - this.vy) * 0.05;
            } else {
                this.vx *= 0.95; // Friction
                this.vy *= 0.95;
            }
            moveX = this.vx;
            moveY = this.vy;
        } else {
            // Normal Movement
            if (dx !== 0 || dy !== 0) {
                const moveLen = Math.sqrt(dx * dx + dy * dy);
                const scale = (moveLen > 1 ? 1 : moveLen); // Cap at 1 for gamepad
                moveX = (dx / (moveLen || 1)) * currentSpeed * scale;
                moveY = (dy / (moveLen || 1)) * currentSpeed * scale;
            }
        }

        // WINDY MUTATOR
        if (typeof activeMutators !== 'undefined' && activeMutators.some(m => m.id === 'WINDY')) {
            moveX += 1.5; // Wind pushes right
        }

        // Apply Movement
        if (moveX !== 0 || moveY !== 0) {
            const nextX = this.x + moveX;
            const nextY = this.y + moveY;

            if (!arena.checkCollision(nextX, nextY, this.radius)) {
                this.x = nextX; this.y = nextY;
            } else {
                if (!arena.checkCollision(nextX, this.y, this.radius)) this.x = nextX;
                else if (!arena.checkCollision(this.x, nextY, this.radius)) this.y = nextY;
            }
        }

        this.x = Math.max(this.radius, Math.min(arena.width - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(arena.height - this.radius, this.y));

        if (this.rangeCooldown > 0) this.rangeCooldown--;
        if (this.meleeCooldown > 0) this.meleeCooldown--;

        // Lean: project movement onto local lateral axis (perpendicular to aim)
        const _moveLen = Math.hypot(dx, dy);
        if (_moveLen > 0.1) {
            const lateral = (dx * (-Math.sin(this.aimAngle)) + dy * Math.cos(this.aimAngle)) / _moveLen;
            this._lean += (lateral - this._lean) * 0.15;
        } else {
            this._lean *= 0.85;
        }
        if (this._fireAnimTimer > 0) this._fireAnimTimer--;
    }

    /** `gpu` (render/index.js): draws heroes that are made of parts. */
    draw(gpu = null) {
        drawFires(ctx, this.fires);
        // DLC hook: customDraw replaces the whole draw. Heroes that only add
        // effects around the normal figure call player.drawBody(gpu) themselves.
        if (this.customDraw) this.customDraw(ctx, gpu);
        else this.drawBody(gpu);
    }

    /** The standard hero figure: auras, buff rings, sprite, dash bar. `gpu`: see draw. */
    drawBody(gpu = null) {
        const sculpted = !!gpu?.hasHero(this); // shows all of its states on the body
        ctx.save();
        ctx.translate(this.x, this.y);
        // Use stored aimAngle instead of calculating from mouse every frame
        ctx.rotate(this.aimAngle);

        // Black Hero Aura Visual
        if (this.type === 'black' && !sculpted) {
            ctx.beginPath();
            ctx.arc(0, 0, 150, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(142, 68, 173, 0.1)'; // Faint purple
            ctx.fill();
            ctx.strokeStyle = 'rgba(142, 68, 173, 0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // Metal Hero Invincibility Visual
        if (this.type === 'metal' && this.invincibleTimer > 0 && !sculpted) {
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
            ctx.strokeStyle = '#bdc3c7'; // Silver/Metal color
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 5]); // Dashed line for shield effect
            ctx.stroke();
            ctx.setLineDash([]); // Reset dash

            // Inner glow
            ctx.fillStyle = 'rgba(189, 195, 199, 0.3)';
            ctx.fill();
        }

        // Transformation Aura (all heroes — uses hero accent colour automatically)
        if (this.transformActive && !sculpted) {
            const t  = viewNow() / 1000;
            const hc = this.stats.color;

            ctx.save();

            // Layer 1 — soft radial halo. Keyed by hero color + radius bucket
            // (radius rarely changes per-hero so cache hit-rate is ~100%).
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 40, 0, Math.PI * 2);
            ctx.fillStyle = cachedRadial(ctx, `player:transformHalo:${hc}:${this.radius | 0}`, this.radius * 0.4, this.radius + 40, [
                [0,   hc + 'BB'],
                [0.5, hc + '44'],
                [1,   hc + '00'],
            ]);
            ctx.fill();

            // Layer 2 — tight glowing ring
            ctx.shadowColor = hc; ctx.shadowBlur = 22;
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 14, 0, Math.PI * 2);
            ctx.strokeStyle = hc; ctx.lineWidth = 3; ctx.stroke();

            // Layer 3 — two counter-rotating arcs
            ctx.shadowBlur = 10; ctx.lineWidth = 2.5; ctx.strokeStyle = hc + 'CC';
            const a1 = t * 2.4;
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 24, a1, a1 + Math.PI * 1.3); ctx.stroke();
            const a2 = -t * 1.7 + 1;
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 24, a2, a2 + Math.PI * 0.85); ctx.stroke();

            ctx.restore();
        }

        if (this.buffs.speed > 0) {
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2);
            ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2; ctx.stroke();
        }
        if (this.buffs.multi > 0) {
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
            ctx.strokeStyle = '#3498db'; ctx.lineWidth = 2; ctx.stroke();
        }
        if (this.buffs.autoaim > 0) {
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 11, 0, Math.PI * 2);
            ctx.strokeStyle = '#9b59b6'; ctx.lineWidth = 2; ctx.stroke();
        }

        // True Golden Mask Visuals
        if (this.isGolden && !sculpted) {
            // Golden Aura
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 15, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(241, 196, 15, 0.3)'; // Golden glow
            ctx.fill();

            // Rotating Ring
            const time = viewNow() / 500;
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 20, time, time + Math.PI * 1.5);
            ctx.strokeStyle = '#f1c40f'; // Gold
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        const _fireRaise = this._fireAnimTimer > 0
            ? Math.sin(this._fireAnimTimer / 8 * Math.PI) : 0;
        ctx.rotate(-this.aimAngle); ctx.translate(-this.x, -this.y); // the GPU places parts in the world
        if (sculpted) gpu.hero(runState, this);
        ctx.translate(this.x, this.y); ctx.rotate(this.aimAngle);
        if (!sculpted) drawHeroSprite(ctx, this.isGolden ? '#f1c40f' : this.stats.color, this.radius,
            { lean: this._lean, fireRaise: _fireRaise });
        ctx.restore();

        if (this.dashCooldown > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            const w = 40 * (1 - (this.dashCooldown / this.dashMaxCooldown));
            ctx.fillRect(-20, 30, w, 4);
        }
    }

    /**
     * The attack key. Online the own shots are shown at once: tagged as
     * predicted they stay until the server's copies have caught up
     * (_onlineApplySnapshot). Around `shoot`, which most heroes replace.
     */
    fire(world) {
        const before = projectiles.length;
        this.shoot(Math.cos(this.aimAngle), Math.sin(this.aimAngle), world);
        if (!runState.isOnlineGuest || this !== runState.player) return;
        for (let i = before; i < projectiles.length; i++) {
            const p = projectiles[i];
            p._predicted = true;
            p._predictedAt = Date.now();
            p._firedSpeed = Math.hypot(p.velocity.x, p.velocity.y);
        }
    }

    shoot() {
        const _w = this._world ?? window._world;
        const { enemies, projectiles, currentRunStats, audioManager, HERO_LOGIC,
                isEvilMode } = _w ?? {};
        if (this.rangeCooldown > 0) return;
        // Evil Mode villain heroes: delegate to HERO_LOGIC customShoot
        if (isEvilMode && HERO_LOGIC && HERO_LOGIC[this.type] &&
            typeof HERO_LOGIC[this.type].customShoot === 'function') {
            HERO_LOGIC[this.type].customShoot(this);
            return;
        }

        if (typeof isChaosShuffleMode !== 'undefined' && isChaosShuffleMode && typeof checkChaosEvent === 'function') checkChaosEvent('ATTACK');

        // Melee Only Mutator / Chaos Effect
        if ((typeof activeMutators !== 'undefined' && activeMutators.some(m => m.id === 'MELEE_ONLY')) ||
            (typeof isChaosActive !== 'undefined' && isChaosActive('MELEE_ONLY'))) {
            return;
        }

        // Play Attack Sound
        audioManager?.playAttack(this.type);
        this._fireAnimTimer = 8;

        let angle = this.aimAngle; // Use stored aim angle
        let autoAimActive = this.buffs.autoaim > 0;

        if (this.transformActive && this.currentForm === 'OCEAN') autoAimActive = true;

        if (autoAimActive) {
            let nearest = null;
            let minDst = Infinity;
            enemies.forEach(e => {
                const d = Math.hypot(e.x - this.x, e.y - this.y);
                if (d < minDst) { minDst = d; nearest = e; }
            });
            if (nearest) {
                angle = Math.atan2(nearest.y - this.y, nearest.x - this.x);
            }
        }

        const shots = [];
        let speed = this.stats.projectileSpeed;
        let dmg = this.stats.rangeDmg * this.damageMultiplier;
        let size = this.stats.projectileSize;
        let cooldown = this.stats.rangeCd * this.cooldownMultiplier;

        // Crit Calculation per shot batch (or per projectile)
        // We'll calculate it per projectile in the loop for variety

        // Apply Blast Radius to size for Fire/Explosive
        if (this.type === 'fire') {
            size *= (this.stats.blastRadiusMult || 1);
        }

        // Combo Fire Rate Buff
        if (this.combo > 10) cooldown *= 0.9;
        if (this.combo > 25) cooldown *= 0.9;
        if (this.combo > 50) cooldown *= 0.9;

        let isExplosive = false;
        let pierce = this.stats.pierce || 0;
        let color = this.stats.color;
        const knockback = this.stats.knockback * (this.stats.knockbackMult || 1);

        if (this.transformActive) {
            dmg *= this.stats.ultModifiers.damage;

            if (this.currentForm === 'BLACK ICE') {
                for (let i = 0; i < 8; i++) shots.push(angle + (Math.PI / 4) * i);
                dmg *= 1.5; color = '#000'; cooldown = 20 * this.cooldownMultiplier;
                pierce += 10; // Ult pierce
            } else if (this.currentForm === 'LAVA') {
                shots.push(angle + (runState.rng() - 0.5) * 0.1);
                cooldown = 3 * this.cooldownMultiplier; dmg *= 0.8; color = '#e67e22';
            } else if (this.currentForm === 'CREEPER') {
                shots.push(angle);
                size = 15; pierce = 100; dmg *= 2; cooldown = 40 * this.cooldownMultiplier; color = '#27ae60';
            } else if (this.currentForm === 'OCEAN') {
                shots.push(angle);
                speed *= 1.5; cooldown = 8 * this.cooldownMultiplier; color = '#3498db';
            } else if (this.currentForm === 'IRON') {
                shots.push(angle);
                size = 12; dmg *= 3; speed *= 0.8; cooldown = 50 * this.cooldownMultiplier; color = '#7f8c8d';
            }
        } else {
            if (this.type === 'plant') { shots.push(angle - 0.2, angle, angle + 0.2); }
            else { shots.push(angle); }
            if (this.buffs.multi > 0) {
                shots.push(angle - 0.25, angle + 0.25);
            }

            // Fire Hero Special Trait
            if (this.type === 'fire' && runState.rng() < (this.stats.explodeChance || 0)) {
                isExplosive = true;
                color = '#e67e22'; // Orange tint for explosive shots
                size *= 1.5; // Increase size for explosion
                dmg *= 1.2; // Slightly increase damage
            }
        }

        shots.forEach(a => {
            // Calculate Crit
            const isCrit = runState.rng() < this.critChance;
            const finalDmg = dmg * (isCrit ? this.critMultiplier : 1);

            const vel = { x: Math.cos(a) * speed, y: Math.sin(a) * speed };
            const proj = Projectile.acquire(this.x, this.y, vel, finalDmg, color, size, this.type, knockback, false, isExplosive, isCrit);
            proj.owner = this; // Set Owner for PVP logic
            if (pierce > 0) proj.pierce = pierce;
            projectiles.push(proj);
            currentRunStats.missilesFired++; // Track Missiles

            if (!this.transformActive) {
                for (let i = 1; i <= this.extraProjectiles; i++) {
                    // Extra projectiles also roll for crit independently
                    const isExtraCrit = runState.rng() < this.critChance;
                    const extraDmg = dmg * (isExtraCrit ? this.critMultiplier : 1);

                    // Add slight spread to extra projectiles so they are visible
                    const spreadAngle = (runState.rng() - 0.5) * 0.2; // +/- 0.1 radians (~5.7 degrees)
                    const spreadVel = {
                        x: Math.cos(angle + spreadAngle) * speed,
                        y: Math.sin(angle + spreadAngle) * speed
                    };

                    // Spawn exactly at hero position
                    const extraProj = Projectile.acquire(this.x, this.y, spreadVel, extraDmg, this.stats.color, size, this.type, knockback, false, false, isExtraCrit);
                    extraProj.owner = this;
                    if (pierce > 0) extraProj.pierce = pierce;
                    projectiles.push(extraProj);
                    currentRunStats.missilesFired++; // Track Missiles
                }
            }
        });

        this.rangeCooldown = cooldown;
    }

    melee() {
        const _w = this._world ?? window._world;
        const { meleeAttacks, audioManager } = _w ?? {};
        if (this.meleeCooldown > 0) return;
        if (typeof isChaosShuffleMode !== 'undefined' && isChaosShuffleMode && typeof checkChaosEvent === 'function') checkChaosEvent('ATTACK');

        if (this.type === 'earth') audioManager?.play('melee_earth');
        else audioManager?.play('melee_all');

        const angle = this.aimAngle; // Use stored aim angle

        const isCrit = runState.rng() < this.critChance;
        const finalDmg = this.stats.meleeDmg * this.damageMultiplier * (isCrit ? this.critMultiplier : 1);

        meleeAttacks.push(MeleeSwipe.acquire(this.x, this.y, angle, finalDmg, this.stats.color, this.meleeRadius, isCrit, this));
        this.meleeCooldown = this.meleeMaxCooldown * this.cooldownMultiplier;
        this.customMelee?.(angle); // Void: Rift Slash
    }
}

// Memoize the computed hero-stat block. The function is pure over
// (type, saveData[type], saveData.metaUpgrades, saveData.global.unlockedAchievements) —
// stringifying that tuple gives a cache key that auto-invalidates whenever any
// of those mutate (skill-node unlock, prestige bump, meta-shop buy, achievement
// claim). The cached object is the post-derivation `base`; every call returns a
// fresh clone so callers can mutate freely without contaminating the cache.
const _heroStatsCache = new Map();
const _cloneStats = (s) => (typeof structuredClone === 'function')
    ? structuredClone(s) : JSON.parse(JSON.stringify(s));

window.invalidateHeroStatsCache = function () { _heroStatsCache.clear(); };

/**
 * Build the fully-derived HeroStats for `type` (base stats + meta upgrades +
 * prestige + skill tree + achievement bonuses). Memoised per
 * (type, prestige:unlocked:level, metaUpgrades, achievements).
 * @param {import('./types/schemas.js').HeroType} type
 * @returns {import('./types/schemas.js').HeroStats}
 */
window.getHeroStats = function (type) {
    const heroData = saveData[type];
    const meta = saveData.metaUpgrades || {};
    const achList = (saveData.global && saveData.global.unlockedAchievements) || [];
    const cacheKey = type
        + '|' + (heroData ? `${heroData.prestige}:${heroData.unlocked}:${heroData.level}` : 'x')
        + '|' + JSON.stringify(meta)
        + '|' + achList.join(',');
    const cached = _heroStatsCache.get(cacheKey);
    if (cached) return _cloneStats(cached);

    const base = _cloneStats(BASE_HERO_STATS[type]);
    const treeData = window.generateHeroSkillTree(type);

    base.ultModifiers = { damage: 1, speed: 1 };

    // Apply Meta Upgrades (Permanent Shop)
    base.hp += (saveData.metaUpgrades.health || 0) * 5;
    base.rangeDmg *= (1 + (saveData.metaUpgrades.power || 0) * 0.01);
    base.meleeDmg *= (1 + (saveData.metaUpgrades.power || 0) * 0.01);
    base.speed *= (1 + (saveData.metaUpgrades.swift || 0) * 0.01);

    // Breakdown tracking
    base.breakdown = {
        damage: { tree: 0, ach: 0 },
        health: { tree: 0, ach: 0 },
        speed: { tree: 0, ach: 0 },
        cooldown: { tree: 0, ach: 0 },
        defense: { tree: 0, ach: 0 },
        projectiles: { tree: 0, ach: 0 },
        luck: { tree: 0, ach: 0 },
        explodeChance: { tree: 0, ach: 0 }
    };

    // New Stats Defaults
    base.pierce = (type === 'ice') ? 2 : 0;
    base.blastRadiusMult = 1;
    base.knockbackMult = 1;
    base.defense = (saveData.metaUpgrades.defense || 0) * 0.01; // Apply Void Shell
    base.extraProjectiles = 0;
    base.meleeRadiusMult = 1;
    base.explodeChance = 0;
    base.critChance = 0; // on top of the hero's own
    base.goldMultiplier = 1; // Initialize gold multiplier
    base.xpMultiplier = 1 + (saveData.metaUpgrades.wisdom || 0) * 0.02; // Apply Void Mind

    // Earth Hero Stats (Defaults)
    base.momentumCap = 100;
    base.ramDmgMult = 1;
    base.momentumDecayMult = 1;

    const prestigeMult = 1 + (heroData.prestige * 0.2); // Reduced from 0.5 to 0.2
    base.hp *= prestigeMult;
    base.rangeDmg *= prestigeMult;
    base.meleeDmg *= prestigeMult;
    base.goldMultiplier *= prestigeMult; // Apply prestige to gold gain

    const unlockedCount = heroData.unlocked;
    for (let i = 0; i < unlockedCount; i++) {
        const node = treeData[i];
        if (node.type === 'DAMAGE') { base.rangeDmg *= (1 + node.value); base.breakdown.damage.tree += node.value; }
        if (node.type === 'HEALTH') { base.hp *= (1 + node.value); base.breakdown.health.tree += node.value; }
        if (node.type === 'SPEED') { base.speed *= (1 + node.value); base.breakdown.speed.tree += node.value; }
        if (node.type === 'COOLDOWN') {
            base.rangeCd *= (1 - node.value);
            base.meleeCd *= (1 - node.value);
            base.breakdown.cooldown.tree += node.value;
        }
        if (node.type === 'ULT_DAMAGE') base.ultModifiers.damage += node.value;
        if (node.type === 'ULT_SPEED') base.ultModifiers.speed += node.value;

        // Specifics
        if (node.type === 'BLAST') base.blastRadiusMult += node.value;
        if (node.type === 'EXPLODE_CHANCE') { base.explodeChance += node.value; base.breakdown.explodeChance.tree += node.value; }
        if (node.type === 'KNOCK') base.knockbackMult += node.value;
        if (node.type === 'PIERCE') base.pierce += node.value;
        if (node.type === 'SPLIT') {
            base.extraProjectiles += node.value;
            base.breakdown.projectiles.tree += node.value;
            // Nerf damage: 20% reduction per extra projectile (Additive divisor, not compounding)
            base.rangeDmg /= (1 + (0.2 * node.value));
        }
        if (node.type === 'ARMOR') { base.defense += node.value; base.breakdown.defense.tree += node.value; }
        if (node.type === 'MELEE') base.meleeRadiusMult += node.value;
        if (node.type === 'CRIT') base.critChance += node.value;

        // DLC Hook: Apply Node
        if (window.HERO_LOGIC && window.HERO_LOGIC[type] && window.HERO_LOGIC[type].applySkillNode) {
            window.HERO_LOGIC[type].applySkillNode(base, node);
        }
    }

    // Apply Achievement Bonuses
    if (saveData.global.unlockedAchievements) {
        saveData.global.unlockedAchievements.forEach(id => {
            const ach = ACHIEVEMENTS.find(a => a.id === id);
            if (ach) {
                if (ach.bonus.type === 'damage') { base.rangeDmg *= (1 + ach.bonus.val); base.breakdown.damage.ach += ach.bonus.val; }
                if (ach.bonus.type === 'health') { base.hp *= (1 + ach.bonus.val); base.breakdown.health.ach += ach.bonus.val; }
                if (ach.bonus.type === 'gold') { base.goldMultiplier += ach.bonus.val; } // Note: Gold isn't in breakdown yet, but works
                if (ach.bonus.type === 'xp') base.xpMultiplier += ach.bonus.val;
                if (ach.bonus.type === 'knockback') base.knockbackMult += ach.bonus.val;
                if (ach.bonus.type === 'defense') { base.defense += ach.bonus.val; base.breakdown.defense.ach += ach.bonus.val; }

                // NEW TYPES
                if (ach.bonus.type === 'speed') {
                    base.speed *= (1 + ach.bonus.val);
                    base.breakdown.speed.ach += ach.bonus.val;
                }
                if (ach.bonus.type === 'cooldown') {
                    base.rangeCd *= (1 - ach.bonus.val);
                    base.meleeCd *= (1 - ach.bonus.val);
                    base.breakdown.cooldown.ach += ach.bonus.val;
                }
            }
        });
    }

    base.hp = Math.floor(base.hp);
    _heroStatsCache.set(cacheKey, _cloneStats(base));
    return base;
};
// ESM exports — Node 24+ `require()` returns the namespace, server/loader.js
// unwraps via `.default`. The window shim keeps classic-script callers seeing
// the bare `Player` identifier unchanged.
export { Player };
export default Player;
