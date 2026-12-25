// Explicit renderer imports (was: window-shim lookup).
import { FloatingText } from '../../Entities/FloatingText.js';
import { Projectile } from '../../Entities/Projectile.js';
import { runState } from '../../RunState.js';
import { registerLooks } from '../../core/systems/projectileLooks.js';
import { freeze, harm, hasRune } from '../../core/systems/statusEffects.js';

// Echoes repeat a slash in front of Void: the first after 200 ms, each further
// one 100 ms later, with part of its damage.
const ECHO_DELAY = 12, ECHO_GAP = 6, ECHO_REACH = 70, ECHO_RADIUS = 80, ECHO_DAMAGE = 0.25, ECHO_FADE = 12;
const RING_FRAMES = 50; // a corruption ring grows and fades
const SLASH_STEP = 30;

// What the shots and fields look like (core/systems/projectileLooks.js)
registerLooks({
    GLITCH_BOLT: {
        draw(p, ctx) {
            ctx.save();
            ctx.translate(p.x, p.y);
            const s = p.radius;
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;
            ctx.fillRect(-s / 2, -s / 2, s, s);
            if (Math.random() < 0.3) {
                ctx.fillStyle = '#fff';
                ctx.fillRect(-s, -s / 2, s * 0.5, s);
            }
            ctx.restore();
        },
    },
});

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
            rangeCd: 120, // Much slower (2s)
            meleeCd: 30, // Very fast melee
            projectileSpeed: 3, // Very Slow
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
        if (type === 'BIG_DASH') return { val: 0.03, desc: "+3% Dash Speed" };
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
        player.meleeRadius = 150 * (player.stats.meleeRadiusMult || 1) * (hasRune(player, 'v2') ? 1.25 : 1);
        if (hasRune(player, 'v1')) player.meleeMaxCooldown *= 0.9;
        player.dashSpeedMult = player.stats.dashSpeedMult || 1;

        // Custom Properties
        player.echoes = []; // Slashes about to repeat: { angle, delay, x, y, life }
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
        player.customMelee = (angle) => this.riftSlash(player, angle);
        player.onMeleeHit = (e) => {
            if (!this.execute(player, e) && runState.rng() < 0.3) freeze(e, 30); // glitch stun
        };
        player.customSpecial = () => this.useSpecial(player);
        player.getAIInput = (p, c, t) => this.getAIInput(p, c, t);

        // Passive Projectile Override
        player.shoot = () => this.shootBolt(player);

        // What the partner is shown online (core/systems/netView.js)
        player.netView = {
            echoes: [['x', 'y', 'angle', '-delay', '-life']],
            _corruptionRings: [['x', 'y', '+age']],
        };
        player.customDraw = (ctx, gpu) => { this.draw(player, ctx); player.drawBody(gpu); };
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
        const dmg = player.stats.rangeDmg * player.damageMultiplier * (player.transformActive ? player.stats.ultModifiers.damage : 1);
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
            }
            player.rangeCooldown = player.stats.rangeCd * player.cooldownMultiplier;
        }
    },

    // Kernel Panic (v3) below 15 % HP, Null Freeze (c32) below 25 % if frozen.
    // Glitch (c34): an execution throws lightning. Returns true if it killed.
    execute: function (player, e) {
        let threshold = 0;
        if (hasRune(player, 'v3')) threshold = 0.15;
        if (hasRune(player, 'c32') && e.frozenTimer > 0) threshold = 0.25;
        if (e.isBoss || e.hp <= 0 || e.hp >= e.maxHp * threshold) return false;

        harm(e, e.hp, player);
        e.lastHitBy = 'MELEE';
        if (typeof saveData !== 'undefined') {
            saveData.global.void_execute_count = (saveData.global.void_execute_count || 0) + 1;
        }
        floatingTexts.push(FloatingText.acquire(e.x, e.y - 60, "DELETE", "#ff0000", 30));
        if (hasRune(player, 'c34')) {
            for (let k = 0; k < 3; k++) {
                const a = runState.rng() * Math.PI * 2;
                const spark = Projectile.acquire(e.x, e.y, { x: Math.cos(a) * 10, y: Math.sin(a) * 10 }, 30, '#ffff00', 4, 'friend', 0);
                spark.owner = player;
                projectiles.push(spark);
            }
        }
        return true;
    },

    // Rift Slash: every swing steps forward and leaves Echoes behind, one more
    // per extra projectile.
    riftSlash: function (player, angle) {
        const x = player.x + Math.cos(angle) * SLASH_STEP;
        const y = player.y + Math.sin(angle) * SLASH_STEP;
        if (!arena.checkCollision(x, y, player.radius)) { player.x = x; player.y = y; }

        for (let i = 0; i <= (player.extraProjectiles || 0); i++) {
            player.echoes.push({ angle, delay: ECHO_DELAY + i * ECHO_GAP, life: ECHO_FADE });
        }
    },

    tickEchoes: function (player) {
        for (let i = player.echoes.length - 1; i >= 0; i--) {
            const echo = player.echoes[i];
            if (echo.delay > 0) {
                if (--echo.delay === 0) this.strikeEcho(player, echo);
            } else if (--echo.life <= 0) {
                player.echoes.splice(i, 1);
            }
        }
    },

    strikeEcho: function (player, echo) {
        const offset = () => (runState.rng() - 0.5) * 60;
        echo.x = player.x + Math.cos(echo.angle) * ECHO_REACH + offset();
        echo.y = player.y + Math.sin(echo.angle) * ECHO_REACH + offset();
        createExplosion(echo.x, echo.y, 'rgba(255, 255, 255, 0.5)', 5);

        const dmg = player.stats.meleeDmg * player.damageMultiplier * ECHO_DAMAGE;
        enemies.forEach(e => {
            if (e.hp <= 0 || Math.hypot(e.x - echo.x, e.y - echo.y) >= ECHO_RADIUS + (e.radius || 0)) return;
            harm(e, dmg, player);
            floatingTexts.push(FloatingText.acquire(e.x, e.y - 40, `ECHO ${dmg.toFixed(0)}`, '#ccc', 20));
        });
    },

    drawEchoes: function (player, ctx) {
        for (const echo of player.echoes) {
            if (echo.delay > 0) continue;
            const fade = echo.life / ECHO_FADE;
            ctx.save();
            ctx.translate(echo.x, echo.y);
            ctx.rotate(echo.angle);
            ctx.globalAlpha = fade * 0.8;
            ctx.strokeStyle = '#00bcd4';
            ctx.lineWidth = 6 * fade;
            ctx.beginPath();
            ctx.arc(0, 0, ECHO_RADIUS * (1.1 - fade * 0.3), -Math.PI / 3, Math.PI / 3);
            ctx.stroke();
            ctx.restore();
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

    // Draw pass (camera transform active): Echoes, ENTROPY corruption rings.
    draw: function (player, ctx) {
        this.drawEchoes(player, ctx);
        if (!player.transformActive || !player._corruptionRings) return;
        ctx.save();
        ctx.lineWidth = 3; ctx.shadowBlur = 10; ctx.shadowColor = '#00bcd4';
        for (const { x, y, age } of player._corruptionRings) {
            if (age >= RING_FRAMES) continue;
            ctx.strokeStyle = `rgba(0,188,212,${1 - age / RING_FRAMES})`;
            ctx.beginPath(); ctx.arc(x, y, 20 + age * 8, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
    },

    update: function (player, dx, dy, world) {
        const _w = world ?? window._world;
        const { enemies, frame, createExplosion, showNotification } = _w ?? {};
        this.tickEchoes(player);

        // 1. ENTROPY Form Logic (Level 10 Transformation)
        if (player.transformActive) {
            if (player.currentForm !== 'ENTROPY') player.currentForm = 'ENTROPY';
            player.entropyTimer = (player.entropyTimer || 0) - 1;
            const power = player.damageMultiplier * player.stats.ultModifiers.damage;

            // Glitch particles
            if (Math.random() < 0.2 && typeof createExplosion !== 'undefined') {
                createExplosion(player.x + (Math.random() - 0.5) * 40, player.y + (Math.random() - 0.5) * 40, "#000", 5);
            }

            // Corruption wave ring every 2s
            if ((frame ?? window.frame) % 120 === 0) {
                player._corruptionRings = player._corruptionRings || [];
                player._corruptionRings.push({ x: player.x, y: player.y, age: 0 });
                if (enemies) {
                    const waveDmg = 40 * power;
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
                player._corruptionRings = player._corruptionRings.filter(r => ++r.age < RING_FRAMES);
            }

            // System Corruption AoE (boosted: every 8 frames, 20% instant-delete < 50% HP)
            if (enemies && (frame ?? window.frame) % 8 === 0) {
                enemies.forEach(e => {
                    const dist = Math.hypot(e.x - player.x, e.y - player.y);
                    if (dist < 200) {
                        e.hp -= 20 * power;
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
                            e.hp -= 200 * power;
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
