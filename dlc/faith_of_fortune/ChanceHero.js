// Explicit renderer imports (was: window-shim lookup).
import { FloatingText } from '../../Entities/FloatingText.js';
import { Projectile } from '../../Entities/Projectile.js';
// GoldDrop class removed in — replaced by spawnGoldDrop ECS helper.
import { runState } from '../../RunState.js';
import { spawnGoldDrop } from '../../core/systems/goldDropSystem.js';
import { registerLooks } from '../../core/systems/projectileLooks.js';
import { viewNow } from '../../core/viewClock.js';
import { lightFire } from '../../core/systems/burningGround.js';
import { harm, hasRune, insideDreamscape, revelationAt, runeHolder } from '../../core/systems/statusEffects.js';
import { karmaHeal, luckFromRegen, regenFromLuck } from './karma.js';

const TIERS = ['BAD', 'MEH', 'GOOD', 'DIAMOND', 'JACKPOT']; // slot results, worst first

/** A die rolls as fast as it flies. */
function spin(die) {
    const v = die.velocity;
    die._rotation = (die._rotation || 0) + Math.hypot(v.x, v.y) * 0.05 + (die._spinSpeed || 0.1) * 0.5;
}

// What the shots look like (core/systems/projectileLooks.js)
const DIE = {
    sent: ['_face', '_spinSpeed'],
    step: spin,
    draw(p, ctx) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p._rotation || 0);
        const size = p.radius * 2;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fillStyle = '#fff';
        ctx.fillRect(-p.radius, -p.radius, size, size);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-p.radius, -p.radius, size, size);
        ctx.fillStyle = (p.color === '#ffffff' || p.color === '#fff') ? '#000000' : p.color;
        const dotSize = size / 5;
        const q = size / 4;
        const face = p._face || 1;
        if (face % 2 === 1) ctx.fillRect(-dotSize / 2, -dotSize / 2, dotSize, dotSize);
        if (face > 1) {
            ctx.fillRect(-q - dotSize / 2, -q - dotSize / 2, dotSize, dotSize);
            ctx.fillRect(q - dotSize / 2, q - dotSize / 2, dotSize, dotSize);
        }
        if (face > 3) {
            ctx.fillRect(q - dotSize / 2, -q - dotSize / 2, dotSize, dotSize);
            ctx.fillRect(-q - dotSize / 2, q - dotSize / 2, dotSize, dotSize);
        }
        if (face === 6) {
            ctx.fillRect(-q - dotSize / 2, -dotSize / 2, dotSize, dotSize);
            ctx.fillRect(q - dotSize / 2, -dotSize / 2, dotSize, dotSize);
        }
        ctx.restore();
    },
};
registerLooks({ DICE: DIE, EXPLOSIVE_DICE: DIE });

// Chance (Magenta) Hero Logic
// Playstyle: High Risk, RNG, Luck Manipulation
// Damage is random, abilities are random.

class ChanceHero {
    static init(player) {
        // Base Stats (Volatile)
        player.speedMultiplier = 1.1;
        player.damageMultiplier = 1.0;

        // Unique Attribute: Luck (0 to 100 scale)
        player.luck = 10 + (player.stats.luck || 0) + (hasRune(player, 'ch1') ? 10 : 0);
        player.critChance = 0.1 + (player.stats.critChance || 0) + (hasRune(player, 'ch2') ? 0.1 : 0);
        player.critMultiplier = 2.0; // Big crits

        // Resource: Tokens (for Special?) or just Cooldown
        player.specialName = "SLOTS";
        player.specialMaxCooldown = 900; // 15s

        player.customUpdate = (dx, dy, world) => ChanceHero.update(player, dx, dy, world);
        player.customSpecial = (world) => ChanceHero.useSpecial(player, world);
        player.customDraw = (ctx, gpu) => { player.drawBody(gpu); ChanceHero.draw(player, ctx); };
        player.shoot = (dx, dy, world) => ChanceHero.shootDice(player, dx, dy, world);

        // Form Name
        player.getFormName = function () { return 'JACKPOT'; };



        // Slots State
        player.slotMachine = {
            active: false,
            timer: 0,
            reels: [0, 0, 0], // 0-5 symbols
            outcome: null
        };

        // Symbols: 0: Cherry, 1: Bell, 2: Bar, 3: 7, 4: Diamond, 5: Skull

        // Registration happens once at module load; init() should not duplicate it.
    }

    static checkConvergence(player, id) {
        return hasRune(player, id);
    }

    // Karma: what Luck gives in regeneration comes back as Luck.
    static luckOf(player) {
        return player.luck + (hasRune(player, 'cv_s_ch') ? luckFromRegen(regenFromLuck(player.luck)) : 0);
    }

    // Lucky Ray: one tier better while Revelation is active.
    static slotResult(outcome) {
        if (!runeHolder('cv_ror_lit_chance') || !revelationAt()) return outcome;
        return TIERS[Math.min(TIERS.length - 1, TIERS.indexOf(outcome) + 1)];
    }


    static getSkillTreeWeights() {
        return { CHANCE_LUCK: 0.30, CRIT: 0.20, DAMAGE: 0.15, SPEED: 0.15, COOLDOWN: 0.10, PROJECTILE: 0.10 };
    }

    static getSkillNodeDetails(type, val, desc) {
        if (type === 'CHANCE_LUCK') return { val: 1, desc: "+1 Luck" };
        if (type === 'PROJECTILE') return { val: 1, desc: "+1 Projectile" };
        return { val, desc };
    }

    // SKILL TREE: Permanent Meta-Progression
    static applySkillNode(base, node) {
        if (node.type === 'CHANCE_LUCK') base.luck = (base.luck || 0) + node.value;
        if (node.type === 'PROJECTILE') base.extraProjectiles += node.value;
    }

    // LEVEL UP: Per-Run Upgrades
    static applyUpgrade(player, type, world) {
        const _w = world ?? window._world;
        const { createExplosion, goldDrops, showNotification, saveData } = _w ?? {};
        if (type === 'transform') {
            player.transformActive = true;
            player.currentForm = 'JACKPOT';
            player.luck = 100;
            player.jackpotTimer = 600;
            if (typeof createExplosion !== 'undefined') createExplosion(player.x, player.y, '#ff00ff', 60);
            if (typeof goldDrops !== 'undefined') {
                for (let i = 0; i < 20; i++) spawnGoldDrop(runState, player.x, player.y);
            }
            if (typeof showNotification === 'function') showNotification("ALL IN — JACKPOT FORM!", "#ff00ff");
            return true;
        }
        if (type === 'chance_luck') {
            player.luck = (player.luck || 10) + 10;
            if (typeof saveData !== 'undefined') {
                saveData.global.chance_total_luck = (saveData.global.chance_total_luck || 0) + 10;
            }
            return true;
        }
        if (type === 'big_gamble') {
            player.triggerBigGamble = true;
            return true;
        }
        if (type === 'projectile') {
            player.extraProjectiles = (player.extraProjectiles || 0) + 1;
            return true;
        }

        // Overrides for Standard Types (Chance Hero has stronger/different variants)
        if (type === 'crit') {
            player.critChance = (player.critChance || 0) + 0.10; // +10%
            return true;
        }
        if (type === 'damage') {
            player.damageMultiplier = (player.damageMultiplier || 1) + 0.20; // +20%
            return true;
        }
        if (type === 'speed') {
            player.speedMultiplier = (player.speedMultiplier || 1) + 0.10; // +10%
            return true;
        }
        if (type === 'cooldown') {
            player.cooldownMultiplier = (player.cooldownMultiplier || 1) - 0.10; // -10%
            return true;
        }

        return false;
    }

    static roll(max, luck, min = 1) {

        let val = Math.random();

        // Luck Mechanic: Reroll chance
        if (Math.random() < (luck / 200)) { // 50% chance at 100 luck to 'reroll for better'
            val = Math.max(val, Math.random());
        }

        return min + (val * (max - min));
    }

    static update(player, dx, dy, world) {
        const _w = world ?? window._world;
        const { frame, wave, showNotification, createExplosion, audioManager, goldDrops } = _w ?? {};
        // Convergence Updates

        if ((frame ?? window.frame) % 60 === 0) karmaHeal(player, ChanceHero.luckOf(player));

        // Golden Magnet (cv_ch_m)
        const hasMagnet = ChanceHero.checkConvergence(player, 'cv_ch_m');
        if (hasMagnet) {
            player.pickupRange = (player.radius + 20) * 2; // +100% Range
        } else {
            player.pickupRange = undefined; // Reset if not valid (though convergences are perm per run)
        }

        // Windfall Decay (uses player.buffs.tempSpeed; multiplier applied by Player.js)
        if (player.windfallActive) {
            if (player.speedBuffTimer > 0) {
                player.speedBuffTimer--;
                if (!player.buffs) player.buffs = {};
                player.buffs.tempSpeed = 0.5; // +50%
            } else {
                player.windfallActive = false;
                if (player.buffs) player.buffs.tempSpeed = 0;
            }
        }

        // Convergence: Money Tree (cv_ch_p)
        const hasMoneyTree = ChanceHero.checkConvergence(player, 'cv_ch_p');
        if (hasMoneyTree && (wave ?? window.wave) > (player.lastInterestWave || 0)) {
            const interest = Math.floor(player.gold * 0.01);
            if (interest > 0) {
                player.gold += interest;
                if (typeof showNotification === 'function') showNotification(`INTEREST: +${interest}G`, "#2ecc71");
            }
            player.lastInterestWave = wave ?? window.wave;
        }

        // Form Logic: JACKPOT
        if (player.transformActive && player.currentForm === 'JACKPOT') {
            player.luck = 100;
            player.jackpotTimer--;

            // Auto-trigger slot machine every 60 frames (guaranteed jackpot)
            if ((frame ?? window.frame) % 60 === 0 && !player.slotMachine.active) {
                player.slotMachine.active = true;
                player.slotMachine.timer = 30;
                player.slotMachine.outcome = 'JACKPOT';
            }

            if ((frame ?? window.frame) % 30 === 0 && typeof createExplosion !== 'undefined') {
                createExplosion(player.x, player.y, "#ff00ff", 5);
            }

            if (player.jackpotTimer <= 0) {
                player.transformActive = false;
                if (typeof showNotification === 'function') showNotification("LUCK RUNS OUT...", "#888");
            }
        }

        // BIG GAMBLE LOGIC
        if (player.triggerBigGamble) {
            player.triggerBigGamble = false;
            player.bigSlotMachine = {
                active: true,
                timer: 180, // 3 Seconds to build tension
                reels: [0, 0, 0],
                outcome: null
            };

            // Freeze Context
            if (window.ctx && window.canvas) {
                ChanceHero.snapshot = window.snapshotFrame ? window.snapshotFrame() : null; // none on the server
                window.isBigGambleActive = true;
            }

            if (typeof audioManager !== 'undefined') {
                // audioManager.play('menu_open');
                audioManager.startLoop('big_gamble');
            }
        }

        // Standard Slot Machine Logic (Mini)
        if (player.slotMachine.active) {
            player.slotMachine.timer--;

            // Spin Animation (Randomize Reels)
            if (player.slotMachine.timer > 0 && player.slotMachine.timer % 5 === 0) {
                player.slotMachine.reels = [
                    Math.floor(Math.random() * 6),
                    Math.floor(Math.random() * 6),
                    Math.floor(Math.random() * 6)
                ];
                // Sound handled by loop
            }

            // Resolve
            if (player.slotMachine.timer <= 0) {
                ChanceHero.resolveSlots(player);
                player.slotMachine.active = false;
                if (typeof audioManager !== 'undefined') audioManager.stopLoop('special_chance');
            }
        }
    }

    static updateBigGamble(player) {
        if (!player.bigSlotMachine || !player.bigSlotMachine.active) return;

        player.bigSlotMachine.timer--;

        // Spin Animation
        if (player.bigSlotMachine.timer > 0 && player.bigSlotMachine.timer % 5 === 0) {
            player.bigSlotMachine.reels = [
                Math.floor(Math.random() * 6),
                Math.floor(Math.random() * 6),
                Math.floor(Math.random() * 6)
            ];
            // Sound handled by loop
        }

        // Resolve
        if (player.bigSlotMachine.timer <= 0) {
            ChanceHero.resolveBigSlots(player);
            player.bigSlotMachine.active = false;
            if (typeof audioManager !== 'undefined') audioManager.stopLoop('big_gamble');

            // Unfreeze
            window.isBigGambleActive = false;
            ChanceHero.snapshot = null;
        }
    }

    static drawBigGamble(ctx) {
        // Draw Snapshot (Frozen Background)
        if (ChanceHero.snapshot) {
            ctx.drawImage(ChanceHero.snapshot, 0, 0, canvas.width, canvas.height);
        }

        // Draw UI Overlay
        ChanceHero.drawUI(ctx);
    }

    static resolveBigSlots(player) {
        // Determine Outcome based on Luck but with high stakes
        // Logic similar to useSpecial but more extreme
        const pBad = 0.30 - (player.luck * 0.002); // Higher chance of bad initially
        const pMeh = 0.40 - (player.luck * 0.002);
        const pGood = 0.15 + (player.luck * 0.002);
        const pDiamond = 0.10 + (player.luck * 0.001);
        const pJackpot = 0.05 + (player.luck * 0.001);

        const roll = Math.random();
        let outcome = 'MEH';

        if (roll < pJackpot) outcome = 'JACKPOT';
        else if (roll < pJackpot + pDiamond) outcome = 'DIAMOND';
        else if (roll < pJackpot + pDiamond + pGood) outcome = 'GOOD';
        else if (roll < pJackpot + pDiamond + pGood + pMeh) outcome = 'MEH';
        else outcome = 'BAD';

        player.bigSlotMachine.outcome = outcome;

        // Visuals
        if (outcome === 'JACKPOT') player.bigSlotMachine.reels = [3, 3, 3]; // 777
        else if (outcome === 'BAD') player.bigSlotMachine.reels = [5, 5, 5]; // Skulls
        else if (outcome === 'GOOD') player.bigSlotMachine.reels = [0, 0, 0]; // Cherries
        else if (outcome === 'MEH') player.bigSlotMachine.reels = [1, 2, 4]; // Random
        else if (outcome === 'DIAMOND') player.bigSlotMachine.reels = [4, 4, 4];

        if (typeof showNotification === 'function')
            showNotification("BIG GAMBLE: " + outcome, outcome === 'BAD' ? "#ff0000" : "#ff00ff");

        if (typeof audioManager !== 'undefined') {
            if (outcome === 'JACKPOT') audioManager.play('big_gamble_jackpot');
            else if (outcome === 'BAD') audioManager.play('big_gamble_lose');
            else if (outcome === 'GOOD' || outcome === 'DIAMOND') audioManager.play('big_gamble_win');
            else audioManager.play('big_gamble_neutral');
        }

        // Effects
        if (outcome === 'JACKPOT') {
            // IMMORTALITY... almost
            player.maxHp += 777;
            player.hp = player.maxHp;
            player.damageMultiplier += 2.0; // Permanent +200%
            if (typeof createExplosion !== 'undefined') createExplosion(player.x, player.y, "#ff00ff", 100);
            // Audio handled above
        }
        else if (outcome === 'BAD') {
            // 1 HP.
            if (player.isCPU) {
                // AI Safety: Don't suicide. Take 25% max HP dmg.
                player.hp = Math.max(1, player.hp - (player.maxHp * 0.25));
            } else {
                player.hp = 1;
                window.showNotification("HP REDUCED TO 1", "#ff0000");
            }
            // Debuff
            const _prevSpeed = player.speedMultiplier;
            player.speedMultiplier *= 0.5;
            setTimeout(() => { if (player) player.speedMultiplier = _prevSpeed; }, 5000); // 5s slow
        }
        else if (outcome === 'GOOD') {
            // Heal Full + Gold
            player.hp = player.maxHp;
            for (let i = 0; i < 50; i++) spawnGoldDrop(runState, player.x, player.y);
        }
        else if (outcome === 'DIAMOND') {
            // 60s Invincibility
            player.invincibleTimer = 3600; // 60s
            window.showNotification("60s INVINCIBILITY", "#00ffff");
        }
        else {
            // MEH - Nothing, just sad sound
            window.showNotification("BETTER LUCK NEXT TIME", "#aaaaaa");
        }
    }

    static resolveSlots(player) {
        // Determine result based on "Simulated" reels or Forced result based on Luck
        // We already set player.slotMachine.outcome in useUltimate, now we apply cues

        const outcome = player.slotMachine.outcome;
        const symbols = ['🍒', '🔔', '➖', '7️⃣', '💎', '💀'];

        // Visual Set
        if (outcome === 'JACKPOT') player.slotMachine.reels = [3, 3, 3]; // 777
        else if (outcome === 'BAD') player.slotMachine.reels = [5, 5, 5]; // Skulls
        else if (outcome === 'GOOD') player.slotMachine.reels = [0, 0, 0]; // Cherries
        else if (outcome === 'MEH') player.slotMachine.reels = [1, 2, 4]; // Random
        else if (outcome === 'DIAMOND') player.slotMachine.reels = [4, 4, 4];

        if (typeof showNotification === 'function')
            showNotification(outcome === 'JACKPOT' ? "JACKPOT!!!" : outcome, "#ff00ff");

        // Audio Logic
        if (typeof audioManager !== 'undefined') {
            if (outcome === 'JACKPOT') audioManager.play('special_chance_jackpot');
            else if (outcome === 'BAD') audioManager.play('special_chance_lose');
            else if (outcome === 'GOOD' || outcome === 'DIAMOND') audioManager.play('special_chance_win');
            else audioManager.play('special_chance_neutral');
        }

        // Effects
        if (outcome === 'JACKPOT') {
            // Screen Wipe Damage
            if (typeof enemies !== 'undefined') enemies.forEach(e => {
                harm(e, 7777, player);
                createExplosion(e.x, e.y, "#ff00ff", 20);
            });
            if (typeof saveData !== 'undefined') {
                saveData.global.chance_jackpots = (saveData.global.chance_jackpots || 0) + 1;
            }
            // Sound handled above
        }
        else if (outcome === 'BAD') {
            // Self Damage or Debuff
            if (!player.isCPU) player.takeDamage(10);
            if (typeof enemies !== 'undefined') enemies.forEach(e => {
                // But also damage enemies near
                if (Math.hypot(e.x - player.x, e.y - player.y) < 200) e.hp -= 50;
            });
        }
        else if (outcome === 'GOOD') {
            // Heal
            player.hp = Math.min(player.maxHp, player.hp + 50);
            // Drop Gold
            for (let i = 0; i < 10; i++) spawnGoldDrop(runState, player.x, player.y);
        }
        else if (outcome === 'DIAMOND') {
            // Invincibility + Damage Buff
            player.invincibleTimer = 300; // 5s
            const _prevDmg = player.damageMultiplier;
            player.damageMultiplier *= 2;
            setTimeout(() => { if (player) player.damageMultiplier = _prevDmg; }, 5000);
        }
        else {
            // MEH: Small explosion
            createExplosion(player.x, player.y, "#fff", 50);
            if (typeof enemies !== 'undefined') enemies.forEach(e => {
                if (Math.hypot(e.x - player.x, e.y - player.y) < 100) e.hp -= 100;
            });
        }
    }

    static shootDice(player, dx, dy, world) {
        const _w = world ?? window._world;
        const { audioManager, projectiles } = _w ?? {};
        if (player.rangeCooldown > 0) return;

        if (audioManager) audioManager.play('attack_chance');

        // RNG Damage logic
        const minDmg = 1;
        const luck = ChanceHero.luckOf(player);
        const maxDmg = 500 * (1 + (luck / 100));
        // Skill tree, shop, hard mode and level-ups raise what the dice roll
        const power = player.stats.rangeDmg / BASE_HERO_STATS.chance.rangeDmg * player.damageMultiplier;
        let baseDmg = ChanceHero.roll(maxDmg, luck, minDmg) * power;
        const jackpotDice = hasRune(player, 'ch3');

        const hasHotStreak = ChanceHero.checkConvergence(player, 'cv_ch_f');

        // Crit Logic
        let isCrit = false;
        if (Math.random() < player.critChance + (luck / 200)) {
            baseDmg *= player.critMultiplier;
            isCrit = true;
        }

        const radius = Math.max(5, Math.min(15, baseDmg / 20)); // Size based on damage

        if (typeof projectiles !== 'undefined') {
            let count = 1 + (player.extraProjectiles || 0);
            if (player.buffs && player.buffs.multi > 0) count += 1; // Support Spread/Multi Buff

            // Generate faces
            const faces = [];
            for (let k = 0; k < count; k++) faces.push(Math.floor(Math.random() * 6) + 1);

            // Determine mismatch/match logic (if all match and count > 1, big boom)
            const allMatch = count > 1 && faces.every(f => f === faces[0]);
            const isJackpotForm = player.transformActive && player.currentForm === 'JACKPOT';
            const effectiveAllMatch = allMatch || isJackpotForm;

            for (let i = 0; i < count; i++) {
                // Fan Spread for Chance
                // Center is aimAngle
                const spread = 0.2; // Radians
                const angle = player.aimAngle + ((i - (count - 1) / 2) * spread);
                const speed = 22 + Math.random() * 6; // Start fast for "toss" effect

                const isExplosive = effectiveAllMatch;
                const isPair = !effectiveAllMatch && count > 1 && faces.filter(f => f === faces[i]).length > 1;

                const projScale = (isExplosive ? 2.0 : (isPair ? 1.5 : 1.0));

                const dieColor = isExplosive ? '#ff0000' : (isPair ? '#ff00ff' : '#ffffff');
                const dieDmg = baseDmg * projScale;
                const dieType = isExplosive ? 'EXPLOSIVE_DICE' : 'DICE';
                const proj = Projectile.acquire(
                    player.x, player.y,
                    { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
                    dieDmg, dieColor, radius * projScale, dieType, 0, false, isExplosive, false
                );
                if (!proj || (typeof proj._slotIdx === 'function' && proj._slotIdx() < 0)) continue;
                proj.life = 60;
                proj.owner = player;
                proj._face = faces[i];
                proj._rotation = 0;
                proj._spinSpeed = (Math.random() - 0.5) * 0.4;
                proj._isExplosive = isExplosive;
                proj._isJackpotForm = isJackpotForm;
                proj._hotStreak = isCrit && hasHotStreak;
                const lucky777 = jackpotDice && Math.random() < 0.01;
                proj.onHit = function (enemy) {
                    if (lucky777) ChanceHero.hit777(player, enemy, dieDmg);
                    if (this._isExplosive) {
                        if (typeof createExplosion !== 'undefined') createExplosion(this.x, this.y, '#ff0000', 60);
                        if (typeof enemies !== 'undefined') {
                            enemies.forEach(e => {
                                if (Math.hypot(e.x - this.x, e.y - this.y) < 100) {
                                    e.hp -= this.damage;
                                }
                            });
                        }
                        if (this._isJackpotForm && Math.random() < 0.25 && typeof enemies !== 'undefined') {
                            const bounceTarget = enemies.find(nb => nb !== enemy && nb.hp > 0 &&
                                Math.hypot(nb.x - this.x, nb.y - this.y) < 200);
                            if (bounceTarget) {
                                bounceTarget.hp -= this.damage * 0.75;
                                if (typeof createExplosion !== 'undefined') createExplosion(bounceTarget.x, bounceTarget.y, '#ff00ff', 15);
                            }
                        }
                    }
                    return 'DEFAULT';
                };
                proj.update = function () {
                    const v = this.velocity;
                    v.x *= 0.94;
                    v.y *= 0.94;
                    this.x += v.x;
                    this.y += v.y;
                    if (this._hotStreak && this.life % 3 === 0) lightFire(player, this.x, this.y, 30, 90);
                    spin(this);
                    const l = this.life;
                    if (l !== null) this.life = l - 1;
                };
            }
        }

        player.rangeCooldown = player.stats.rangeCd * player.cooldownMultiplier;
    }

    // Jackpot rune: 777 times the damage, on a boss at most what the slot machine's jackpot does.
    static hit777(player, enemy, dmg) {
        enemy.hp -= Math.min(dmg * 777, enemy.isBoss ? 7777 : Infinity) - dmg; // the die itself still hits
        if (enemy.hp <= 0) { enemy.killer = player; enemy.lastHitBy = 'PROJECTILE'; }
        createExplosion(enemy.x, enemy.y, '#ff00ff', 40);
        floatingTexts.push(FloatingText.acquire(enemy.x, enemy.y - 45, '777', '#ff00ff', 32));
    }

    static useSpecial(player, world) {
        const _w = world ?? window._world;
        const { audioManager } = _w ?? {};
        if (player.slotMachine.active) return;

        player.slotMachine.active = true;
        player.slotMachine.timer = 120; // 2 seconds spin

        if (typeof audioManager !== 'undefined') audioManager.startLoop('special_chance');

        // Determine Outcome Immediately based on Luck
        // Base Weights:
        // BAD (Skull): 20%
        // MEH (Bell/Bar): 50%
        // GOOD (Cherry): 20%
        // DIAMOND: 9%
        // JACKPOT (777): 1%

        // Apply Luck Modifier
        // Luck 0: Standard
        // Luck 100: Bad 0%, Meh 30%, Good 40%, Diamond 20%, Jackpot 10%

        const luck = ChanceHero.luckOf(player);
        const pMeh = 0.50 - (luck * 0.002);
        const pGood = 0.20 + (luck * 0.002);
        const pDiamond = 0.09 + (luck * 0.001);
        const pJackpot = 0.01 + (luck * 0.001);

        // Normalize if needed, but simple cumulative check is easier
        const roll = Math.random();

        let outcome = 'MEH';

        // Cumulative Distribution
        const acc = 0;

        // Check Jackpot first (High roll needed? No, usually low P)
        // Let's do thresholds:
        // 0 -> pBad -> Skulls
        // pBad -> pBad+pMeh -> Meh
        // ...

        // Actually, let's simplify logic:
        if (roll < pJackpot) outcome = 'JACKPOT';            // 1% - 11%
        else if (roll < pJackpot + pDiamond) outcome = 'DIAMOND';
        else if (roll < pJackpot + pDiamond + pGood) outcome = 'GOOD';
        else if (roll < pJackpot + pDiamond + pGood + pMeh) outcome = 'MEH';
        else outcome = 'BAD'; // Remaining

        // Ultimate Form FORCE
        if (player.transformActive && player.currentForm === 'JACKPOT') {
            // Always Good or better
            if (outcome === 'BAD' || outcome === 'MEH') outcome = 'GOOD';
            if (Math.random() < 0.5) outcome = 'JACKPOT';
        }

        player.slotMachine.outcome = ChanceHero.slotResult(outcome);

        // Trigger Cooldown. Lucky Dream: half of it inside a Dreamscape
        const dreamt = runeHolder('cv_ror_drm_chance') && insideDreamscape(player.x, player.y);
        player.specialCooldown = player.specialMaxCooldown * (dreamt ? 0.5 : 1);
    }

    // Draw pass (camera transform active): lucky symbols orbiting in JACKPOT form.
    static draw(player, ctx) {

        if (!player.transformActive || player.currentForm !== 'JACKPOT') return;
        const symbols = ['7', '💎', '🔔', '🍒'];
        ctx.save();
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ff00ff';
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 4; i++) {
            const a = ((window.frame || 0) * 0.04) + (i * Math.PI / 2);
            ctx.fillText(symbols[i], player.x + Math.cos(a) * 60, player.y + Math.sin(a) * 60);
        }
        ctx.restore();
    }

    static drawUI(ctx) {
        if (!window.player || window.player.type !== 'chance') return;
        const player = window.player;

        // Draw Big Gamble Overlay
        if (player.bigSlotMachine && player.bigSlotMachine.active) {
            ctx.save();
            // Note: Context is already in Screen Space from game.js
            // Do NOT reset transform as it might break global scaling

            const cx = window.canvas.width / 2;
            const cy = window.canvas.height / 2;

            // Overlay Dim
            ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
            ctx.fillRect(0, 0, window.canvas.width, window.canvas.height);

            // Machine Body
            ctx.shadowBlur = 40;
            ctx.shadowColor = "#ff00ff";
            ctx.fillStyle = "#222";
            ctx.fillRect(cx - 200, cy - 100, 400, 200);

            ctx.lineWidth = 10;
            ctx.strokeStyle = `hsl(${Math.floor(viewNow() / 10) % 360}, 100%, 50%)`; // Rainbow border
            ctx.strokeRect(cx - 200, cy - 100, 400, 200);

            ctx.shadowBlur = 0;

            // Title
            ctx.fillStyle = "#fff";
            ctx.font = "bold 30px Arial";
            ctx.textAlign = "center";
            ctx.fillText("BIG GAMBLE", cx, cy - 60);

            // Reels
            if (player.bigSlotMachine.reels) {
                const symbols = ['🍒', '🔔', '➖', '7️⃣', '💎', '💀'];
                ctx.font = "80px Arial";
                ctx.fillText(symbols[player.bigSlotMachine.reels[0]], cx - 100, cy + 30);
                ctx.fillText(symbols[player.bigSlotMachine.reels[1]], cx, cy + 30);
                ctx.fillText(symbols[player.bigSlotMachine.reels[2]], cx + 100, cy + 30);
            }

            ctx.restore();
        }

        // Draw Mini Slots Logic UI (Overlay but smaller/contextual)
        if (player.slotMachine && player.slotMachine.active) {
            // Calculate screen position
            const screenX = player.x - (window.arena ? window.arena.camera.x : 0);
            const screenY = player.y - (window.arena ? window.arena.camera.y : 0);

            ctx.save();
            ctx.translate(screenX, screenY - 60);
            // Box
            ctx.fillStyle = "#222";
            ctx.strokeStyle = "#ff00ff";
            ctx.lineWidth = 2;
            ctx.fillRect(-45, -20, 90, 40);
            ctx.strokeRect(-45, -20, 90, 40);

            // Reels
            const symbols = ['🍒', '🔔', '➖', '7️⃣', '💎', '💀'];
            ctx.fillStyle = "#fff";
            ctx.font = "20px Arial";
            ctx.textAlign = "center";
            ctx.fillText(symbols[player.slotMachine.reels[0]], -25, 8);
            ctx.fillText(symbols[player.slotMachine.reels[1]], 0, 8);
            ctx.fillText(symbols[player.slotMachine.reels[2]], 25, 8);

            ctx.restore();
        }
    }
}

if (typeof window.HERO_LOGIC === 'undefined') window.HERO_LOGIC = {};
window.HERO_LOGIC['chance'] = ChanceHero;
window.ChanceHero = ChanceHero;

ChanceHero.upgradePool = [
    { id: 'chance_luck', title: 'Lucky Charm', desc: '+10 Luck. Improves all rolls.', icon: '🍀' },
    { id: 'crit', title: 'High Roller', desc: '+10% Crit Chance.', icon: '🎲' },
    { id: 'damage', title: 'All In', desc: '+20% Max Damage Potential.', icon: '🎰' },
    { id: 'projectile', title: 'Double Down', desc: 'Throw +1 Extra Die.', icon: '🎲' },
    { id: 'speed', title: 'Shuffle', desc: '+10% Movement Speed.', icon: '🃏' },
    { id: 'cooldown', title: 'Quick Spin', desc: '-10% Cooldowns.', icon: '⚡' },
    { id: 'big_gamble', title: 'The Big Gamble', desc: 'Monumental Risk. Monumental Reward.', icon: '🎡' }
];

// Hook Gold Gain (Convergence)
window.HERO_LOGIC['chance'].onGainGold = function (player, amount) {
    // Liquid Assets (cv_ch_w)
    const hasLiquid = ChanceHero.checkConvergence(player, 'cv_ch_w');
    if (hasLiquid) {
        if (Math.random() < 0.1) {
            player.hp = Math.min(player.maxHp, player.hp + 1);
            if (typeof floatingTexts !== 'undefined') floatingTexts.push(FloatingText.acquire(player.x, player.y - 20, "+1 HP", "#2ecc71", 15));
        }
    }

    // Windfall (cv_ch_a)
    const hasWindfall = ChanceHero.checkConvergence(player, 'cv_ch_a');
    if (hasWindfall) {
        // Apply temporary speed buff
        player.speedBuffTimer = 120; // 2s
        // Logic needs to handle this in update, or just modify multiplier directly and reset?
        // Let's modify directly, but we need a way to decay it.
        // Easier: add to 'buffs' object if supported, or just custom logic in update
        player.windfallActive = true;
    }

    // Fool's Gold (cv_ch_e)
    const hasFools = ChanceHero.checkConvergence(player, 'cv_ch_e');
    if (hasFools && Math.random() < 0.2) {
        // Stun nearby
        if (typeof enemies !== 'undefined') {
            enemies.forEach(e => {
                if (Math.hypot(e.x - player.x, e.y - player.y) < 300) {
                    e.frozenTimer = Math.max(e.frozenTimer || 0, 60); // 1s stun
                    if (typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, "#ffff00", 5);
                }
            });
        }
    }

    // Jackpot Strike (cv_ch_l)
    const hasJackpot = ChanceHero.checkConvergence(player, 'cv_ch_l');
    if (hasJackpot) {
        // Zap nearest
        if (typeof enemies !== 'undefined') {
            const target = enemies.find(e => Math.hypot(e.x - player.x, e.y - player.y) < 400);
            if (target) {
                target.hp -= 20 * (player.damageMultiplier || 1);
                if (typeof createExplosion !== 'undefined') createExplosion(target.x, target.y, "#f1c40f", 15);
            }
        }
    }
};
