// Explicit renderer imports (was: window-shim lookup).
import { Boss } from '../../Boss.js';
import { FloatingText } from '../../Entities/FloatingText.js';

import { cachedRadial } from '../../Utils.js';
import { viewNow } from '../../core/viewClock.js';
import { registerLooks } from '../../core/systems/projectileLooks.js';
import { applyDrowsy, hasRune, heroInPlay, isBleeding, isRevealed, refundLucidity, runeHolder, weaken } from '../../core/systems/statusEffects.js';

// What the shots and fields look like (core/systems/projectileLooks.js)
registerLooks({
    BLACK_HOLE: {
        draw(p, ctx) {
            ctx.save();
            ctx.translate(p.x, p.y);

            // Black Hole Effect
            ctx.beginPath();
            ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = "#000";
            ctx.fill();

            ctx.strokeStyle = "#8e44ad"; // Purple rim
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.restore();
        },
    },
});

// Gravity (The Void) Hero Logic

// Hook into Player Class Prototype or extended logic
// We use the standard HERO_LOGIC extension point

// 1. Inject Stats into BASE_HERO_STATS for Menu/Altar visibility
if (typeof BASE_HERO_STATS !== 'undefined') {
    if (!BASE_HERO_STATS['gravity']) {
        BASE_HERO_STATS['gravity'] = {
            color: '#8e44ad',
            hp: 80,
            speed: 4,
            rangeDmg: 30,
            meleeDmg: 50,
            rangeCd: 40,
            meleeCd: 100,
            projectileSpeed: 8,
            projectileSize: 6,
            knockback: 0, // Gravity pulls
            gravityWellSize: 100,
            maxGravityMass: 100
        };
    }
}

// --- CUSTOM UPGRADE POOLS ---

const GRAVITY_UPGRADE_POOL = [
    { id: 'health', title: 'Mass Increase', desc: 'Increase Max HP by 25 and Heal 20%.', icon: '🌑' },
    { id: 'radius', title: 'Event Horizon', desc: 'Increase Gravity Pull Radius by 25%.', icon: '⭕' },
    { id: 'projectile', title: 'Graviton Surge', desc: 'Fire +1 subsequent projectile.', icon: '☄️' },
    { id: 'speed', title: 'Orbital Velocity', desc: 'Increase Movement Speed by 10%.', icon: '🪐' },
    { id: 'cooldown', title: 'Time Dilation', desc: 'Reduce Cooldowns by 10%.', icon: '⏳' },
    { id: 'defense', title: 'Dense Atmosphere', desc: 'Reduce incoming damage by 5%.', icon: '🛡️' },
    { id: 'damage', title: 'Spaghettification', desc: 'Increase damage by 10%. Pulling forces tear enemies.', icon: '🌪️' },
    { id: 'luck', title: 'Cosmic Luck', desc: 'Increase Holy Mask drop chance.', icon: '🍀' },
    { id: 'crit', title: 'Singularity Strike', desc: '+5% Crit Chance & +20% Crit Damage.', icon: '🎯' }
];

const GRAVITY_PERM_UPGRADES = {
    health: { name: "Void Heart", desc: "+5 Starting HP", baseCost: 1000, costMult: 1.2 },
    greed: { name: "Cosmic Dust", desc: "+5% Gold Gain", baseCost: 2000, costMult: 1.3 },
    power: { name: "Singularity Core", desc: "+1% Damage", baseCost: 5000, costMult: 1.4 },
    swift: { name: "Light Speed", desc: "+1% Speed", baseCost: 3000, costMult: 1.3 },
    defense: { name: "Dark Matter", desc: "+1% Damage Reduction", baseCost: 4000, costMult: 1.5 },
    wisdom: { name: "Universal Mind", desc: "+2% XP Gain", baseCost: 2500, costMult: 1.3 }
};

// 2. Register Logic
if (typeof window.HERO_LOGIC === 'undefined') window.HERO_LOGIC = {};

window.HERO_LOGIC['gravity'] = {
    upgradePool: GRAVITY_UPGRADE_POOL,

    getSkillTreeWeights: function () {
        return {
            'RADIUS': 0.20,
            'COOLDOWN': 0.20,
            'MASS_CAP': 0.15,
            'DAMAGE': 0.15,
            'HEALTH': 0.10,
            'SPEED': 0.10,
            'ULT_DAMAGE': 0.10
        };
    },

    getSkillNodeDetails: function (type, value, desc) {
        if (type === 'RADIUS') return { val: 0.05, desc: "+5% Gravity Radius" };
        if (type === 'MASS_CAP') return { val: 5, desc: "+5 Max Mass" };
        return { val: value, desc: desc };
    },

    applySkillNode: function (base, node) {
        if (node.type === 'RADIUS') {
            base.gravityWellSize = (base.gravityWellSize || 100) * (1 + node.value);
        }
        if (node.type === 'MASS_CAP') {
            base.maxGravityMass = (base.maxGravityMass || 100) + node.value;
        }
    },

    applyUpgrade: function(player, type, world) {
        const _w = world ?? window._world;
        const { enemies, createExplosion, showNotification } = _w ?? {};
        if (type === 'radius') {
            player.gravityWellSize = (player.gravityWellSize || 100) * 1.25;
            return true;
        }
        if (type === 'transform') {
            player.transformActive = true;
            player.currentForm = 'DARK STAR';
            // Activation burst: pull all enemies inward with a massive jolt
            const targets = enemies || [];
            targets.forEach(e => {
                if (e.hp <= 0) return;
                const dist = Math.hypot(e.x - player.x, e.y - player.y);
                const angle = Math.atan2(player.y - e.y, player.x - e.x);
                const force = Math.min(40, 3500 / (dist + 30));
                e.x += Math.cos(angle) * force;
                e.y += Math.sin(angle) * force;
            });
            if (typeof createExplosion === 'function') {
                createExplosion(player.x, player.y, '#000', 70);
                createExplosion(player.x, player.y, '#8e44ad', 50);
            }
            if (typeof showNotification === 'function') showNotification("DARK STAR RISING", "#8e44ad");
            return true;
        }
        return false;
    },

    init: function (player) {
        player.orbitals = [];
        player.gravityWellSize = player.stats.gravityWellSize || 100;
        player.gravityMass = 0; // The new resource
        player.maxGravityMass = player.stats.maxGravityMass || 100;
        player.activeBlackHole = null; // Single active instance

        // Visual override for projectiles to look like small black holes
        // We do this by hooking into player.shoot or passing a custom property
        player.riftColor = "#000"; // Black Projectiles

        // Base Stats overrides
        player.damageMultiplier = 1.0;
        player.speedMultiplier = 1.1;
        if (hasRune(player, 'g1')) player.specialMaxCooldown *= 0.9;

        // Custom Hook: Gain Mass on Kill
        const originalOnKill = player.onKill ? player.onKill.bind(player) : () => { };
        player.onKill = (enemy) => {
            originalOnKill(enemy);
            if (player.gravityMass < player.maxGravityMass) {
                player.gravityMass += 1;
                player.setupSpecial(); // Update UI
            }
        };

        // Setup Special UI via Hook
        const originalSetup = player.setupSpecial.bind(player);
        player.setupSpecial = function () {
            // CPU Guard:
            if (this.isCPU) {
                this.specialName = "SINGULARITY";
                if (this.activeBlackHole) this.specialName = "COLLAPSE";
                return;
            }

            // Override UI
            const iconEl = document.getElementById('special-icon');
            if (iconEl) {
                this.specialName = "SINGULARITY";

                // If we have an active black hole, show "DETONATE"
                if (this.activeBlackHole) {
                    iconEl.innerText = "💥";
                    this.specialName = "COLLAPSE";
                    iconEl.style.filter = "none";
                    iconEl.style.opacity = "1";

                    const container = document.getElementById('special-container');
                    if (container) {
                        container.style.background = "rgba(142, 68, 173, 0.8)";
                        container.style.boxShadow = "0 0 20px #8e44ad";
                        container.style.borderColor = "#fff";
                    }
                } else {
                    iconEl.innerText = "⚫";

                    // Check logic based on cooldown AND mass
                    const onCooldown = (this.specialCooldown > 0);
                    const canCast = (this.gravityMass >= 50);

                    // If on cooldown, show cooldown state regardless of mass
                    if (onCooldown) {
                        iconEl.style.filter = "grayscale(1)";
                        iconEl.style.opacity = "0.5";
                    } else {
                        // Not on cooldown, check mass
                        if (canCast) {
                            iconEl.style.filter = "brightness(1.5) drop-shadow(0 0 10px #8e44ad)";
                            iconEl.style.opacity = "1";
                            // Add a pulsing animation class if possible, or manual style
                        } else {
                            iconEl.style.filter = "grayscale(1)";
                            iconEl.style.opacity = "0.5";
                        }
                    }

                    // Colors
                    const container = document.getElementById('special-container');
                    if (container) {
                        const pct = (this.gravityMass / this.maxGravityMass) * 100;
                        container.style.background = `linear-gradient(to top, #8e44ad ${pct}%, rgba(0,0,0,0.5) ${pct}%)`;
                        container.style.boxShadow = (canCast && !onCooldown) ? "0 0 15px #8e44ad" : "none";
                        container.style.borderColor = "#8e44ad";
                    }
                }
            }
        };

        // Attach Custom Hooks
        player.customSpecial = () => this.useSpecial(player);

        // Hook Projectile creation to customize drawing
        // Since projectiles are generic, we can't easily change their draw function without a custom class
        // or a property check. The simplest way is to overwrite the 'shoot' method or use the 'customUpdate'.
        // Let's hook 'shoot' to inject custom projectile visuals after creation.
        const originalShoot = player.shoot.bind(player);
        player.shoot = function () {
            // No shooting during DARK STAR ultimate (gravity pull form)
            if (player.transformActive && player.currentForm === 'DARK STAR') return;

            // Play Attack Sound (throttled to prevent spam)
            if (typeof audioManager !== 'undefined') {
                const sfxNow = Date.now();
                if (!player._lastGravityAttackSfx || sfxNow - player._lastGravityAttackSfx >= 250) {
                    audioManager.play('attack_gravity');
                    player._lastGravityAttackSfx = sfxNow;
                }
            }

            // We need to capture the newly added projectile.
            // Assuming shoot() adds to the end of projectiles array.
            const initialLen = typeof projectiles !== 'undefined' ? projectiles.length : 0;
            originalShoot();
            const finalLen = typeof projectiles !== 'undefined' ? projectiles.length : 0;

            if (finalLen > initialLen) {
                // Get the new projectile(s)
                for (let i = initialLen; i < finalLen; i++) {
                    const p = projectiles[i];
                    p.type = 'BLACK_HOLE'; // its look
                    p.color = "#000"; // Black hole color
                    p.radius = 8;     // Bigger size
                }
            }
        };

        player.customUpdate = (dx, dy) => {
            this.update(player, dx, dy);
            return false; // Return false to let default movement run
        };

        // What the partner is shown online (core/systems/netView.js)
        player.netView = { activeBlackHole: ['x', 'y', '~radius', 'belt', 'active'] };
        player.ownView = { gravityMass: true };
        // Draw-pass hook: the active black hole lives only on player.activeBlackHole
        // (no entity array), so the draw pass must render it here or it's invisible.
        // customDraw replaces the whole draw, so we draw the hole (world space,
        // behind the player) and then the normal figure.
        player.customDraw = (ctx, gpu) => {
            if (player.activeBlackHole?.active) BlackHole.draw(ctx, player.activeBlackHole);
            if (player.transformActive && player.currentForm === 'DARK STAR') this.drawDarkStar(player, ctx);
            player.drawBody(gpu);
        };

        player.getFormName = function () { return 'DARK STAR'; };

        // Force UI update immediately if we are the selected hero
        player.setupSpecial();
    },

    // DARK STAR accretion disk: 3 spinning purple ellipses + dark vortex center.
    drawDarkStar: function (player, ctx) {
        ctx.save();
        ctx.translate(player.x, player.y);
        const rot = (window.frame || 0) * 0.04;
        for (let ring = 0; ring < 3; ring++) {
            const r = 45 + ring * 22;
            ctx.strokeStyle = `rgba(${142 - ring * 25}, 68, ${173 + ring * 15}, ${0.75 - ring * 0.2})`;
            ctx.lineWidth = 4 - ring * 0.8;
            ctx.shadowBlur = 12;
            ctx.shadowColor = '#8e44ad';
            ctx.setLineDash([10, 7]);
            ctx.save();
            ctx.rotate(rot + ring * 0.6);
            ctx.beginPath();
            ctx.ellipse(0, 0, r, r * 0.3, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.fillStyle = cachedRadial(ctx, 'gravityHero:wellCore', 0, 38, [
            [0,    'rgba(0,0,0,0.92)'],
            [0.75, 'rgba(0,0,0,0.5)'],
            [1,    'rgba(142,68,173,0)'],
        ]);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
    },

    useSpecial: function (player, world) {
        const _w = world ?? window._world;
        const { audioManager, saveData, showNotification } = _w ?? {};
        // Mode 1: Detonate existing Black Hole
        if (player.activeBlackHole) {
            player.activeBlackHole.collapse(player);
            // APPLY LONG COOLDOWN AFTER DETONATION
            player.specialCooldown = 900; // 15 seconds cooldown
            player.setupSpecial();
            return true;
        }

        // Mode 2: Create Black Hole (Requires 50 Mass)
        if (player.specialCooldown > 0) {
            if (typeof showNotification === 'function') showNotification("RECHARGING SINGULARITY...", "#555");
            return false;
        }

        if (player.gravityMass >= 50) {
            player.gravityMass -= 50;
            if (audioManager) audioManager.startLoop('special_gravity');

            // Spawn Black Hole
            player.activeBlackHole = new BlackHole(player.x, player.y, player);
            if (typeof saveData !== 'undefined') {
                saveData.global.gravity_black_holes = (saveData.global.gravity_black_holes || 0) + 1;
            }

            if (typeof showNotification === 'function') showNotification("SINGULARITY OPENED", "#8e44ad");
            player.setupSpecial();

            // Note: We return TRUE here, which tells Player.js to start the "Special cooldown".
            // However, Player.js applies cooldown immediately. But we want to allow "Collapse" immediately.
            // So we should return FALSE (to block Player.js cooldown) but handle internal state logic.
            // Problem: If we return false, Player.js thinks it failed.
            // Actually, if we want to allow immediate reaction, we should manage cooldown manually.
            // So we return FALSE here (prevent Global Cooldown) and only apply it on collapse.
            return false;
        } else {
            if (typeof showNotification === 'function') showNotification("NEED MORE MASS (50)", "#555");
            return false;
        }
    },

    update: function (player, dx, dy, world) {
        const _w = world ?? window._world;
        const { enemies, frame, saveData, createExplosion } = _w ?? {};
        // Passive: Gravity Pull (Smaller, consistent)
        if (enemies) {
            const range = player.gravityWellSize + (player.level * 2);
            let pullsThisFrame = 0;
            enemies.forEach(e => {
                const dist = Math.hypot(e.x - player.x, e.y - player.y);
                if (dist < range) {
                    const angle = Math.atan2(player.y - e.y, player.x - e.x);
                    e.x += Math.cos(angle) * 0.5; // Gentle constant pull
                    e.y += Math.sin(angle) * 0.5;
                    pullsThisFrame++;
                }
            });
            // Aggregate write — once per second, not per enemy per frame
            const f = (typeof frame !== 'undefined') ? frame : (window.frame || 0);
            if (pullsThisFrame > 0 && f % 60 === 0 && typeof saveData !== 'undefined') {
                saveData.global.gravity_pull_count = (saveData.global.gravity_pull_count || 0) + pullsThisFrame;
            }
        }

        // Update Active Black Hole
        if (player.activeBlackHole) {
            player.activeBlackHole.update();
            // Drawing is handled inside update() using window.ctx
        }

        // DARK STAR form: become a walking singularity
        if (player.transformActive && player.currentForm === 'DARK STAR') {
            // Rolling invincibility — prevents contact damage from ending the form
            // while enemies are being pulled directly into the player
            player.invincibleTimer = 10;

            const allEnemies = enemies || [];
            const ultRange = (player.gravityWellSize + (player.level * 2)) * 3;

            allEnemies.forEach(e => {
                if (e.hp <= 0) return;
                const dist = Math.hypot(e.x - player.x, e.y - player.y);
                if (dist < ultRange) {
                    // Massively amplified pull — 5× base force, capped per frame
                    const angle = Math.atan2(player.y - e.y, player.x - e.x);
                    const force = Math.min(20, (1000 / (dist + 10)) * 5);
                    const resist = e.knockbackResist || 0;
                    if (Math.random() > resist) {
                        e.x += Math.cos(angle) * force;
                        e.y += Math.sin(angle) * force;
                    }
                    // Annihilation zone: close-range DoT
                    if (dist < 80) {
                        const dotDmg = 15 * player.damageMultiplier * player.stats.ultModifiers.damage;
                        e.hp -= dotDmg;
                        if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                        if ((frame ?? window.frame ?? 0) % 15 === 0 && typeof createExplosion === 'function') {
                            createExplosion(e.x, e.y, '#8e44ad', 6);
                        }
                    }
                }
            });
        }
    }
};

// --- Helper Class for the Black Hole ---
class BlackHole {
    constructor(x, y, owner) {
        this.x = x;
        this.y = y;
        this.owner = owner;
        this.life = 600; // 10 seconds max duration
        this.size = hasRune(owner, 'g2') ? 1.2 : 1; // Event Horizon Radius
        this.radius = 10 * this.size;
        this.maxRadius = 150 * this.size;
        this.shreds = hasRune(owner, 'g3'); // Spaghettification
        this.belt = hasRune(owner, 'c31'); // Asteroid Belt
        this.eaten = 0;
        this.active = true;
        this.rotation = 0;
        this.lulled = new Set(); // enemies that already refunded Lucidity (Gravity Lull)
    }

    update() {
        if (!this.active) return;

        // Grow
        if (this.radius < this.maxRadius) this.radius += 0.5 * this.size;
        this.rotation += 0.1;
        this.life--;

        // Altar Checks
        const active = (typeof saveData !== 'undefined' && saveData.altar && saveData.altar.active) ? saveData.altar.active : [];
        const has = (id) => active.includes(id);

        const glow = runeHolder('cv_ror_lit_gravity');  // Singular Glow
        const grave = runeHolder('cv_ror_thr_gravity'); // Gravewell
        const lull = runeHolder('cv_ror_drm_gravity');  // Gravity Lull

        // Suck Enemies
        if (typeof enemies !== 'undefined') {
            enemies.forEach(e => {
                const dx = this.x - e.x;
                const dy = this.y - e.y;
                const dist = Math.hypot(dx, dy);

                // Pull Range: 3x current radius
                if (dist < this.radius * 3) {
                    if (this.shreds) weaken(e, 0.5, 6);
                    const angle = Math.atan2(dy, dx);
                    let force = (1000 / (dist + 10)) * 2; // Stronger as you get closer

                    // Boss Resistance
                    if (e.knockbackResist) {
                        force *= (1 - e.knockbackResist);
                    }
                    if (e instanceof Boss || e.subType === 'BRUTE' || e.subType === 'VOID_WALKER') {
                        force *= 0.1; // Extra resistance for bosses/elites
                    }
                    // Twice the pull, but not out the other side of the hole
                    if ((glow && isRevealed(e)) || (grave && isBleeding(e))) {
                        force = Math.min(force * 2, Math.max(force, dist));
                    }

                    e.x += Math.cos(angle) * force;
                    e.y += Math.sin(angle) * force;

                    // Rotate enemy around center (Spaghettification visual)
                    e.x += Math.sin(this.rotation) * 2;
                    e.y += Math.cos(this.rotation) * 2;

                    // c30: Entropy (Gravity Wells apply Decay/DoT)
                    if (has('c30')) {
                        e.hp -= 2 * (this.owner.damageMultiplier || 1);
                        // Visual for Entropy?
                    }

                    // c31: Asteroid Belt (Rocks orbit and damage)
                    if (has('c31')) {
                        // Check collision with "orbiting rocks" (abstracted to distance check)
                        // Assume rocks are at radius * 2 distance
                        // If enemy is crossing the "Belt", take damage
                        const beltDist = Math.abs(dist - (this.radius * 2));
                        if (beltDist < 30) {
                            e.hp -= 5 * (this.owner.damageMultiplier || 1);
                        }
                    }

                    // Eat
                    if (dist < 20) {
                        if (lull) {
                            applyDrowsy(e, heroInPlay('dream') || this.owner);
                            if (!this.lulled.has(e._id ?? e)) {
                                this.lulled.add(e._id ?? e);
                                refundLucidity(5);
                            }
                        }
                        // Boss & Elite Protection: Don't check HP threshold, just deal DoT damage
                        if ((typeof Boss !== 'undefined' && e instanceof Boss) || (e.subType === 'BRUTE') || (e.maxHp > 2000)) {
                            // Deal DOT instead of instant kill
                            // Original was 1000 per frame. Reduce to 20 per frame (~1200 DPS) which is strong but survived by bosses
                            e.hp -= 20 * (this.owner.damageMultiplier || 1);

                            // Visual feedback
                            if (window.frame % 10 === 0 && typeof createExplosion === 'function') {
                                createExplosion(this.x, this.y, "#8e44ad", 3);
                            }
                        } else {
                            // Standard Minion Logic
                            e.hp -= 1000; // Instakill most non-bosses
                            if (e.hp <= 0 && !e.dead) {
                                // e.dead is not standard, checks hp usually
                                // Just ensure we count it once
                                this.eaten++;
                                this.radius = Math.min(300 * this.size, this.radius + 2); // Grow on eat
                                if (typeof createExplosion === 'function') createExplosion(this.x, this.y, "#8e44ad", 5);
                                // Visual: shrink enemy? can't easily.
                            }
                        }
                    }
                }
            });
        }

        if (this.life <= 0) {
            this.collapse(this.owner);
        }
        // Drawing happens in the draw pass via the hero's player.customDraw
        // (drawing here — the update phase — is wiped by the draw-phase clear).
    }

    collapse(player) {
        if (!this.active) return;
        this.active = false;
        if (typeof audioManager !== 'undefined') audioManager.stopLoop('special_gravity');
        player.activeBlackHole = null;
        player.setupSpecial(); // Reset UI icon

        // Altar Checks
        const active = (typeof saveData !== 'undefined' && saveData.altar && saveData.altar.active) ? saveData.altar.active : [];
        const has = (id) => active.includes(id);

        // Explosion
        let dmg = 500 + (this.eaten * 50);
        let boomRadius = this.radius * 2;

        // c33: Quasar (Fire + Gravity)
        const isQuasar = has('c33');
        if (isQuasar) {
            dmg *= 1.2;
            boomRadius *= 1.4;
        }

        if (typeof createExplosion === 'function') {
            createExplosion(this.x, this.y, "#fff", this.radius);
            createExplosion(this.x, this.y, "#000", this.radius * 0.8);
            if (isQuasar) createExplosion(this.x, this.y, '#e74c3c', boomRadius);
        }
        if (typeof showNotification === 'function') showNotification(`QUASAR BLAST! ${this.eaten} consumed`, "#fff");

        // Damage all in wide area
        if (typeof enemies !== 'undefined') {
            enemies.forEach(e => {
                if (Math.hypot(e.x - this.x, e.y - this.y) < boomRadius) {
                    e.hp -= dmg * player.damageMultiplier;

                    if (isQuasar) {
                        e.hp -= dmg * 0.2; // Extra burn
                        if (Math.random() < 0.3 && typeof FloatingText !== 'undefined' && typeof floatingTexts !== 'undefined') {
                            floatingTexts.push(FloatingText.acquire(e.x, e.y - 40, "MELT", "#e74c3c", 20));
                        }
                    }

                    if (e.hp <= 0 && typeof player.onKill === 'function') player.onKill(e);
                }
            });
        }
    }

    // Also for a partner's hole, of which online only the netView fields are known.
    static draw(ctx, { x, y, radius, belt }) {
        const rotation = viewNow() * 0.006; // 0.1 per frame
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);

        // Event Horizon
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.strokeStyle = "#8e44ad";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Accretion Disk
        ctx.beginPath();
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#8e44ad";
        ctx.arc(0, 0, radius * 1.2, 0, Math.PI * 2, false);
        ctx.strokeStyle = "rgba(142, 68, 173, 0.5)";
        ctx.stroke();

        // Particles sucking in (Visual effect)
        for (let i = 0; i < 3; i++) {
            const r = radius + Math.random() * 50;
            const a = Math.random() * Math.PI * 2;
            ctx.fillStyle = "#fff";
            ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2, 2);
        }

        // c31: Asteroid Belt Visuals
        if (belt) {
            const numRocks = 5;
            for (let i = 0; i < numRocks; i++) {
                const angle = rotation + (i * ((Math.PI * 2) / numRocks));
                const rockDist = radius * 2;
                ctx.beginPath();
                ctx.arc(Math.cos(angle) * rockDist, Math.sin(angle) * rockDist, 5 + (i % 2) * 2, 0, Math.PI * 2);
                ctx.fillStyle = "#795548"; // Earth Brown
                ctx.fill();
            }
        }

        ctx.restore();
    }
}
