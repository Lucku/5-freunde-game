// Explicit renderer imports (was: window-shim lookup).
import { runState } from '../../RunState.js';
import { applyBleed, harm, hasRune, holdReduction } from '../../core/systems/statusEffects.js';
import { createGarden, drawGarden, tickGarden } from '../../core/systems/crimsonGarden.js';

// Thorn Hero Logic — Radiance of Ruin
// Color: Vine-Red (#8b1a1a)
// Mechanic: Blood Bond — every attack costs HP (floor 1). Lifebloom heals on kill,
//           extra HP per Bleed stack on dying enemies.
// Special:  Crimson Garden — plant a Blood Rose pulsing Bleed in 250px for 8s. Costs 20 HP.
// Ultimate: The Reckoning — drop to 1 HP, erupt vines arena-wide for 5s.

if (typeof BASE_HERO_STATS !== 'undefined') {
    if (!BASE_HERO_STATS['thorn']) {
        BASE_HERO_STATS['thorn'] = {
            color: '#8b1a1a',
            hp: 65,
            speed: 4.0,
            rangeDmg: 28,
            meleeDmg: 130,
            rangeCd: 12,
            meleeCd: 100,
            projectileSpeed: 12,
            projectileSize: 6,
            knockback: 6,
            bleedDpsPerStack: 4,
            bleedDurationFrames: 360, // 6s @60
            maxBleedStacks: 5
        };
    }
}

const THORN_UPGRADE_POOL = [
    { id: 'health',         title: 'Hardy Stalk',     desc: 'Increase Max HP by 25 and Heal 20%.',         icon: '🌹' },
    { id: 'bleed_dmg',      title: 'Open Wound',      desc: 'Bleed DPS +25%.',                              icon: '💧' },
    { id: 'lifebloom',      title: 'Crimson Harvest', desc: '+3 HP base on kill, +2 HP per Bleed stack.',   icon: '♻️' },
    { id: 'cost_reduction', title: 'Hardened Veins',  desc: 'Attack HP costs -1 (min 1).',                 icon: '🩸' },
    { id: 'bleed_stacks',   title: 'Lacerate',        desc: 'Max Bleed stacks +2.',                         icon: '🌿' },
    { id: 'garden',         title: 'Eternal Bloom',   desc: 'Crimson Garden duration +3s, radius +50px.',   icon: '🌷' },
    { id: 'damage',         title: 'Sharpened Thorn', desc: 'Damage +10%.',                                 icon: '🌵' },
    { id: 'crit',           title: 'Vein Strike',     desc: '+5% Crit Chance & +20% Crit Damage.',          icon: '🎯' }
];

const THORN_PERM_UPGRADES = {
    health:  { name: "Deep Roots",       desc: "+5 Starting HP",       baseCost: 1000, costMult: 1.2 },
    greed:   { name: "Carrion Profits",  desc: "+5% Gold Gain",        baseCost: 2000, costMult: 1.3 },
    power:   { name: "Barbed Edge",      desc: "+1% Damage",           baseCost: 5000, costMult: 1.4 },
    swift:   { name: "Tendril Step",     desc: "+1% Speed",            baseCost: 3000, costMult: 1.3 },
    defense: { name: "Bark Skin",        desc: "+1% Damage Reduction", baseCost: 4000, costMult: 1.5 },
    wisdom:  { name: "Garden Memory",    desc: "+2% XP Gain",          baseCost: 2500, costMult: 1.3 }
};

if (typeof window.HERO_LOGIC === 'undefined') window.HERO_LOGIC = {};

window.HERO_LOGIC['thorn'] = {
    upgradePool: THORN_UPGRADE_POOL,

    getSkillTreeWeights: function () {
        return {
            'BLEED_DMG':       0.20,
            'LIFEBLOOM':       0.20,
            'GARDEN':          0.15,
            'COST_REDUCTION':  0.15,
            'DAMAGE':          0.10,
            'BLEED_STACKS':    0.10,
            'HEALTH':          0.05,
            'CRIT':            0.05
        };
    },

    getSkillNodeDetails: function (type, value, desc) {
        if (type === 'BLEED_DMG')       return { val: 0.10, desc: "+10% Bleed DPS" };
        if (type === 'LIFEBLOOM')       return { val: 1,    desc: "+1 HP per kill" };
        if (type === 'GARDEN')          return { val: 30,   desc: "+0.5s Garden Duration" };
        if (type === 'COST_REDUCTION')  return { val: 1,    desc: "-1 Attack HP cost (min 1)" };
        if (type === 'BLEED_STACKS')    return { val: 1,    desc: "+1 Max Bleed Stack" };
        return { val: value, desc: desc };
    },

    applySkillNode: function (base, node) {
        if (node.type === 'BLEED_DMG')      base.bleedDmgMult = (base.bleedDmgMult || 1) * (1 + node.value);
        if (node.type === 'LIFEBLOOM')      base.lifebloomBase = (base.lifebloomBase || 5) + node.value;
        if (node.type === 'GARDEN')         base.gardenDurationBonus = (base.gardenDurationBonus || 0) + node.value;
        if (node.type === 'COST_REDUCTION') base.attackCostReduction = (base.attackCostReduction || 0) + node.value;
        if (node.type === 'BLEED_STACKS')   base.maxBleedStacks = (base.maxBleedStacks || 5) + node.value;
    },

    applyUpgrade: function (player, type, world) {
        if (type === 'bleed_dmg') {
            player.bleedDmgMult = (player.bleedDmgMult || 1) * 1.25;
            return true;
        }
        if (type === 'lifebloom') {
            player.lifebloomBase = (player.lifebloomBase || 5) + 3;
            player.lifebloomPerStack = (player.lifebloomPerStack || 3) + 2;
            return true;
        }
        if (type === 'cost_reduction') {
            player.attackCostReduction = (player.attackCostReduction || 0) + 1;
            return true;
        }
        if (type === 'bleed_stacks') {
            player.maxBleedStacks = (player.maxBleedStacks || 5) + 2;
            return true;
        }
        if (type === 'garden') {
            player.gardenDurationBonus = (player.gardenDurationBonus || 0) + 180; // +3s
            player.gardenRadiusBonus   = (player.gardenRadiusBonus || 0) + 50;
            return true;
        }
        if (type === 'transform') {
            window.HERO_LOGIC['thorn']._unleashReckoning(player);
            return true;
        }
        return false;
    },

    init: function (player) {
        const _self = this;

        player.bleedDpsPerStack    = player.stats.bleedDpsPerStack || 4;
        player.bleedDurationFrames = player.stats.bleedDurationFrames || 360;
        player.maxBleedStacks      = player.stats.maxBleedStacks || 5;
        player.bleedDmgMult        = (player.stats.bleedDmgMult || 1) * (hasRune(player, 'th2') ? 1.25 : 1);
        if (hasRune(player, 'th1')) player.cooldownMultiplier *= 0.9;
        player.attackCostReduction = player.stats.attackCostReduction || 0;
        player.lifebloomBase       = player.stats.lifebloomBase || 5;
        player.lifebloomPerStack   = player.stats.lifebloomPerStack || 3;
        player.gardenDurationBonus = player.stats.gardenDurationBonus || 0;
        player.gardenRadiusBonus   = player.stats.gardenRadiusBonus || 0;

        player.bloodRose           = null; // { x, y, life, radius }

        player.damageMultiplier = 1.0;
        player.speedMultiplier  = 1.0;

        player.reckoningActive       = false;
        player.reckoningTimer        = 0;
        player.reckoningDamagePool   = 0; // hpSpent * 1.5

        // Helper — safe self-damage flooring at 1
        const _selfCost = (raw) => Math.max(1, raw - (player.attackCostReduction || 0));
        const _bleed = (e) => {
            if (!e || e.hp <= 0) return;
            applyBleed(e, player);
            // Counter for achievement
            if (typeof saveData !== 'undefined' && saveData.global) {
                saveData.global.thorn_bleed_applied = (saveData.global.thorn_bleed_applied || 0) + 1;
            }
        };
        player._thornApplyBleed = _bleed;

        // Hook shoot — Volley costs 3 HP per fired shot (NOT per call). origShoot
        // gates on rangeCooldown; if it returns early no HP is deducted.
        const origShoot = player.shoot.bind(player);
        player.shoot = function () {
            const initialLen = typeof projectiles !== 'undefined' ? projectiles.length : 0;
            origShoot();
            const finalLen = typeof projectiles !== 'undefined' ? projectiles.length : 0;
            const fired = finalLen > initialLen;
            if (!fired) return;

            if (typeof audioManager !== 'undefined') {
                const now = Date.now();
                if (!player._lastThornAttackSfx || now - player._lastThornAttackSfx >= 200) {
                    audioManager.play('attack_thorn');
                    player._lastThornAttackSfx = now;
                }
            }
            const cost = _selfCost(3);
            if (player.hp > 1) player.hp = Math.max(1, player.hp - cost);
            for (let i = initialLen; i < finalLen; i++) {
                if (projectiles[i]) projectiles[i].onHit = _bleed;
            }
        };

        // Hook melee — Briar Lash costs 3 HP only when swing actually fires
        // (origMelee gates on meleeCooldown).
        const origMelee = player.melee ? player.melee.bind(player) : null;
        if (origMelee) {
            player.melee = function (...args) {
                const beforeCd = player.meleeCooldown;
                origMelee(...args);
                const fired = player.meleeCooldown > beforeCd;
                if (!fired) return;

                if (typeof audioManager !== 'undefined') audioManager.play('melee_thorn');
                const cost = _selfCost(3);
                if (player.hp > 1) player.hp = Math.max(1, player.hp - cost);
                // Apply Bleed to nearby enemies on swing
                const _w = window._world ?? window;
                if (_w.enemies) {
                    _w.enemies.forEach(e => {
                        if (e.hp <= 0) return;
                        if (Math.hypot(e.x - player.x, e.y - player.y) < (player.meleeRange || 110)) {
                            _bleed(e);
                        }
                    });
                }
            };
        }

        // Hook dash for SFX
        const origDash = player.dash.bind(player);
        player.dash = function (...args) {
            const before = player.isDashing;
            origDash(...args);
            if (!before && player.isDashing && typeof audioManager !== 'undefined') {
                audioManager.play('dash_thorn');
            }
        };

        // Hook onKill — Lifebloom: base + per-stack heal
        const origOnKill = player.onKill ? player.onKill.bind(player) : () => {};
        player.onKill = function (enemy) {
            origOnKill(enemy);
            const stacks = (enemy && enemy._thornBleedStacks) || 0;
            let heal = (player.lifebloomBase || 5) + stacks * (player.lifebloomPerStack || 3);
            if (hasRune(player, 'cv_ror_thr_chance') && runState.rng() < 0.25) heal *= 2; // Lucky Reap
            player.hp = Math.min(player.maxHp || player.hp + heal, player.hp + heal);
            if (typeof audioManager !== 'undefined' && stacks > 0) audioManager.play('lifebloom_heal');
            // Reckoning kill refund
            if (player.reckoningActive) {
                player.hp = Math.min(player.maxHp, player.hp + 10);
            }
        };

        player.getFormName = function () { return 'THE RECKONING'; };

        player.customSpecial = () => _self.useSpecial(player);
        player.customUpdate  = (dx, dy) => { _self.update(player, dx, dy); return false; };
        // What the partner is shown online (core/systems/netView.js)
        player.netView = { reckoningActive: true, bloodRose: ['x', 'y', 'radius', '-life'] };
        // Draw-pass hook: Crimson Garden (bloodRose) + The Reckoning vine ring +
        // low-HP pulse were drawn from update() via window.ctx, so the draw-phase
        // canvas clear wiped them — the ultimate "did nothing" on screen even
        // though its damage ticked. customDraw runs in the draw pass (camera active).
        player.customDraw    = (ctx, gpu) => { player.drawBody(gpu); _self.draw(player, ctx); };

        // Special UI — Crimson Garden
        player.setupSpecial = function () {
            if (this.isCPU) { this.specialName = "CRIMSON GARDEN"; return; }
            const iconEl    = document.getElementById('special-icon');
            const container = document.getElementById('special-container');
            this.specialName = "CRIMSON GARDEN";
            if (iconEl) iconEl.innerText = "🌹";

            if (container) {
                const onCd = (this.specialCooldown || 0) > 0;
                const color = this.bloodRose ? "#ffffff" : "#8b1a1a";
                container.style.background = onCd ? "rgba(0,0,0,0.5)" : "rgba(139, 26, 26, 0.65)";
                container.style.borderColor = color;
                container.style.boxShadow = onCd ? "none" : `0 0 12px ${color}`;
            }
            if (iconEl) {
                const onCd = (this.specialCooldown || 0) > 0;
                iconEl.style.filter  = onCd ? "grayscale(1)" : "brightness(1.2) drop-shadow(0 0 6px #c0392b)";
                iconEl.style.opacity = onCd ? "0.5" : "1";
            }
        };

        player.setupSpecial();
    },

    _unleashReckoning: function (player) {
        if (player.reckoningActive) return;
        const hpSpent = Math.max(0, player.hp - 1);
        player.hp = 1;
        player.reckoningActive     = true;
        player.reckoningTimer      = 300; // 5s
        player.reckoningDamagePool = hpSpent * 1.5;

        if (typeof audioManager !== 'undefined') audioManager.play('reckoning_activate');
        if (typeof showNotification === 'function') showNotification("THE RECKONING", "#8b1a1a");
        if (typeof createExplosion === 'function') {
            createExplosion(player.x, player.y, '#8b1a1a', 100);
            createExplosion(player.x, player.y, '#3d0808', 70);
        }
    },

    useSpecial: function (player, world) {
        const _w = world ?? window._world;
        const { showNotification } = _w ?? window;
        if ((player.specialCooldown || 0) > 0) return false;
        const cost = 20;
        if (player.hp <= cost) {
            if (typeof showNotification === 'function') showNotification("TOO FRAIL", "#888");
            return false;
        }
        player.hp = Math.max(1, player.hp - cost);

        if (typeof audioManager !== 'undefined') audioManager.play('special_thorn');
        if (typeof showNotification === 'function') showNotification("CRIMSON GARDEN", "#8b1a1a");

        let radius = 250 + (player.gardenRadiusBonus || 0);
        if (hasRune(player, 'cv_ror_thr_plant')) radius *= 1.5; // Carnivorous Bloom
        const endless = hasRune(player, 'th3'); // Endless Bloom
        player.bloodRose = createGarden(player.x, player.y, radius,
            (480 + (player.gardenDurationBonus || 0)) * (endless ? 1.5 : 1), endless ? 2 : 1);

        if (typeof createExplosion === 'function') {
            createExplosion(player.x, player.y, '#c0392b', 60);
            createExplosion(player.x, player.y, '#5a0808', 50);
        }

        player.specialCooldown = 840; // 14s
        player.setupSpecial();
        return true;
    },

    // Draw pass (camera transform active). Crimson Garden bloom, The Reckoning
    // vine-ring + red tint, and the low-HP pulse. Were inlined in update() → wiped.
    draw: function (player, ctx) {
        if (!ctx) return;
        const f = (typeof window.frame !== 'undefined' ? window.frame : 0);

        if (player.bloodRose) drawGarden(ctx, player.bloodRose);

        // The Reckoning — synchronized vine ring + red overlay tint
        if (player.reckoningActive) {
            const t = f;
            ctx.save();
            ctx.globalAlpha = 0.4 + Math.sin(t * 0.2) * 0.2;
            ctx.strokeStyle = '#8b1a1a';
            ctx.lineWidth = 3;
            ctx.shadowColor = '#5a0808';
            ctx.shadowBlur  = 14;
            const arcSegments = 14;
            const rArc = 220 + Math.sin(t * 0.1) * 60;
            ctx.beginPath();
            for (let i = 0; i < arcSegments; i++) {
                const a = (i / arcSegments) * Math.PI * 2 + t * 0.02;
                const x = player.x + Math.cos(a) * rArc;
                const y = player.y + Math.sin(a) * rArc;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
            // Full-screen red tint — reset to screen space (customDraw runs with
            // the camera transform active, so a raw fillRect would be world-offset).
            if (window.canvas) {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.globalAlpha = 0.10 + Math.sin(t * 0.1) * 0.05;
                ctx.fillStyle = '#5a0808';
                ctx.fillRect(0, 0, window.canvas.width, window.canvas.height);
                ctx.restore();
            }
        }

        // Low-HP pulse ring
        if (player.hp <= 1 && f % 30 < 10) {
            ctx.save();
            ctx.strokeStyle = 'rgba(139, 26, 26, 0.7)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(player.x, player.y, (player.radius || 18) + 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    },

    update: function (player, dx, dy, world) {
        const _w = world ?? window._world;
        const { enemies } = _w ?? window;

        if (player.bloodRose && !tickGarden(player, player.bloodRose)) player.bloodRose = null;

        // Iron Bramble: half damage during The Reckoning
        holdReduction(player, '_brambleBonus', 0.5, player.reckoningActive && hasRune(player, 'cv_ror_thr_earth'));

        // The Reckoning tick — distribute damage arena-wide
        if (player.reckoningActive) {
            player.reckoningTimer--;
            if (enemies && player.reckoningDamagePool > 0) {
                // Spread total over 300 frames, distributed across live enemies per frame
                const perFrameTotal = player.reckoningDamagePool / 300;
                const live = enemies.filter(e => e.hp > 0);
                if (live.length > 0) {
                    const each = perFrameTotal / live.length * (player.damageMultiplier || 1);
                    live.forEach(e => harm(e, each, player));
                }
            }
            // Reckoning vine-ring + red tint drawn in draw() (draw pass) — see init().
            if (player.reckoningTimer <= 0) {
                player.reckoningActive = false;
                if (player.hp > 0) {
                    player.hp = player.maxHp;
                    if (typeof showNotification === 'function') showNotification("THE GARDEN ANSWERS", "#c0392b");
                } else {
                    if (typeof showNotification === 'function') showNotification("THE THORN FELL", "#444");
                }
            }
        }

        // Low-HP pulse ring drawn in draw() (draw pass) — see init().
    }
};
