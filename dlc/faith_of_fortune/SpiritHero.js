// Explicit renderer imports (was: window-shim lookup).
import { FloatingText } from '../../Entities/FloatingText.js';
import { Projectile } from '../../Entities/Projectile.js';
import { runState } from '../../RunState.js';
import { viewNow } from '../../core/viewClock.js';
import { registerLooks } from '../../core/systems/projectileLooks.js';
import { burn, hasRune, harm, holdGround, holdReduction, reveal, slow } from '../../core/systems/statusEffects.js';
import { karmaHeal, luckFromRegen } from './karma.js';

// `projectiles.push(plainObject)` is a no-op on the post--phase-5.10b ECS
// proxy sentinel. Spawn through the ECS via `Projectile.acquire` so the slot
// actually lands in `runState.projectile*` and `drawProjectiles` picks it up.
// Returns the slot proxy on success, or null on cap overflow.
function _spawnSpiritProjectile(opts) {
    const p = Projectile.acquire(
        opts.x, opts.y,
        { x: opts.vx || 0, y: opts.vy || 0 },
        opts.damage || 0,
        opts.color || '#ffffff',
        opts.radius || 10,
        opts.type || '',
        opts.knockback || 0,
        !!opts.isEnemy,
        !!opts.isExplosive,
        !!opts.isCrit
    );
    if (!p || (typeof p._slotIdx === 'function' && p._slotIdx() < 0)) return null;
    if (opts.life     !== undefined) p.life     = opts.life;
    if (opts.pierce   !== undefined) p.pierce   = opts.pierce;
    if (opts.owner    !== undefined) p.owner    = opts.owner;
    if (opts.onHit)                  p.onHit    = opts.onHit;
    if (opts.update)                 p.update   = opts.update;
    return p;
}

// What the shots and fields look like (core/systems/projectileLooks.js)
registerLooks({
    VINE: {
        draw(p, ctx) {
            ctx.save(); ctx.translate(p.x, p.y);
            ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#27ae60"; ctx.lineWidth = 2; ctx.stroke();
            ctx.restore();
        },
    },
    SACRED_BEAM: {
        draw(p, ctx) {
            ctx.save(); ctx.translate(p.x, p.y);
            ctx.shadowBlur = 25; ctx.shadowColor = '#F0D080';
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, p.radius / 2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#F0D080'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        },
    },
    MANTRA: {
        draw(p, ctx) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.shadowBlur = 10;
            ctx.shadowColor = p.color;
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.arc(0, 0, p.radius / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
            ctx.stroke();
            const angle = Math.atan2(p.velocity.y, p.velocity.x);
            ctx.rotate(angle);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.moveTo(-p.radius, -p.radius / 2);
            ctx.lineTo(-p.radius * 4, 0);
            ctx.lineTo(-p.radius, p.radius / 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
            ctx.restore();
        },
    },
    SPIRIT_AURA: {
        onPlayer: true,
        draw(p, ctx) {
            const a = viewNow() * 0.003;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(a);

            ctx.strokeStyle = "rgba(240, 208, 128, 0.6)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 60 + Math.sin(a * 2) * 5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.rect(-40, -40, 80, 80);
            ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
            ctx.stroke();

            ctx.rotate(Math.PI / 4);
            ctx.beginPath();
            ctx.rect(-40, -40, 80, 80);
            ctx.stroke();

            ctx.restore();
        },
    },
});

/** The figures turning around Spirit while the ultimate lasts. */
function spawnAura(player) {
    _spawnSpiritProjectile({
        x: player.x, y: player.y, type: 'SPIRIT_AURA', radius: 100, life: 9999, pierce: 9999, owner: player,
        update: function () {
            if (!player.transformActive || player.currentForm !== 'ENLIGHTENED') { this.life = 0; return; }
            this.x = player.x;
            this.y = player.y;
        }
    });
}

// Spirit (Soft Amber) Hero Logic
// Playstyle: Support, Healing, Purification, Balance
// Weak direct combat, strong utility/sustain. Requires maintaining "Inner Peace".

class SpiritHero {
    static init(player) {
        // Base Stats (Tanky, Balanced)
        player.speedMultiplier = 0.95; // Slightly slower
        player.damageMultiplier = 1.0; // was 0.8 — stacked with low base dmg made Spirit far too weak

        // Unique Resource: Inner Peace (0 - 100)
        player.innerPeace = 50;
        player.maxInnerPeace = 100;
        player.ownView = { innerPeace: 1 }; // online: what the server counts (core/systems/netView.js)
        player.meditationTimer = 0; // Tracks time standing still

        player.specialName = "TRANSCEND";
        player.specialCooldown = 0; // Uses Resource instead of time (mostly)

        player.customUpdate = (dx, dy, world) => SpiritHero.update(player, dx, dy, world);
        player.customSpecial = (world) => SpiritHero.useSpecial(player, world);
        player.shoot = (dx, dy, world) => SpiritHero.shootMantra(player, world);

        // A hit costs Inner Peace and ends the meditation
        player.onDamaged = () => {
            player.innerPeace = Math.max(0, player.innerPeace - 15);
            player.meditationTimer = 0;
        };

        // Nirvana: once per run
        player.onLethal = () => {
            if (player.nirvanaTimer > 0) { player.hp = Math.max(1, player.hp); return true; }
            if (player.nirvanaUsed || !hasRune(player, 's3')) return false;
            player.nirvanaUsed = true;
            player.nirvanaTimer = 120;
            player.isInvincible = true;
            player.hp = player.maxHp * 0.3;
            if (typeof showNotification === 'function') showNotification("NIRVANA", "#F0D080");
            if (typeof createExplosion === 'function') createExplosion(player.x, player.y, '#F0D080', 60);
            return true;
        };

        // Asked before every hit, whatever it comes from. True = dodged.
        player.onHurt = (amount) => {
            // Convergence: Ascension (cv_s_a)
            if (hasRune(player, 'cv_s_a') && runState.rng() < (player.dodgeChance || 0)) {
                if (typeof showNotification === 'function') showNotification("DODGE", "#40e0d0");
                return true;
            }
            // Convergence: Golden Bell (cv_s_m)
            if (hasRune(player, 'cv_s_m') && typeof enemies !== 'undefined') {
                // Spirit Bell reflect — route through applyDamage so the
                // AOE respects isInvincible + customOnDamage. noFloatText since
                // the sparse explosion particles already convey the reflect.
                const reflectDmg = amount * 0.1;
                const ad = (typeof window !== 'undefined' && window.applyDamage) ? window.applyDamage : null;
                enemies.forEach(e => {
                    const dist = Math.hypot(e.x - player.x, e.y - player.y);
                    if (dist < 300) {
                        if (ad) ad(e, reflectDmg, { label: 'Spirit Bell', color: '#95a5a6', noFloatText: true, sfx: null });
                        else e.hp -= reflectDmg;
                        if (Math.random() < 0.1) createExplosion(e.x, e.y, "#95a5a6", 5);
                    }
                });
            }
            return false;
        };
        holdGround(player); // Monolith

        // Form Name
        player.getFormName = function () { return 'ENLIGHTENED'; };

        // Registration happens once at module load; init() should not duplicate it.
    }

    static checkConvergence(player, id) {
        return hasRune(player, id);
    }

    static getSkillTreeWeights() {
        return { HEALTH: 0.25, PEACE_REGEN: 0.20, COOLDOWN: 0.20, ARMOR: 0.15, DAMAGE: 0.10, ULT_SPEED: 0.10 };
    }

    static getSkillNodeDetails(type, val, desc) {
        if (type === 'PEACE_REGEN') return { val: 0.1, desc: "+10% Peace Recharge" };
        return { val, desc };
    }

    // SKILL TREE: Permanent Meta-Progression
    static applySkillNode(base, node) {
        if (node.type === 'PEACE_REGEN') base.peaceRecharge = (base.peaceRecharge || 0) + node.value;
    }

    // LEVEL UP: Per-Run Upgrades
    static applyUpgrade(player, type, world) {
        const _w = world ?? window._world;
        const { createExplosion, showNotification } = _w ?? {};
        if (type === 'transform') {
            player.transformActive = true;
            player.currentForm = 'ENLIGHTENED';
            player._divineRadiance = true;
            player.hp = player.maxHp;
            player.innerPeace = player.maxInnerPeace;
            player.speedMultiplier = 1.3;
            if (typeof createExplosion !== 'undefined') {
                createExplosion(player.x, player.y, '#ffffff', 80);
                createExplosion(player.x, player.y, '#F0D080', 50);
            }
            if (typeof showNotification === 'function') showNotification("DIVINE RADIANCE", "#F0D080");
            spawnAura(player);
            return true;
        }
        if (type === 'max_peace') {
            player.maxInnerPeace = (player.maxInnerPeace || 100) + 50;
            return true;
        }
        if (type === 'mantra') {
            player.pierceCount = (player.pierceCount || 1) + 1;
            return true;
        }
        if (type === 'regen') {
            player.meditationRegen = true;
            return true;
        }
        if (type === 'shield') {
            player.peaceShield = true;
            return true;
        }
        if (type === 'refill_peace') {
            player.triggerRefillPeace = true;
            return true;
        }
        return false; // Not handled
    }

    static update(player, dx, dy, world) {
        const _w = world ?? window._world;
        const { frame, showNotification, createExplosion, audioManager, enemies } = _w ?? {};
        // Handle Instant Skill Triggers
        if (player.triggerRefillPeace) {
            player.triggerRefillPeace = false;
            player.innerPeace = player.maxInnerPeace;
            if (typeof showNotification === 'function') showNotification("PEACE RESTORED", "#F0D080");
            if (typeof createExplosion !== 'undefined') createExplosion(player.x, player.y, "#F0D080", 50);
            // if (typeof audioManager !== 'undefined') audioManager.play('menu_open');
        }

        // Holy Water: whatever heals Spirit also pushes enemies away
        if (player.hp > player._holyHp && hasRune(player, 'cv_s_w') && enemies) {
            enemies.forEach(e => {
                const d = Math.hypot(e.x - player.x, e.y - player.y);
                if (d >= 200 || e.isBoss) return;
                e.x += (e.x - player.x) / (d || 1) * 40;
                e.y += (e.y - player.y) / (d || 1) * 40;
            });
            createExplosion?.(player.x, player.y, '#3498db', 12);
        }
        player._holyHp = player.hp;

        if (player.nirvanaTimer > 0 && --player.nirvanaTimer === 0) player.isInvincible = false;
        // Inner Peace: +1 HP per second
        if (player.hp < player.maxHp && (frame ?? window.frame) % 60 === 0 && hasRune(player, 's1')) player.hp += 1;

        // Spirit Shell: 20 % less damage while at peace
        holdReduction(player, '_spiritShell', 0.2, !!player.peaceShield && player.innerPeace > 50);

        // 1. Meditation Logic
        const isMoving = (dx !== 0 || dy !== 0) || (keys && (keys['ArrowUp'] || keys['ArrowDown'] || keys['ArrowLeft'] || keys['ArrowRight']));

        // Convergence Check
        const hasTranquility = SpiritHero.checkConvergence(player, 'cv_s_i');
        const hasLotus = SpiritHero.checkConvergence(player, 'cv_s_p');
        const hasAscension = SpiritHero.checkConvergence(player, 'cv_s_a');

        // Karma: this second's regeneration counts as Luck, Luck adds crit
        // chance (as for the Chance hero) and heals.
        if ((frame ?? window.frame) % 60 === 0) {
            const regen = player.meditationTimer > 120 ? (player.meditationRegen ? 6 : 1) : 0;
            const luck = hasRune(player, 'cv_s_ch') ? luckFromRegen(regen) : 0;
            player.critChance += luck / 200 - (player._karmaCrit || 0);
            player._karmaCrit = luck / 200;
            karmaHeal(player, luck);
        }

        if (hasAscension) {
            player.dodgeChance = isMoving ? 0.2 : 0; // 20% Dodge while moving
        } else {
            player.dodgeChance = 0;
        }

        // Tranquility: slow nearby enemies
        if (hasTranquility && !isMoving && enemies) {
            enemies.forEach(e => {
                if (Math.hypot(e.x - player.x, e.y - player.y) >= 300) return;
                slow(e, 0.5, 3);
                if (Math.random() < 0.05 && typeof createExplosion !== 'undefined') createExplosion(e.x, e.y, "#aaddff", 2);
            });
        }

        if (!isMoving) {
            player.meditationTimer++;
            // Show visual effect for meditation
            if (player.meditationTimer > 60 && (frame ?? window.frame) % 30 === 0) {
                if (typeof createExplosion !== 'undefined')
                    createExplosion(player.x, player.y, "#F0D080", 3); // Gentle glow
            }

            // Recharge Inner Peace
            if (player.meditationTimer > 30) {
                // Audio Loop Trigger
                if (player.innerPeace < player.maxInnerPeace) {
                    if (typeof audioManager !== 'undefined') audioManager.startLoop('special_spirit_charging');
                } else {
                    if (typeof audioManager !== 'undefined') audioManager.stopLoop('special_spirit_charging');
                }

                // Base Rate: 0.2 per frame -> ~12 per second
                const rate = 0.2 * (1 + (player.stats.peaceRecharge || 0));
                player.innerPeace = Math.min(player.maxInnerPeace, player.innerPeace + rate);
            }

            // Passive Regen (Skill or Base low regen)
            if (player.meditationTimer > 120 && (frame ?? window.frame) % 60 === 0) {
                // Base drip
                if (player.hp < player.maxHp) player.hp += 1;

                // Skill: Regeneration
                if (player.meditationRegen && player.hp < player.maxHp) {
                    player.hp += 5;
                    if (typeof FloatingText !== 'undefined') FloatingText.acquire(player.x, player.y - 20, "+5", "#ff69b4", 12);
                }

                else if (hasLotus) {
                    // Overheal -> Vines (static trap that decays after 300 frames).
                    // Base update does `x += vx; y += vy; life--`. vx/vy = 0 → no
                    // drift; life expiry handled by the main projectile loop.
                    _spawnSpiritProjectile({
                        x: player.x + (Math.random() * 100 - 50),
                        y: player.y + (Math.random() * 100 - 50),
                        vx: 0, vy: 0, life: 300,
                        type: 'VINE',
                        radius: 15, color: '#2ecc71',
                        damage: 10, knockback: 0, owner: player,
                    });
                }
            }
        } else {
            player.meditationTimer = 0;
            if (typeof audioManager !== 'undefined') audioManager.stopLoop('special_spirit_charging');
        }

        // Draw UI Meter (Attached to Player logic to ensure it draws every frame)
        // We inject the draw logic directly if it's missing, or we can use a dedicated UI hook.
        // For simplicity, we'll assume the main loop doesn't draw this automatically, so we'll draw it here.
        // BUT 'update' is for logic. 'draw' handles rendering.
        // Since there is no 'draw' override on player yet, we can attach a UI draw hook to 'HERO_LOGIC'.

        // 2. Transcendent State (Ultimate Active)
        if (player.transformActive && player.currentForm === 'ENLIGHTENED') {
            const drainRate = player._divineRadiance ? 0.2 : 0.5;
            player.innerPeace -= drainRate;
            player.invincibleTimer = 10;

            const pulseInterval = player._divineRadiance ? 10 : 15;
            const auraDmg = player._divineRadiance ? 40 : 20;
            const auraRadius = (player._divineRadiance ? 250 : 150) * (hasRune(player, 's2') ? 1.2 : 1);

            if ((frame ?? window.frame) % pulseInterval === 0) {
                if (typeof enemies !== 'undefined') {
                    let hitsThisPulse = 0;
                    const reveals = hasRune(player, 'cv_ror_lit_spirit'); // Inner Light
                    enemies.forEach(e => {
                        const dist = Math.hypot(e.x - player.x, e.y - player.y);
                        if (dist < auraRadius) {
                            harm(e, auraDmg * player.damageMultiplier, player);
                            if (reveals) reveal(e, 180);
                            e.x += (e.x - player.x) / (dist || 1) * 5;
                            e.y += (e.y - player.y) / (dist || 1) * 5;
                            hitsThisPulse++;
                        }
                    });
                    if (hitsThisPulse > 0) {
                        createExplosion(player.x, player.y, "#ffffff", player._divineRadiance ? 40 : 20);
                        if (player._divineRadiance) player.hp = Math.min(player.maxHp, player.hp + 0.5);
                        if (typeof audioManager !== 'undefined') audioManager.playCapped('aura_pulse', 1, 'enemy_damage');
                    }
                }
            }

            if (player.innerPeace <= 0) {
                player.transformActive = false;
                player.currentForm = null;
                player._divineRadiance = false;
                if (typeof showNotification === 'function') showNotification("Peace Expended", "#F0D080");
                player.speedMultiplier = 0.95;
            }
        }

        // Passive Defense Buff
        if (player.innerPeace > 50) {
            // Visual indicator of high peace?
        }
    }

    static shootMantra(player, world) {
        const _w = world ?? window._world;
        const { audioManager, createExplosion, floatingTexts, enemies } = _w ?? {};
        if (player.rangeCooldown > 0) return;

        if (player._divineRadiance) {
            const peaceMod = 0.5 + (player.innerPeace / 100);
            const dmg = (player.stats.rangeDmg || 15) * peaceMod * player.damageMultiplier * 3;
            const angle = player.aimAngle || 0;
            _spawnSpiritProjectile({
                x: player.x, y: player.y,
                vx: Math.cos(angle) * 14, vy: Math.sin(angle) * 14,
                radius: 18, color: '#fff',
                damage: dmg,
                life: 100, pierce: 10, knockback: 0,
                type: 'SACRED_BEAM', owner: player,
                onHit: function () { return 'DEFAULT'; },
            });
            player.rangeCooldown = player.stats.rangeCd * player.cooldownMultiplier * 0.5;
            return;
        }

        if (typeof audioManager !== 'undefined') audioManager.play('attack_spirit');

        // Ensure properties exist
        if (typeof player.innerPeace === 'undefined') player.innerPeace = 50;

        // Damage scales with Inner Peace
        // 0 Peace = 50% dmg, 100 Peace = 150% dmg
        const peaceMod = 0.5 + (player.innerPeace / 100);
        const baseDmg = player.stats.rangeDmg || 15; // Use stats base instead of hardcoded
        // Blood Discipline: the shot costs 1 HP instead of Peace and hits harder
        const paidInBlood = hasRune(player, 'cv_ror_thr_spirit') && player.hp > 1;
        if (paidInBlood) player.hp = Math.max(1, player.hp - 1);
        const dmg = baseDmg * peaceMod * player.damageMultiplier * (paidInBlood ? 1.5 : 1);

        // Convergence Checks
        const hasSacredFlame = SpiritHero.checkConvergence(player, 'cv_s_f');
        const hasHolyWater = SpiritHero.checkConvergence(player, 'cv_s_w');
        const hasEnlightenment = SpiritHero.checkConvergence(player, 'cv_s_l');

        // Multishot Logic
        let count = 1 + (player.extraProjectiles || 0);
        if (player.buffs && player.buffs.multi > 0) count += 1;

        for (let i = 0; i < count; i++) {
            // Spread calculation: centered around aimAngle
            // e.g. 1 proj: 0 offset
            // 2 proj: -0.05, +0.05
            // 3 proj: -0.1, 0, +0.1
            const spread = 0.1; // radians between shots
            const offset = (i - (count - 1) / 2) * spread;
            const finalAngle = player.aimAngle + offset;

            const dx = Math.cos(finalAngle);
            const dy = Math.sin(finalAngle);

            // Muzzle Flash (only once or for each?) - Let's do for each for cool effect
            if (typeof createExplosion !== 'undefined') {
                createExplosion(player.x + dx * 20, player.y + dy * 20, "#F0D080", 4);
            }

            _spawnSpiritProjectile({
                x: player.x,
                y: player.y,
                vx: dx * 8,
                vy: dy * 8,
                radius: 10,
                color: "#F0D080",
                life: 100,
                damage: dmg,
                pierce: player.pierceCount || 1,
                knockback: hasHolyWater ? 20 : 0,
                type: 'MANTRA',
                owner: player,
                onHit: function (enemy) {
                    if (!paidInBlood && typeof player.innerPeace !== 'undefined') {
                        player.innerPeace = Math.max(0, player.innerPeace - 5);
                        if (typeof floatingTexts !== 'undefined' && Math.random() < 0.3) {
                            floatingTexts.push(FloatingText.acquire(player.x, player.y - 40, "-Peace", "#cfcfcf", 15));
                        }
                    }
                    if (hasSacredFlame) {
                        burn(enemy, 180, player); // 3s
                        createExplosion(enemy.x, enemy.y, "#e74c3c", 8);
                    }
                    if (hasEnlightenment) {
                        if (Math.random() < 0.3 && typeof enemies !== 'undefined') {
                            const target = enemies.find(n => n !== enemy && Math.hypot(n.x - enemy.x, n.y - enemy.y) < 200);
                            if (target) {
                                target.hp -= dmg * 0.5;
                                createExplosion(target.x, target.y, "#f1c40f", 8);
                            }
                        }
                    }
                    return 'DEFAULT';
                },
            });
        }

        player.rangeCooldown = player.stats.rangeCd * player.cooldownMultiplier;
    }

    static useSpecial(player, world) {
        const _w = world ?? window._world;
        const { showNotification, audioManager, saveData } = _w ?? {};
        if (player.transformActive) return; // Already active

        if (player.innerPeace < 30) {
            if (typeof showNotification === 'function') showNotification("Need more Peace!", "#888");
            return;
        }

        // Activate Transcendence
        player.transformActive = true;
        player.currentForm = 'ENLIGHTENED';
        if (typeof saveData !== 'undefined') {
            saveData.global.spirit_transcend_count = (saveData.global.spirit_transcend_count || 0) + 1;
        }
        player.speedMultiplier = 1.3; // Move faster inside form

        // Instant Heal based on Peace
        player.hp = Math.min(player.maxHp, player.hp + (player.innerPeace / 2));

        if (typeof showNotification === 'function') showNotification("TRANSCENDENCE", "#F0D080");
        if (typeof audioManager !== 'undefined') audioManager.play('special_spirit');

        spawnAura(player);
    }
}

if (typeof window.HERO_LOGIC === 'undefined') window.HERO_LOGIC = {};
window.HERO_LOGIC['spirit'] = SpiritHero;

SpiritHero.upgradePool = [
    { id: 'max_peace', title: 'Deep Breaths', desc: '+50 Max Inner Peace.', icon: '🧘' },
    { id: 'regen', title: 'Regeneration', desc: 'Regenerate HP while meditating.', icon: '💖' },
    { id: 'mantra', title: 'Mantra', desc: 'Attacks pierce +1 enemy.', icon: '🔆' },
    { id: 'shield', title: 'Spirit Shell', desc: 'Take 20% less damage when Peace > 50.', icon: '🛡️' },
    { id: 'refill_peace', title: 'Tranquility', desc: 'Instantly restore 100% Inner Peace.', icon: '🕊️' }
];

// Hook UI Drawing
window.HERO_LOGIC['spirit'].drawUI = function (ctx) {
    if (!window.player || window.player.type !== 'spirit') return;

    // Draw Peace Meter UNDER player
    const p = window.player;
    // Calculate screen position
    const screenX = p.x - (window.arena ? window.arena.camera.x : 0);
    const screenY = p.y - (window.arena ? window.arena.camera.y : 0);

    const max = p.maxInnerPeace || 100;
    const cur = p.innerPeace || 0;
    const pct = Math.min(1, Math.max(0, cur / max));

    const w = 40;
    const h = 4;
    const x = screenX - w / 2;
    const y = screenY + 30; // Below player

    // Bg
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(x, y, w, h);

    // Bar
    ctx.fillStyle = "#F0D080";
    ctx.fillRect(x, y, w * pct, h); // Fill based on percentage

    // Border (optional for small bar)
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#aaa";
    ctx.strokeRect(x, y, w, h);
};

// DLC class must be reachable by bare-name `typeof SpiritHero` checks in base code (Boss.js, TestingGrounds.js, etc.); these checks predate the ESM migration and look up the global directly.
if (typeof window !== 'undefined') window.SpiritHero = SpiritHero;
