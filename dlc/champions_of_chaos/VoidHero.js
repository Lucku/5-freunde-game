// Explicit renderer imports (was: window-shim lookup).
import { FloatingText } from '../../Entities/FloatingText.js';
import { Projectile } from '../../Entities/Projectile.js';

// Void Reaver (Entropy) Hero Logic
// Name: VOID
// Concept: Melee Glitch Assassin.
// Unique: Melee attacks create rifts. Projectile stats create "Echoes" (Clones). Special is "Realm Shift".

if (typeof BASE_HERO_STATS !== 'undefined') {
    if (!BASE_HERO_STATS['void']) {
        BASE_HERO_STATS['void'] = {
            color: '#2c3e50',
            hp: 75,
            speed: 4.5,
            rangeDmg: 15,
            meleeDmg: 120,
            rangeCd: 180, // Much slower (3s)
            meleeCd: 30, // Very fast melee
            meleeRadiusMult: 1.5, // Base large swipe
            projectileSpeed: 5, // Very Slow
            projectileSize: 5,
            knockback: 5
        };
    }
}

// --- CUSTOM UPGRADE POOLS ---

const VOID_UPGRADE_POOL = [
    { id: 'health', title: 'Corrupted Heart', desc: 'Increase Max HP by 25 and Heal 20%.', icon: '🖤' },
    { id: 'radius', title: 'Rift Size', desc: 'Increase Melee/Glitch Area by 25%.', icon: '🌌' },
    { id: 'projectile', title: 'Multi-Thread', desc: '+1 Passive Bolt & +1 Melee Echo.', icon: '👻' },
    { id: 'speed', title: 'Glitch Step', desc: 'Increase Movement Speed by 10%.', icon: '⚡' },
    { id: 'cooldown', title: 'Overclock', desc: 'Reduce Cooldowns by 10%.', icon: '⏱️' },
    { id: 'defense', title: 'Firewall', desc: 'Reduce incoming damage by 5%.', icon: '🛡️' },
    { id: 'damage', title: 'Entropy', desc: 'Increase all damage dealt by 10%.', icon: '⚔️' },
    { id: 'luck', title: 'RNG Manipulation', desc: 'Increase Holy Mask drop chance.', icon: '🎲' },
    { id: 'crit', title: 'Fatal Error', desc: '+5% Crit Chance & +20% Crit Damage.', icon: '🎯' }
];

const VOID_PERM_UPGRADES = {
    health: { name: "Void Heart", desc: "+5 Starting HP", baseCost: 1000, costMult: 1.2 },
    greed: { name: "Crypto Miner", desc: "+5% Gold Gain", baseCost: 2000, costMult: 1.3 },
    power: { name: "Code Injection", desc: "+1% Damage", baseCost: 5000, costMult: 1.4 },
    swift: { name: "Fiber Optic", desc: "+1% Speed", baseCost: 3000, costMult: 1.3 },
    defense: { name: "Proxy Server", desc: "+1% Damage Reduction", baseCost: 4000, costMult: 1.5 },
    wisdom: { name: "Machine Learning", desc: "+2% XP Gain", baseCost: 2500, costMult: 1.3 }
};

if (typeof window.HERO_LOGIC === 'undefined') window.HERO_LOGIC = {};

window.HERO_LOGIC['void'] = {
    upgradePool: VOID_UPGRADE_POOL,
    permUpgrades: VOID_PERM_UPGRADES,

    getSkillTreeWeights: function () {
        return {
            'BIG_DASH': 0.25,
            'COOLDOWN': 0.15,
            'RIFT_SIZE': 0.15,
            'SPEED': 0.15,
            'DAMAGE': 0.15,
            'HEALTH': 0.10,
            'ULT_DAMAGE': 0.05
        };
    },

    getSkillNodeDetails: function (type, value, desc) {
        if (type === 'BIG_DASH') return { val: 0.10, desc: "+10% Dash Speed" };
        if (type === 'RIFT_SIZE') return { val: 0.05, desc: "+5% Rift Size" };
        return { val: value, desc: desc };
    },

    applySkillNode: function (base, node) {
        if (node.type === 'BIG_DASH') {
            base.dashSpeedMult = (base.dashSpeedMult || 1) + node.value;
        }
        if (node.type === 'RIFT_SIZE') {
            base.meleeRadiusMult = (base.meleeRadiusMult || 1) + node.value;
        }
    },

    applyUpgrade: function (player, type, world) {
        const _w = world ?? window._world;
        const { enemies, createExplosion, showNotification } = _w ?? {};
        if (type === 'transform') {
            player.transformActive = true;
            player.currentForm = 'ENTROPY';
            player.entropyTimer = 600;
            player._corruptionRings = [];
            let count = 0;
            if (enemies) {
                enemies.forEach(e => { if (e.hp > 0) { e.glitched = true; count++; } });
            }
            if (typeof createExplosion === 'function') {
                createExplosion(player.x, player.y, '#000', 80);
                createExplosion(player.x, player.y, '#00bcd4', 55);
                createExplosion(player.x, player.y, '#fff', 30);
            }
            if (typeof showNotification === 'function') showNotification(`SYSTEM COLLAPSE: ${count} CORRUPTED`, "#ff0000");
            return true;
        }
        return false;
    },

    init: function (player) {
        // Base Stats
        player.damageMultiplier = 1.2;
        player.speedMultiplier = 1.2;
        player.stats.meleeCd = 0.5; // Fast attacks
        player.stats.meleeRadiusMult = player.stats.meleeRadiusMult || 1.5; // Big swipes (allow tree growth)
        player.meleeRadius = 150; // Explicit Base, overrides default connection to Mult until Level Up scales it

        // Enforce Decoy Pacing
        player.stats.rangeCd = 120;
        player.stats.projectileSpeed = 3;

        // Custom Properties
        player.echoes = []; // Stored clones
        player.inRealmShift = false;
        player.realmShiftTimer = 0;
        player.riftColor = "#00bcd4"; // Cyan/Glitch Blue

        // Override UI
        player.setupSpecial = function () {
            this.specialName = "REALM SHIFT";
            this.specialMaxCooldown = 1200; // 20s
            if (this.isCPU) return;
            const iconEl = document.getElementById('special-icon');
            if (iconEl) {
                iconEl.innerText = "👻";
                const container = document.getElementById('special-container');
                if (container) {
                    // Clear any inherited inline gradient (e.g. Gravity paints one)
                    // and use borderColor like the base heroes — the `border`
                    // shorthand left Void's width/style clobbering the base CSS
                    // when switching to another hero afterwards.
                    container.style.background = '';
                    container.style.boxShadow = "0 0 10px #00bcd4";
                    container.style.borderColor = "#00bcd4";
                }
            }
        };
        // Apply now — constructor already ran the original setupSpecial before init was called
        player.setupSpecial();
        // Override Form Name Logic for Level 10 Transformation
        player.getFormName = function () {
            return 'ENTROPY';
        };

        // Hooks
        player.customMelee = () => this.meleeAttack(player);
        player.customSpecial = () => this.useSpecial(player);
        player.getAIInput = (p, c, t) => this.getAIInput(p, c, t);

        // Passive Projectile Override
        player.shoot = () => this.shootBolt(player);

        player.customDraw = (ctx) => { this.draw(player, ctx); player.drawBody(); };
        player.customUpdate = (dx, dy) => {
            this.update(player, dx, dy);
            return false; // allow normal movement processing
        };
    },

    shootBolt: function (player, world) {
        const _w = world ?? window._world;
        const { audioManager, projectiles } = _w ?? {};
        // Fires a "Glitch Bolt" using Range Stats
        if (player.rangeCooldown > 0) return;

        if (audioManager) audioManager.play('attack_void');

        // Use standard find nearest logic or random
        const angle = player.aimAngle;
        const speed = player.stats.projectileSpeed;
        const dmg = player.stats.rangeDmg * player.damageMultiplier;
        const size = player.stats.projectileSize;

        // Projectile Count
        if (typeof projectiles !== 'undefined') {
            const count = 1 + (player.extraProjectiles || 0);
            for (let i = 0; i < count; i++) {
                // Spread
                const spread = (i - (count - 1) / 2) * 0.2;

                const boltColor = player.riftColor || '#00bcd4';
                const proj = Projectile.acquire(
                    player.x, player.y,
                    { x: Math.cos(angle + spread) * speed, y: Math.sin(angle + spread) * speed },
                    dmg, boltColor, size, 'GLITCH_BOLT', 0, false
                );
                if (!proj || (typeof proj._slotIdx === 'function' && proj._slotIdx() < 0)) continue;
                proj.life = 100;
                proj.pierce = 1;
                proj.owner = player;
                proj._isGlitch = true;
                proj.update = function () {
                    const v = this.velocity;
                    const _r = window.runState?.rng || Math.random;
                    this.x += v.x + (_r() - 0.5) * 5;
                    this.y += v.y + (_r() - 0.5) * 5;
                    const l = this.life;
                    if (l !== null) this.life = l - 1;
                };
                proj.draw = function () {
                    const ctx = window.ctx;
                    if (!ctx) return;
                    ctx.save();
                    ctx.translate(this.x, this.y);
                    const s = this.radius;
                    ctx.fillStyle = this.color;
                    ctx.shadowColor = this.color;
                    ctx.shadowBlur = 10;
                    ctx.fillRect(-s / 2, -s / 2, s, s);
                    if (Math.random() < 0.3) {
                        ctx.fillStyle = '#fff';
                        ctx.fillRect(-s, -s / 2, s * 0.5, s);
                    }
                    ctx.restore();
                };
            }
            player.rangeCooldown = player.stats.rangeCd * player.cooldownMultiplier;
        }
    },

    meleeAttack: function (player, world) {
        const _w = world ?? window._world;
        const { enemies, projectiles, floatingTexts, audioManager, saveData, createExplosion } = _w ?? {};
        // 1. Main Attack: Dimensional Slash
        // Visual: Dash forward slightly + Screen Cut effect
        const mx = player.lastMoveX || 1;
        const my = player.lastMoveY || 0;
        const angle = Math.atan2(my, mx);

        // Dash
        player.x += Math.cos(angle) * 30;
        player.y += Math.sin(angle) * 30;

        if (audioManager) audioManager.play('melee_void');

        // Altar Checks
        const active = (typeof saveData !== 'undefined' && saveData.altar && saveData.altar.active) ? saveData.altar.active : [];
        const has = (id) => active.includes(id);

        // Damage Area
        if (typeof enemies !== 'undefined') {
            enemies.forEach(e => {
                const dist = Math.hypot(e.x - player.x, e.y - player.y);
                const radius = player.meleeRadius || 150;
                if (dist < radius) { // Large area
                    // Directional check (180 degree cone)
                    const angToEnemy = Math.atan2(e.y - player.y, e.x - player.x);
                    let diff = angToEnemy - angle;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    while (diff > Math.PI) diff -= Math.PI * 2;

                    if (Math.abs(diff) < Math.PI / 1.5) { // Cone
                        const dmg = 50 * player.damageMultiplier;

                        // EXECUTE LOGIC (v3 + c32)
                        let executeThreshold = 0;
                        if (has('v3')) executeThreshold = 0.15; // 15% Default Execute
                        // c32: Null Freeze (Ice + Void)
                        if (has('c32') && e.frozenTimer > 0) executeThreshold = 0.25; // 25% if Frozen

                        let executed = false;
                        if (!e.isBoss && e.hp < e.maxHp * executeThreshold) {
                            e.hp = -9999;
                            executed = true;
                            if (typeof saveData !== 'undefined') {
                                saveData.global.void_execute_count = (saveData.global.void_execute_count || 0) + 1;
                            }
                            if (typeof FloatingText !== 'undefined') floatingTexts.push(FloatingText.acquire(e.x, e.y - 60, "DELETE", "#ff0000", 30));
                        } else {
                            e.hp -= dmg;
                        }

                        // c34: Glitch (Lightning + Void) - Chain Lightning on Execute
                        if (executed && has('c34')) {
                            if (typeof projectiles !== 'undefined') {
                                for (let k = 0; k < 3; k++) {
                                    const a = Math.random() * Math.PI * 2;
                                    projectiles.push(Projectile.acquire(
                                        e.x, e.y,
                                        { x: Math.cos(a) * 10, y: Math.sin(a) * 10 },
                                        30, '#ffff00', 4, 'friend', 0
                                    ));
                                }
                            }
                        }

                        // Digital Glitch Stun
                        if (Math.random() < 0.3) e.frozenTimer = 30;

                        if (typeof floatingTexts !== 'undefined' && !executed) {
                            floatingTexts.push(FloatingText.acquire(e.x, e.y - 40, dmg.toFixed(0), "#00bcd4", 25));
                        }

                        if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                    }
                }
            });
        }

        // VFX
        if (typeof createExplosion !== 'undefined') {
            // Slash effect
            for (let i = 0; i < 10; i++) {
                const px = player.x + Math.cos(angle) * (i * 10);
                const py = player.y + Math.sin(angle) * (i * 10);
                createExplosion(px, py, "#00bcd4", 2);
            }
        }

        // 2. PASSIVE HOOK: Echoes
        // "Projectile Count" = Number of Echoes
        const count = 1 + (player.extraProjectiles || 0);

        for (let i = 0; i < count; i++) {
            // Create an Echo that delayed attacks
            setTimeout(() => {
                this.spawnEcho(player, angle, i);
            }, 200 + (i * 100));
        }

        return true; // We handled melee
    },

    spawnEcho: function (player, angle, index, world) {
        const _w = world ?? window._world;
        const { enemies, floatingTexts, createExplosion } = _w ?? {};
        // Visual: Ghostly slash at random offset
        const offsetX = (Math.random() - 0.5) * 100;
        const offsetY = (Math.random() - 0.5) * 100;
        const x = player.x + offsetX;
        const y = player.y + offsetY;

        // VFX
        if (typeof createExplosion !== 'undefined') createExplosion(x, y, "rgba(255, 255, 255, 0.5)", 5);

        // Damage
        if (typeof enemies !== 'undefined') {
            enemies.forEach(e => {
                const dist = Math.hypot(e.x - x, e.y - y);
                if (dist < 80) {
                    const dmg = 30 * player.damageMultiplier;
                    e.hp -= dmg;
                    if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                    if (typeof floatingTexts !== 'undefined') {
                        floatingTexts.push(FloatingText.acquire(e.x, e.y - 40, "ECHO " + dmg.toFixed(0), "#ccc", 20));
                    }
                }
            });
        }
    },

    useSpecial: function (player, world) {
        const _w = world ?? window._world;
        const { audioManager, saveData, showNotification } = _w ?? {};
        if (player.inRealmShift) return false;

        player.inRealmShift = true;
        player.realmShiftTimer = 600; // 10s
        if (typeof saveData !== 'undefined') {
            saveData.global.gravity_realm_shifts = (saveData.global.gravity_realm_shifts || 0) + 1;
        }
        if (audioManager) audioManager.play('special_void');
        if (typeof showNotification === 'function') showNotification("REALM SHIFT ACTIVATED", "#00bcd4");

        // Buffs
        player.originalSpeed = player.speedMultiplier;
        player.speedMultiplier *= 2.0;

        // Visual: Become Ghost
        player.oldColor = "#2c3e50"; // We'll just rely on VFX for now as player color is hardcoded in some renderers

        return true;
    },

    // Draw pass (camera transform active): ENTROPY corruption rings.
    draw: function (player, ctx) {
        if (!player.transformActive || !player._corruptionRings) return;
        ctx.save();
        ctx.lineWidth = 3; ctx.shadowBlur = 10; ctx.shadowColor = '#00bcd4';
        player._corruptionRings.forEach(r => {
            if (r.alpha <= 0) return;
            ctx.strokeStyle = `rgba(0,188,212,${r.alpha})`;
            ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2); ctx.stroke();
        });
        ctx.restore();
    },

    update: function (player, dx, dy, world) {
        const _w = world ?? window._world;
        const { enemies, frame, createExplosion, showNotification } = _w ?? {};
        // 1. ENTROPY Form Logic (Level 10 Transformation)
        if (player.transformActive) {
            if (player.currentForm !== 'ENTROPY') player.currentForm = 'ENTROPY';
            player.entropyTimer = (player.entropyTimer || 0) - 1;

            // Glitch particles
            if (Math.random() < 0.2 && typeof createExplosion !== 'undefined') {
                createExplosion(player.x + (Math.random() - 0.5) * 40, player.y + (Math.random() - 0.5) * 40, "#000", 5);
            }

            // Corruption wave ring every 2s
            if ((frame ?? window.frame) % 120 === 0) {
                player._corruptionRings = player._corruptionRings || [];
                player._corruptionRings.push({ x: player.x, y: player.y, radius: 20, alpha: 1.0 });
                if (enemies) {
                    const waveDmg = 40 * (player.damageMultiplier || 1);
                    enemies.forEach(e => {
                        if (e.hp > 0 && Math.hypot(e.x - player.x, e.y - player.y) < 300) {
                            e.hp -= waveDmg;
                            if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                            if (typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, '#00bcd4', 8);
                        }
                    });
                }
            }

            // Corruption rings: drawn in draw(), aged here.
            if (player._corruptionRings) {
                player._corruptionRings = player._corruptionRings.filter(r => r.alpha > 0);
                player._corruptionRings.forEach(r => { r.radius += 8; r.alpha -= 0.02; });
            }

            // System Corruption AoE (boosted: every 8 frames, 20% instant-delete < 50% HP)
            if (enemies && (frame ?? window.frame) % 8 === 0) {
                enemies.forEach(e => {
                    const dist = Math.hypot(e.x - player.x, e.y - player.y);
                    if (dist < 200) {
                        const dmg = 20 * (player.damageMultiplier || 1);
                        e.hp -= dmg;
                        if (typeof FloatingText !== 'undefined' && Math.random() < 0.3) {
                            floatingTexts.push(FloatingText.acquire(e.x, e.y - 30, "CORRUPT", "#ff0000", 16));
                        }
                        if (!e.isBoss && e.hp < e.maxHp * 0.5 && Math.random() < 0.2) {
                            e.hp = -999;
                            if (typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, "#ff0044", 15);
                        }
                        if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                    }
                });
            }

            // End of form: detonate all glitched enemies
            if (player.entropyTimer <= 0) {
                player.transformActive = false;
                let killCount = 0;
                if (enemies) {
                    enemies.forEach(e => {
                        if (e.glitched && e.hp > 0) {
                            e.hp -= 200 * (player.damageMultiplier || 1);
                            if (typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, '#fff', 25);
                            e.glitched = false;
                            if (e.hp <= 0) { if (typeof player.onKill === 'function') player.onKill(e); killCount++; }
                        }
                    });
                }
                if (typeof createExplosion !== 'undefined') createExplosion(player.x, player.y, '#00bcd4', 80);
                if (typeof showNotification === 'function') showNotification(`SYSTEM CRASH: ${killCount} DELETED`, "#fff");
                player._corruptionRings = [];
            }
        }

        if (player.inRealmShift) {
            player.realmShiftTimer--;

            // Effect: Phase Walk - Mark/Glitch Enemies
            if (enemies) {
                enemies.forEach(e => {
                    const dist = Math.hypot(e.x - player.x, e.y - player.y);
                    if (dist < 60) {
                        if (!e.glitched) {
                            e.glitched = true;
                            if (typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, "#00bcd4", 10);
                        }
                        e.frozenTimer = 10; // Miniature stun
                    }

                    if (e.glitched) {
                        e.hp -= 2 * player.damageMultiplier; // DoT
                        if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                    }
                });
            }

            // Visuals: Trail
            if (Math.random() < 0.5 && typeof createExplosion !== 'undefined') {
                createExplosion(player.x, player.y, "rgba(0, 188, 212, 0.4)", 2);
            }

            if (player.realmShiftTimer <= 0) {
                // End Shift - BIG BOOM
                player.inRealmShift = false;
                player.speedMultiplier = player.originalSpeed;

                // Detonate all Glitched enemies
                let count = 0;
                enemies.forEach(e => {
                    if (e.glitched) {
                        e.hp -= 200 * player.damageMultiplier;
                        if (typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, "#fff", 20);
                        e.glitched = false;
                        if (e.hp <= 0) {
                            if (typeof player.onKill === 'function') player.onKill(e);
                            count++;
                        }
                    }
                });

                if (typeof showNotification === 'function') showNotification(`REALM SHATTERED: ${count} KILLS`, "#fff");
            }
        }
    },

    getAIInput: function (player, controller, target) {
        // Void AI: Aggressive Melee & Glitch Step
        if (!target) return { x: 0, y: 0, shoot: false, melee: false };

        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const dist = Math.hypot(dx, dy);
        const aimAngle = Math.atan2(dy, dx);

        // Movement: Always chase aggressively
        const moveX = Math.cos(aimAngle);
        const moveY = Math.sin(aimAngle);

        let shoot = false;
        let melee = false;
        let dash = false;
        let special = false;

        // "Engage in Melee as much as he can"
        if (dist < 200) {
            melee = true;
            // Also use special if available to cause chaos in close range
            // Realm Shift causes explosions when ending, so it's good in melee
            if (Math.random() < 0.05) special = true;
        } else {
            // Gap Closing
            // Use Glitch Bolt (Shoot) to create decoys while closing in
            if (dist < 600) shoot = true;

            // Glitch Step (Dash) to close distance
            if (Math.random() < 0.05) dash = true;
        }

        // Random Erratic Movement ("Glitch")
        // Occasionally stop or teleport sideways?
        // No, keep it aggressive as requested.

        return { x: moveX, y: moveY, aimAngle, shoot, melee, dash, special, pause: false };
    }
};

// --- Global Decoy Hook for Void Projectiles ---
if (typeof window.getDecoyTarget === 'undefined') {
    window.getDecoyTarget = function (enemyX, enemyY) {
        if (typeof projectiles === 'undefined') return null;
        let closestDecoy = null;
        let minDst = 300; // Decoy attraction radius (increased for better aggro)

        for (const p of projectiles) {
            if (p.type === 'GLITCH_BOLT' && !p.dead) {
                const dst = Math.hypot(p.x - enemyX, p.y - enemyY);
                if (dst < minDst) {
                    minDst = dst;
                    closestDecoy = p;
                }
            }
        }
        return closestDecoy;
    };
}
