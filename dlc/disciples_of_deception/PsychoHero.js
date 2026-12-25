// Explicit renderer imports (was: window-shim lookup).
import { Projectile } from '../../Entities/Projectile.js';
import { viewNow } from '../../core/viewClock.js';
import { confuse, freeze, harm, hasRune } from '../../core/systems/statusEffects.js';

// Psycho Hero Logic
// Color: Teal (#1abc9c)
// Mechanic: Hysteria Gauge fills from damage and kills. When full, enter Hysteria Mode (6s) —
//           speed +40%, projectiles split into 3, nearby enemies confused.
// Special:  Mind Fracture — bouncing psychic bolt that confuses targets.

if (typeof BASE_HERO_STATS !== 'undefined') {
    if (!BASE_HERO_STATS['psycho']) {
        BASE_HERO_STATS['psycho'] = {
            color: '#1abc9c',
            hp: 45,
            speed: 5.5,
            rangeDmg: 35,
            meleeDmg: 90,
            rangeCd: 10,
            meleeCd: 90,
            projectileSpeed: 14,
            projectileSize: 5,
            knockback: 6,
            maxHysteria: 100,
            mindFractureBounces: 4
        };
    }
}

const PSYCHO_UPGRADE_POOL = [
    { id: 'health',             title: 'Manic Energy',     desc: 'Increase Max HP by 25 and Heal 20%.',  icon: '🧠' },
    { id: 'cooldown',           title: 'Racing Thoughts',  desc: 'Reduce Cooldowns by 10%.',             icon: '⚡' },
    { id: 'hysteria_gain',      title: 'Hypersensitive',   desc: 'Hysteria Gauge fills 25% faster.',     icon: '🌀' },
    { id: 'bounce',             title: 'Ricochet Mind',    desc: 'Mind Fracture bounces +1 target.',     icon: '🔀' },
    { id: 'speed',              title: 'Flight Response',  desc: 'Increase Movement Speed by 10%.',      icon: '💨' },
    { id: 'damage',             title: 'Unhinged',         desc: 'Increase damage by 10%.',              icon: '🔪' },
    { id: 'crit',               title: 'Snap',             desc: '+5% Crit Chance & +20% Crit Damage.',  icon: '💥' },
    { id: 'hysteria_duration',  title: 'Deep Break',       desc: 'Hysteria Mode lasts +2s.',             icon: '⏳' }
];

const PSYCHO_PERM_UPGRADES = {
    health:  { name: "Fractured Mind",  desc: "+5 Starting HP",        baseCost: 1000, costMult: 1.2 },
    greed:   { name: "Magpie",          desc: "+5% Gold Gain",         baseCost: 2000, costMult: 1.3 },
    power:   { name: "Raw Edge",        desc: "+1% Damage",            baseCost: 5000, costMult: 1.4 },
    swift:   { name: "Live Wire",       desc: "+1% Speed",             baseCost: 3000, costMult: 1.3 },
    defense: { name: "Erratic Dodge",   desc: "+1% Damage Reduction",  baseCost: 4000, costMult: 1.5 },
    wisdom:  { name: "Obsessive Focus", desc: "+2% XP Gain",           baseCost: 2500, costMult: 1.3 }
};

if (typeof window.HERO_LOGIC === 'undefined') window.HERO_LOGIC = {};

window.HERO_LOGIC['psycho'] = {
    upgradePool: PSYCHO_UPGRADE_POOL,

    getSkillTreeWeights: function () {
        return {
            'COOLDOWN':       0.20,
            'HYSTERIA_GAIN':  0.20,
            'DAMAGE':         0.15,
            'SPEED':          0.15,
            'HEALTH':         0.10,
            'BOUNCE':         0.10,
            'CRIT':           0.10
        };
    },

    getSkillNodeDetails: function (type, value, desc) {
        if (type === 'HYSTERIA_GAIN') return { val: 0.10, desc: "+10% Hysteria Gain" };
        if (type === 'BOUNCE')        return { val: 1,    desc: "+1 Mind Fracture bounce" };
        return { val: value, desc: desc };
    },

    applySkillNode: function (base, node) {
        if (node.type === 'HYSTERIA_GAIN') {
            base.hysteriaGainMult = (base.hysteriaGainMult || 1) * (1 + node.value);
        }
        if (node.type === 'BOUNCE') {
            base.mindFractureBounces = (base.mindFractureBounces || 4) + node.value;
        }
    },

    applyUpgrade: function (player, type, world) {
        if (type === 'hysteria_gain') {
            player.hysteriaGainMult = (player.hysteriaGainMult || 1) * 1.25;
            return true;
        }
        if (type === 'bounce') {
            player.mindFractureBounces = (player.mindFractureBounces || 4) + 1;
            return true;
        }
        if (type === 'hysteria_duration') {
            player.hysteriaMaxDuration = (player.hysteriaMaxDuration || 360) + 120;
            return true;
        }
        if (type === 'transform') {
            player.transformActive = true;
            player.currentForm = 'DELIRIUM';
            player.deliriumTimer = 600; // 10s
            // Activation burst
            if (typeof createExplosion === 'function') {
                createExplosion(player.x, player.y, '#ffffff', 60);
                createExplosion(player.x, player.y, '#1abc9c', 50);
            }
            if (typeof showNotification === 'function') showNotification("DELIRIUM RISING", "#1abc9c");
            if (typeof audioManager !== 'undefined') audioManager.play('hysteria_activate');
            return true;
        }
        return false;
    },

    init: function (player) {
        const _self = this;

        // Resource state
        player.hysteriaGauge       = 0;
        player.maxHysteria         = player.stats.maxHysteria || 100;
        player.hysteriaActive      = false;
        player.hysteriaDuration    = 0;
        player.hysteriaMaxDuration = 360; // 6 seconds @ 60fps
        // Mental Loop convergence: +50% Hysteria duration
        if (hasRune(player, 'cv_dod_psy_time')) player.hysteriaMaxDuration = Math.floor(player.hysteriaMaxDuration * 1.5);
        player.hysteriaGainMult    = (player.stats.hysteriaGainMult || 1) * (hasRune(player, 'py2') ? 1.25 : 1);
        if (hasRune(player, 'py1')) player.cooldownMultiplier *= 0.9;
        player.mindFractureBounces = player.stats.mindFractureBounces || 4;

        player.damageMultiplier = 1.0;
        player.speedMultiplier  = 1.0;

        // Hits taken and kills charge the gauge
        const charge = (amount) => {
            if (player.hysteriaActive) return;
            player.hysteriaGauge = Math.min(player.maxHysteria, player.hysteriaGauge + amount * player.hysteriaGainMult);
            if (player.hysteriaGauge >= player.maxHysteria) _self._activateHysteria(player);
            player.setupSpecial();
        };
        player.onDamaged = (dmg) => charge(dmg * 1.5);
        const origOnKill = player.onKill ? player.onKill.bind(player) : () => {};
        player.onKill = function (enemy) {
            origOnKill(enemy);
            charge(8);
        };

        // Hook shoot to split projectiles 3x during Hysteria + play sfx
        const origShoot = player.shoot.bind(player);
        player.shoot = function () {
            if (typeof audioManager !== 'undefined') {
                const now = Date.now();
                if (!player._lastPsychoAttackSfx || now - player._lastPsychoAttackSfx >= 200) {
                    audioManager.play('attack_psycho');
                    player._lastPsychoAttackSfx = now;
                }
            }

            const initialLen = typeof projectiles !== 'undefined' ? projectiles.length : 0;
            origShoot();
            const finalLen = typeof projectiles !== 'undefined' ? projectiles.length : 0;

            // Split into 3 erratic shots while in Hysteria, or 5 in DELIRIUM
            const inDelirium = player.transformActive && player.currentForm === 'DELIRIUM';
            const splitMode = inDelirium ? 'delirium' : (player.hysteriaActive ? 'hysteria' : null);
            if (splitMode && finalLen > initialLen) {
                const piercing = hasRune(player, 'py3'); // Bleeding Edge
                const newProjs = [];
                const offsets = (splitMode === 'delirium')
                    ? [-0.42, -0.20, 0.20, 0.42]
                    : [-0.26, 0.26];
                for (let i = initialLen; i < finalLen; i++) {
                    const p = projectiles[i];
                    const baseAng = Math.atan2(p.velocity.y, p.velocity.x);
                    const sp = Math.hypot(p.velocity.x, p.velocity.y);
                    if (piercing) p.pierce = 999;
                    offsets.forEach(off => {
                        const ang = baseAng + off + (Math.random() - 0.5) * 0.15;
                        const np = Projectile.acquire(p.x, p.y, { x: Math.cos(ang) * sp, y: Math.sin(ang) * sp },
                            p.damage * 0.7, '#ffffff', p.radius, p.type, p.knockback, false);
                        np.owner = player;
                        if (piercing) np.pierce = 999;
                        newProjs.push(np);
                    });
                }
                newProjs.forEach(np => projectiles.push(np));
            }
        };

        player.getFormName = function () { return 'DELIRIUM'; };

        player.customSpecial = () => _self.useSpecial(player);
        player.customUpdate = (dx, dy) => { _self.update(player, dx, dy); return false; };

        // What the partner is shown online (core/systems/netView.js)
        player.netView = { hysteriaActive: true, _psychoZap: ['-life', '@points'] };
        player.ownView = { hysteriaGauge: 1, hysteriaActive: true, hysteriaDuration: 'timer' };
        // Draw-pass hook. customDraw replaces the whole draw, so the normal
        // figure is drawn here too.
        player.customDraw = function (ctx, gpu) {
            _self.draw(player, ctx);
            player.drawBody(gpu);
        };

        // Special UI
        const origSetupSpecial = player.setupSpecial ? player.setupSpecial.bind(player) : null;
        player.setupSpecial = function () {
            if (this.isCPU) {
                this.specialName = "MIND FRACTURE";
                return;
            }
            const iconEl = document.getElementById('special-icon');
            const container = document.getElementById('special-container');
            this.specialName = "MIND FRACTURE";
            if (iconEl) iconEl.innerText = "🧠";

            if (container) {
                const pct = (this.hysteriaGauge / this.maxHysteria) * 100;
                const onCd = (this.specialCooldown || 0) > 0;
                const color = this.hysteriaActive ? "#ffffff" : "#1abc9c";
                container.style.background = `linear-gradient(to top, ${color} ${pct}%, rgba(0,0,0,0.5) ${pct}%)`;
                container.style.borderColor = color;
                container.style.boxShadow = (!onCd && pct >= 100) ? `0 0 15px ${color}` : "none";
            }
            if (iconEl) {
                const onCd = (this.specialCooldown || 0) > 0;
                if (onCd) {
                    iconEl.style.filter = "grayscale(1)";
                    iconEl.style.opacity = "0.5";
                } else {
                    iconEl.style.filter = this.hysteriaActive
                        ? "brightness(1.5) drop-shadow(0 0 10px #ffffff)"
                        : "brightness(1.2) drop-shadow(0 0 6px #1abc9c)";
                    iconEl.style.opacity = "1";
                }
            }
        };

        player.setupSpecial();
    },

    _activateHysteria: function (player) {
        player.hysteriaActive    = true;
        player.hysteriaDuration  = player.hysteriaMaxDuration || 360;
        player.hysteriaGauge     = 0;
        player._hysteriaSpeedBoost = 0.4;

        if (typeof audioManager !== 'undefined') audioManager.play('hysteria_activate');
        if (typeof showNotification === 'function') showNotification("HYSTERIA RISING", "#1abc9c");
        if (typeof createExplosion === 'function') {
            createExplosion(player.x, player.y, '#1abc9c', 50);
            createExplosion(player.x, player.y, '#ffffff', 40);
        }
    },

    useSpecial: function (player, world) {
        const _w = world ?? window._world;
        const { enemies, createExplosion, showNotification } = _w ?? window;

        if ((player.specialCooldown || 0) > 0) return false;

        // Find nearest enemy as initial target
        const liveEnemies = (enemies || []).filter(e => e.hp > 0);
        if (liveEnemies.length === 0) {
            if (typeof showNotification === 'function') showNotification("NO TARGETS", "#555");
            return false;
        }

        if (typeof audioManager !== 'undefined') audioManager.play('special_psycho');

        const maxBounces = player.mindFractureBounces || 4;
        const dmgPerHit = (player.stats.rangeDmg || 35) * 1.4 * (player.damageMultiplier || 1);
        const visited = new Set();
        let curX = player.x, curY = player.y;
        let bouncesLeft = maxBounces;

        // Build chain
        const chainPoints = [{ x: curX, y: curY }];
        while (bouncesLeft > 0) {
            let best = null;
            let bestDist = Infinity;
            for (const e of liveEnemies) {
                if (visited.has(e)) continue;
                const d = Math.hypot(e.x - curX, e.y - curY);
                if (d < 700 && d < bestDist) { bestDist = d; best = e; }
            }
            if (!best) break;
            visited.add(best);
            chainPoints.push({ x: best.x, y: best.y, enemy: best });
            harm(best, dmgPerHit, player);
            confuse(best, 120, player); // 2s confusion
            if (hasRune(player, 'cv_dod_psy_ice')) freeze(best, 30); // Frozen Synapse
            if (typeof createExplosion === 'function') createExplosion(best.x, best.y, '#1abc9c', 12);
            curX = best.x; curY = best.y;
            bouncesLeft--;
        }

        // Synaptic Arc: lightning between the targets, so it takes two of them
        if (visited.size > 1 && hasRune(player, 'cv_dod_psy_lightning')) {
            for (const e of visited) {
                harm(e, dmgPerHit * 0.5, player);
                createExplosion(e.x, e.y, '#ffeb3b', 8);
            }
        }

        // Persist the zap chain so the draw pass renders it — drawing here (the
        // special/update phase) is wiped by the draw-phase canvas clear.
        if (chainPoints.length > 1) {
            player._psychoZap = { points: chainPoints.slice(), life: 12 };
        }

        player.specialCooldown = 600; // 10s cooldown
        player.setupSpecial();
        return true;
    },

    // Draw pass (camera transform active). DELIRIUM distortion vignette
    // (screen-space bars) + the MIND FRACTURE zap-chain flash (world-space).
    // Both were inlined in the update/special phase → wiped by the draw clear.
    draw: function (player, ctx) {
        if (!ctx) return;
        const t = (typeof window.frame !== 'undefined' ? window.frame : viewNow() * 0.06);

        // MIND FRACTURE zap chain (persisted for a few frames)
        const zap = player._psychoZap;
        if (zap && zap.life > 0 && zap.points && zap.points.length > 1) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, zap.life / 12);
            ctx.strokeStyle = '#ffffff';
            ctx.shadowColor = '#1abc9c';
            ctx.shadowBlur = 16;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(zap.points[0].x, zap.points[0].y);
            for (let i = 1; i < zap.points.length; i++) {
                const cp = zap.points[i];
                ctx.lineTo(cp.x + (Math.random() - 0.5) * 12, cp.y + (Math.random() - 0.5) * 12);
            }
            ctx.stroke();
            ctx.restore();
        }

        // Hysteria aura
        if (player.hysteriaActive) {
            ctx.save();
            ctx.translate(player.x, player.y);
            ctx.lineWidth = 2;
            for (let i = 0; i < 4; i++) {
                const r = 25 + i * 8 + Math.sin(t * 0.3 + i) * 4;
                ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 - i * 0.07})`;
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }

        // DELIRIUM distortion vignette — screen space (reset the camera transform)
        if (player.transformActive && player.currentForm === 'DELIRIUM' && window.canvas) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 0.25 + Math.sin(t * 0.4) * 0.1;
            ctx.fillStyle = '#1abc9c';
            ctx.fillRect(0, 0, window.canvas.width, 80);
            ctx.fillRect(0, window.canvas.height - 80, window.canvas.width, 80);
            ctx.restore();
        }
    },

    update: function (player, dx, dy, world) {
        const _w = world ?? window._world;
        const { enemies } = _w ?? window;

        if (player._psychoZap && player._psychoZap.life > 0) player._psychoZap.life--;

        // DELIRIUM Ultimate
        if (player.transformActive && player.currentForm === 'DELIRIUM') {
            player.deliriumTimer = (player.deliriumTimer || 0) - 1;
            // Permanent confusion + speed boost while active
            player.speedMultiplier = Math.max(player.speedMultiplier || 1, 1.5);
            if (enemies) {
                enemies.forEach(e => confuse(e, 30, player));
            }
            // Distortion vignette drawn in the draw pass — see draw().
            if (player.deliriumTimer <= 0) {
                player.transformActive = false;
                player.currentForm = 'NONE';
                player.speedMultiplier = 1.0;
                if (typeof showNotification === 'function') showNotification("DELIRIUM FADES", "#888");
            }
        }

        // Hysteria duration tick
        if (player.hysteriaActive) {
            player.hysteriaDuration--;

            // Apply movement speed boost
            player.speedMultiplier = 1.0 + (player._hysteriaSpeedBoost || 0.4);

            // Confuse nearby enemies
            if (enemies) {
                const range = 350;
                enemies.forEach(e => {
                    if (Math.hypot(e.x - player.x, e.y - player.y) < range) confuse(e, 30, player);
                });
            }

            if (player.hysteriaDuration <= 0) {
                player.hysteriaActive = false;
                player.hysteriaDuration = 0;
                player.speedMultiplier = 1.0;
                if (typeof showNotification === 'function') showNotification("HYSTERIA FADES", "#888");
                if (typeof player.setupSpecial === 'function') player.setupSpecial();
            }
        }
    }
};
