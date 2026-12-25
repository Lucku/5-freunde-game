// Leaf-module extraction of `_updateGameplayMid`. Pure update
// helper called from game.js. Reads run-scoped state via the singleton
// `runState` imported from RunState.js. Module-scope renderer globals
// (`arena`, `canvas`, `audioManager`, `Boss`, `Enemy`, `PowerUp`, `Particle`,
// `FloatingText`, `Projectile`, `MeleeAttack`, `TutorialMode`, `EvilMode`,
// `Companion`, `ENEMY_TYPES`, `GAMEPLAY`, `BIOME_LOGIC`, `HERO_LOGIC`,
// `WEATHER_TYPES`, `MazeOfTime`, `MAX_PARTICLES`, etc.) and helper functions
// (`applyDamage`, `bumpDamageSource`, `triggerHitStop`, `triggerImpact`,
// `triggerStory`, `triggerVibration`, `applyScreenShake`, `getDecoyTarget`,
// `recordPlayerDamage`, `createExplosion`, `showNotification`, `gameOver`,
// `advanceWave`, `isWaveCleared`, `isPhotoMode`, `_replaceArrInPlace`,
// `_onlineHostSendSnapshot`, `_onlineEvents`, `_enemySpatialHash`,
// `_projectileSpatialHash`, etc.) resolve via bare-name global lookup —
// `window.X` bridges in the renderer, `global.X` stubs in
// `server/simulation/loader.js`.
import { runState, hazardTargets } from '../RunState.js';
import {
    updatePowerUps, killPowerUp, getPowerUpType, POWERUP_RADIUS,
} from './systems/powerUpSystem.js';
import { updateCardDrops, killCardDrop, CARDDROP_RADIUS } from './systems/cardDropSystem.js';
import { killParticle, updateParticles } from './systems/particleSystem.js';
import { killFloatingText, updateFloatingTexts } from './systems/floatingTextSystem.js';
// Explicit imports replace the retired `window.Projectile` /
// `window.FloatingText` back-compat shims. Bindings are identical to the
// former globals (named exports === shim values); server resolves the same
// module instance via `require()`.
import { Projectile } from '../Entities/Projectile.js';
import { FloatingText } from '../Entities/FloatingText.js';
import { killMemoryShard, getMemoryShardColor, MEMORYSHARD_RADIUS } from './systems/memoryShardSystem.js';
import { updateGoldDrops, spawnGoldDrop, killGoldDrop } from './systems/goldDropSystem.js';
import { updateHolyMasks, spawnHolyMask, killHolyMask, HOLYMASK_RADIUS } from './systems/holyMaskSystem.js';
import { updateCompanions } from './systems/companionSystem.js';
import { tickOwnView, tickView } from './systems/netView.js';
import { tickLook } from './systems/projectileLooks.js';
import {
    updateStatusEffects, updateEnemy, dealt, cheatsDeath, evades, tookHit, hasRune, runeHolder, freeze, fireMult, isBleeding,
    touchDamage,
} from './systems/statusEffects.js';

// Versus: beat between the opponent's KO and the victory screen (2 s). A
// frame count, not a setTimeout: the server's gameOver is only bound to its
// session during a tick, so a timer firing later ended nothing online.
const VERSUS_WIN_FRAMES = 120;

// P2 (co-op partner, AI companion, versus opponent) reached 0 HP, from any
// source. Co-op: down with a revive marker. Versus: KO — P1 wins. The online
// partner ghost never falls locally: the server decides, snapshots tell.
function _player2Fell() {
    const p2 = runState.player2;
    if (!p2 || p2.isDead || p2._ghost || cheatsDeath(p2)) return;
    p2.isDead = true; p2.hp = 0;
    if (runState.isVersusMode) {
        createExplosion(p2.x, p2.y, '#fff');
        showNotification("OPPONENT KO!");
        audioManager.playHeroExclamation(runState.player.type, 'boss_win');
        runState.versusWinTimer = VERSUS_WIN_FRAMES;
        return;
    }
    p2.isInvincible = true;
    p2.isDashing = false; p2.moveInput = { x: 0, y: 0 };
    runState.p2RevivalMarker = { x: p2.x, y: p2.y, progress: 0, maxProgress: 240 };
    createExplosion(p2.x, p2.y, '#3b82f6');
    if (typeof audioManager !== 'undefined') audioManager.playHeroExclamation(p2.type, 'failure');
    showNotification(runState.isAICompanionMode ? 'Ally down! Stand on marker to revive.' : 'P2 down! Stand on marker to revive.');
}

// Thornmail (Altar p3): whoever touches the player takes damage back. Through
// applyDamage, so that it respects isInvincible and customOnDamage.
function _thornmail(player, enemy, ownsEnemy) {
    if (!(player.thornmailTimer > 0)) return;
    if (ownsEnemy) applyDamage(enemy, 20, { label: 'Thornmail', color: '#2ecc71', noFloatText: true, sfx: null });
    createExplosion(player.x, player.y, '#2ecc71');
    floatingTexts.push(FloatingText.acquire(player.x, player.y - 40, "REFLECT", "#2ecc71", 16));
}

/** Touching an enemy ends an ultimate form. Not Earth's golem: it is built to ram. */
const _touchEndsForm = (player) => player.transformActive && player.type !== 'earth';
function _endForm(player) {
    player.transformActive = false;
    player.currentForm = 'NONE';
}

// An enemy runs into a player who is invincible (Iron Will and others): the
// enemy takes the damage. Same for P1 and P2.
function _touchInvincible(player, enemy, ownsEnemy) {
    // Frostbite Armor (Altar c2)
    if (player.hasFrostbiteArmor) {
        freeze(enemy, 180); // 3s Freeze
        floatingTexts.push(FloatingText.acquire(enemy.x, enemy.y - 40, "FROZEN", "#aaddff", 16));
    }
    createExplosion(player.x, player.y, '#95a5a6');
    if (!ownsEnemy) return;
    // Iron Thorn: Iron Will heals 1 HP per Bleed stack on whoever touches it
    if (player.type === 'metal' && isBleeding(enemy) && runeHolder('cv_ror_thr_metal')) {
        player.hp = Math.min(player.maxHp, player.hp + enemy._thornBleedStacks);
    }
    enemy.hp -= 5;
    const angle = Math.atan2(enemy.y - player.y, enemy.x - player.x);
    enemy.x += Math.cos(angle) * 20; enemy.y += Math.sin(angle) * 20;
}

// True Golden Mask (story wave 90): the run-long stat boost.
export function applyTrueGoldenMask(p) {
    p.damageMultiplier += 0.5; // +50% Damage
    p.speedMultiplier += 0.2; // +20% Speed
    p.maxHp += 50;
    p.hp += 50;
    p.cooldownMultiplier *= 0.8; // -20% Cooldown
    p.isGolden = true;
}

// Save-side rewards of one kill — achievements, kill stats, run-summary
// counts, collector-card and holy-mask drops. Singleplayer grants them in the
// kill branch below. Online the server only simulates; each client grants
// them to its own save from the server's `kill` event (every kill of the
// team counts, as local co-op's shared save counts both players' kills).
// `k` = { x, y, subType, isBoss, type, bossLabel, eliteId }.
export function grantKillRewards(k) {
    checkAchievements(); // Check achievements on kill
    if (k.isBoss) {
        // Makuta Achievement Check
        if (k.type === 'MAKUTA' && runState.wave >= 100) {
            unlockAchievement('MAKUTA_SLAYER'); // Base Achievement

            // Hard Mode Achievements (1-10)
            const prestige = saveData[runState.player.type].prestige;
            for (let i = 1; i <= 10; i++) {
                if (prestige >= i) unlockAchievement(`MAKUTA_HM_${i}`);
            }

            showNotification("MAKUTA DEFEATED!");
        }

        runState.currentRunStats.bossesKilled++; // Track Boss Kill
        saveData.global.totalBosses = (saveData.global.totalBosses || 0) + 1; // Achievement track
        if (runState.currentRunStats.keyMoments) {
            const _km_t = Math.floor((Date.now() - (runState.currentRunStats.startTime || Date.now())) / 1000);
            runState.currentRunStats.keyMoments.push({ wave: runState.wave, timeSec: _km_t, kind: 'boss_kill', label: k.bossLabel || 'Boss' });
        }
        checkDrop('BOSS', k.x, k.y); // Boss Card

        // Unlock Hero Story Achievement
        if (k.type === 'MAKUTA' && runState.wave >= 100) {
            // True Golden Mask moved to Wave 90 start

            if (runState.player.type === 'fire') unlockAchievement('STORY_FIRE');
            if (runState.player.type === 'water') unlockAchievement('STORY_WATER');
            if (runState.player.type === 'ice') unlockAchievement('STORY_ICE');
            if (runState.player.type === 'plant') unlockAchievement('STORY_PLANT');
            if (runState.player.type === 'metal') unlockAchievement('STORY_METAL');
        }

        // DLC boss-specific achievements (superbosses, etc.)
        if (window.DLC_STORY_ACHIEVEMENTS[k.type]) {
            unlockAchievement(window.DLC_STORY_ACHIEVEMENTS[k.type]);
        }
        return;
    }

    runState.currentRunStats.enemiesKilled++; // Track Kill

    // Track Specific Enemy Kills for Achievements
    const killKey = `kill_${k.subType}`;
    if (!saveData.stats[killKey]) saveData.stats[killKey] = 0;
    saveData.stats[killKey]++;

    // Elite Card Drop. Card keys are ELITE_<id>_<tier>; the bare elite id
    // never matched one, so elite cards could not drop.
    if (k.eliteId) checkDrop(`ELITE_${k.eliteId}`, k.x, k.y);

    // Mask Drop Logic (Capped at 5 per wave)
    if (masksDroppedInWave < 5 && runState.rng() < runState.player.maskChance) {
        spawnHolyMask(runState, k.x, k.y);
        masksDroppedInWave++;
    }

    // Check for Card Drop
    checkDrop(k.subType || 'BASIC', k.x, k.y);
}

export
function _updateGameplayMid(deltaTime, _isHitStopped) {
    // --- Updates ---

    // Biome Effects on Player
    // DLC Hook: Biome Update — and its per-player effects on a second player
    // (co-op P2 / the online guest), as Arena.applyToPlayer does.
    const _biome = window.BIOME_LOGIC && window.BIOME_LOGIC[runState.currentBiomeType];
    if (_biome) {
        _biome.update(arena, runState.player, enemies);
        const _p2 = hazardTargets()[1];
        if (_p2 && _biome.applyToPlayer) _biome.applyToPlayer(arena, _p2);
    }

    // Zones act on every player here (hazardTargets) — they used to act on
    // P1 only, so lava never burned P2 / the online guest and mud never slowed them.
    const _zonePlayers = hazardTargets();
    const _zoneSpeed = _zonePlayers.map(() => 1); // biome speed mod per player
    arena.biomeZones.forEach(zone => {
        _zonePlayers.forEach((pl, pi) => {
            // Simple AABB collision
            if (pl.x > zone.x && pl.x < zone.x + zone.w &&
                pl.y > zone.y && pl.y < zone.y + zone.h) {

                // Immunity Check
                let isImmune = false;
                if (pl.type === 'fire' && zone.type === 'LAVA') isImmune = true;
                if (pl.type === 'ice' && zone.type === 'ICE') isImmune = true;
                if (pl.type === 'plant' && zone.type === 'MUD') isImmune = true;
                if (pl.type === 'water' && zone.type === 'WATER') isImmune = true;
                if (pl.type === 'metal' && zone.type === 'MAGNET') isImmune = true;

                if (!isImmune) {
                    if (zone.type === 'MUD') _zoneSpeed[pi] = 0.5;
                    if (zone.type === 'ICE') _zoneSpeed[pi] = 1.3; // Slide faster
                    if (zone.type === 'WATER') _zoneSpeed[pi] = 0.7;

                    if (zone.type === 'LAVA' && runState.frame % 60 === 0) {
                        applyDamage(pl, 5, { label: 'LAVA' });
                        createExplosion(pl.x, pl.y, '#e74c3c');
                        showNotification("BURNING!");
                    }

                    if (zone.type === 'MAGNET') {
                        // Pull Player towards center
                        const cx = zone.x + zone.w / 2;
                        const cy = zone.y + zone.h / 2;
                        const angle = Math.atan2(cy - pl.y, cx - pl.x);
                        pl.x += Math.cos(angle) * 2; // Strong pull
                        pl.y += Math.sin(angle) * 2;
                    }
                }
            }
        });

        // Biome Effects on Enemies (Always active, no immunity for them)
        if (zone.type === 'MAGNET') {
            const cx = zone.x + zone.w / 2;
            const cy = zone.y + zone.h / 2;
            enemies.forEach(e => {
                if (e._ghost) return; // the server moves it
                if (e.x > zone.x && e.x < zone.x + zone.w &&
                    e.y > zone.y && e.y < zone.y + zone.h) {
                    const angle = Math.atan2(cy - e.y, cx - e.x);
                    e.x += Math.cos(angle) * 3; // Enemies get pulled harder
                    e.y += Math.sin(angle) * 3;
                }
            });
        }
    });
    // On top of the biome hook's own (rubble, sludge, updraft) — assigning it
    // here threw those away every frame.
    _zonePlayers.forEach((pl, pi) => { pl.biomeSpeedMod = (pl.biomeSpeedMod ?? 1) * _zoneSpeed[pi]; });

    if (runState.isPlayerDying) {
        // Freeze player during death sequence
        runState.player.vx = 0;
        runState.player.vy = 0;
    } else if (runState.player.isDead) {
        // Downed (co-op revive marker): stay where you fell, as a downed P2
        // does — running update() walked the corpse away from its marker on
        // input (on the server too, for the host). Online, hold at the
        // server's position; reconciliation is off while dead.
        if (runState.isOnlineMode && runState.player._serverTargetX !== undefined) {
            runState.player.x = runState.player._serverTargetX;
            runState.player.y = runState.player._serverTargetY;
        }
    } else {
        runState.player.update();
    }
    // Player.draw + evil overlay relocated to the draw cluster
    // at the end of this function so the player renders ON TOP of enemies
    // (previous behavior: player drew first → enemies covered the player when
    // overlapping; new behavior: player always visible).

    // Evil Mode hero ability update (overlay draw moved to cluster)
    if (runState.isEvilMode && window.HERO_LOGIC && window.HERO_LOGIC[runState.player.type]) {
        const _hl = window.HERO_LOGIC[runState.player.type];
        if (_hl.update)      _hl.update(runState.player, deltaTime / 1000);
    }

    // Co-op / AI companion: update + draw P2
    if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2) {
        if (!runState.player2.isDead) {
            // Online guest: P2 is a ghost — skip local physics, position set by network
            if (!runState.player2._ghost) {
                runState.player2.update();
                // Distance enforcement — rubber band above 1800px (skip for online — server handles)
                if (!runState.isOnlineMode) {
                    const _sep = Math.hypot(runState.player2.x - runState.player.x, runState.player2.y - runState.player.y);
                    if (_sep > 1800) {
                        const _force = (_sep - 1800) * 0.06;
                        const _ang = Math.atan2(runState.player.y - runState.player2.y, runState.player.x - runState.player2.x);
                        runState.player2.x += Math.cos(_ang) * _force;
                        runState.player2.y += Math.sin(_ang) * _force;
                        const _ang2 = Math.atan2(runState.player2.y - runState.player.y, runState.player2.x - runState.player.x);
                        runState.player.x += Math.cos(_ang2) * _force * 0.3;
                        runState.player.y += Math.sin(_ang2) * _force * 0.3;
                    }
                }
            } else if (runState.player2._snapshotAt) {
                tickView(runState.player2);
                const _p2buf = runState.player2._snapBuf;
                if (_p2buf && _p2buf.length >= 2) {
                    // Past the newest snapshot → extrapolate (≤100 ms) instead of
                    // freezing the partner on a late packet.
                    const _p2rt = _onlineRenderTime();
                    const _p2pos = _p2rt > _p2buf[_p2buf.length - 1].t
                        ? _onlineExtrapolateBuf(_p2buf, _p2rt, 100)
                        : _onlineInterpBuf(_p2buf, _p2rt);
                    runState.player2.x = _p2pos.x; runState.player2.y = _p2pos.y;
                } else {
                    // Fallback: extrapolate from single snapshot until buffer fills
                    const _p2dt = Math.min((Date.now() - runState.player2._snapshotAt) / 1000 * 60, 8);
                    const _smx = runState.player2._smx || 0, _smy = runState.player2._smy || 0;
                    const _moveLen = Math.hypot(_smx, _smy);
                    const _speed = (runState.player2.stats?.speed || 4) * (runState.player2.speedMultiplier || 1);
                    if (_moveLen > 0) {
                        runState.player2.x = runState.player2._sx + (_smx / _moveLen) * _speed * _p2dt;
                        runState.player2.y = runState.player2._sy + (_smy / _moveLen) * _speed * _p2dt;
                    } else {
                        runState.player2.x = runState.player2._sx;
                        runState.player2.y = runState.player2._sy;
                    }
                }
            }
        }
        updateRevivalMarkers();
    }
    if (runState.isOnlineGuest) tickOwnView(runState.player);

    // Online: interpolate ghost entities between buffered snapshots; reconcile own player; flush input
    if (runState.isOnlineMode && runState.gameRunning && !runState.gamePaused) {
        // Interpolate ghost entities between buffered snapshots for smooth
        // rendering. Everything remote is shown at `_renderTime` (server time
        // minus the interpolation delay) — including the moment it appears: a
        // ghost whose first snapshot is still in the future at render time is
        // hidden (`_netHidden`) until render time reaches it. Before, a new
        // ghost was drawn at its newest position *extrapolated forward from
        // arrival*, i.e. ahead of everything else, then snapped back once a
        // second snapshot arrived — shots popped in well in front of the
        // shooter instead of leaving the muzzle.
        const _renderTime = _onlineRenderTime();
        enemies.forEach(e => {
            if (!e._ghost) return;
            const _buf = e._snapBuf;
            if (!_buf || !_buf.length) return;
            if (_renderTime < _buf[0].t) { e._netHidden = true; e.x = _buf[0].x; e.y = _buf[0].y; return; }
            e._netHidden = false;
            if (_renderTime > _buf[_buf.length - 1].t) {
                // Tier 1a — past last snapshot: extrapolate instead of clamping.
                // Keeps motion smooth across packet stalls; capped at 150 ms
                // ahead to bound the snap-back when the packet arrives. Uses
                // the buffered path (enemies ship no velocity).
                const _ep = _onlineExtrapolateBuf(_buf, _renderTime, 150);
                e.x = _ep.x; e.y = _ep.y;
            } else if (_buf.length >= 2) {
                const _ep = _onlineInterpBuf(_buf, _renderTime);
                e.x = _ep.x; e.y = _ep.y;
            }
        });
        projectiles.forEach(p => {
            if (!p._ghost) return;
            const _buf = p._snapBuf;
            if (!_buf || !_buf.length) return;
            if (_renderTime < _buf[0].t) { p._netHidden = true; p.x = _buf[0].x; p.y = _buf[0].y; return; }
            p._netHidden = false;
            const _last = _buf[_buf.length - 1];
            if (_buf.length >= 2 && _renderTime <= _last.t) {
                const _pp = _onlineInterpBuf(_buf, _renderTime);
                p.x = _pp.x; p.y = _pp.y;
            } else {
                // Past the newest snapshot (or only one so far): continue along
                // the shipped velocity. Tighter 80 ms cap for projectiles since
                // trajectory deviation reads worse on fast-moving objects.
                const _dt = Math.min(_renderTime - _last.t, 80) / (1000 / 60);
                p.x = _last.x + (p.velocity?.x || 0) * _dt;
                p.y = _last.y + (p.velocity?.y || 0) * _dt;
            }
            if (!p._netTwin) tickLook(p, p._mine ? runState.player : runState.player2);
        });
        // Drop orphan projectiles once render time has passed their last buffered
        // server position — they've finished their visible flight to impact.
        // A hidden echo of one of our own predicted shots takes its prediction
        // with it: the server says the shot is over (hit or expired).
        // Iterate backwards so splice's swap-with-last doesn't skip a slot.
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            if (!p || p._orphanAt === undefined) continue;
            const lastT = p._snapBuf && p._snapBuf.length ? p._snapBuf[p._snapBuf.length - 1].t : 0;
            if (_renderTime <= lastT) continue;
            const _twin = p._twin;
            projectiles.splice(i, 1);
            if (_twin) {
                const _ti = projectiles.indexOf(_twin);
                if (_ti >= 0) projectiles.splice(_ti, 1); // swap-remove: indices ≤ i stay valid
            }
        }

        // Own-player reconciliation. Trust client prediction whenever the
        // player has active input (running, dashing). Server speed now matches
        // client (sub-stepped Player.update) so drift during motion stays
        // within RTT jitter and there's nothing to correct anyway.
        //
        // The remaining visible jerk happened the moment the player STOPPED
        // moving: client stops at its predicted position, but the server keeps
        // applying the last received "move" input for ~RTT until the "stop"
        // arrives, so the next snapshot's server position is briefly overshot
        // past the client. Reconciling against that snapshot pulled the player
        // forward — perceived as a rubber-band on release of move keys.
        //
        // Solution: a post-move grace window that suspends reconciliation for
        // ~600 ms after stopping. Server has time to apply the stop input and
        // settle, so by the time we resume reconciliation the divergence is
        // tiny. Combined with a 30 px idle dead-zone, the rubber-band on stop
        // is invisible.
        if (runState.player) {
            if (runState.player.isDashing) runState.player._reconcileGrace = 18; // ~300 ms dash grace
            else if (runState.player._reconcileGrace > 0) runState.player._reconcileGrace--;

            const _mi  = runState.player.moveInput || { x: 0, y: 0 };
            const _isInputMoving = Math.abs(_mi.x) > 0.05 || Math.abs(_mi.y) > 0.05;
            if (runState.player._wasInputMoving && !_isInputMoving) {
                runState.player._postMoveGrace = 36; // ~600 ms — covers any plausible RTT
            } else if (runState.player._postMoveGrace > 0) {
                runState.player._postMoveGrace--;
            }
            runState.player._wasInputMoving = _isInputMoving;

            if (!runState.player.isDead && runState.player._serverTargetX !== undefined) {
                const _rdx = runState.player._serverTargetX - runState.player.x;
                const _rdy = runState.player._serverTargetY - runState.player.y;
                const _rd2 = _rdx * _rdx + _rdy * _rdy;
                if (_rd2 > 250000) {                      // > 500 px — true teleport (revive / boss arena reset): hard snap
                    runState.player.x = runState.player._serverTargetX;
                    runState.player.y = runState.player._serverTargetY;
                } else if (_rd2 > 90000) {                // 300–500 px — big desync: fast monotone catchup, no teleport
                    // Tier 1c — replaces the prior hard-snap at 300 px. Lerp
                    // factor scales with distance (cap 0.4) so big gaps still
                    // close quickly but visibly rather than instantly.
                    const _dist = Math.sqrt(_rd2);
                    const _k = Math.min(0.4, _dist / 800);
                    runState.player.x += _rdx * _k;
                    runState.player.y += _rdy * _k;
                } else if (!runState.player.isDashing && !runState.player._reconcileGrace
                        && !runState.player._postMoveGrace && !_isInputMoving
                        && _rd2 > 900) {                  // > 30 px idle dead-zone (was 4 px)
                    // Idle past grace, divergence beyond tolerance: gentle pull
                    runState.player.x += _rdx * 0.04;
                    runState.player.y += _rdy * 0.04;
                } else if (_isInputMoving && !runState.player.isDashing && !runState.player._reconcileGrace) {
                    // Moving: the server copy legitimately trails by ~one round
                    // trip of movement, so compare against it projected forward
                    // by our velocity × RTT and only correct what's left beyond
                    // 40 px. Without this, a divergence gained while moving
                    // (collision differences, a missed input) persisted for as
                    // long as input was held — with a drifting stick, forever.
                    const _px = runState.player._reconPrevX, _py = runState.player._reconPrevY;
                    if (_px !== undefined) {
                        const _rttFrames = ((window.networkManager?.latencyMs || 0) * 2 + 33) / (1000 / 60);
                        const _ex = runState.player._serverTargetX + (runState.player.x - _px) * _rttFrames - runState.player.x;
                        const _ey = runState.player._serverTargetY + (runState.player.y - _py) * _rttFrames - runState.player.y;
                        if (_ex * _ex + _ey * _ey > 1600) {
                            runState.player.x += _ex * 0.03;
                            runState.player.y += _ey * 0.03;
                        }
                    }
                }
                // Otherwise: trust client prediction.
            }
            runState.player._reconPrevX = runState.player.x;
            runState.player._reconPrevY = runState.player.y;
        }
        // Both clients send input every frame so the server has up-to-date state
        window.networkManager?.flushInput();
    }

    // Companions update via ECS system.
    updateCompanions(runState);

    // Memory Shards — ECS. floatOffset animation
    // is computed in drawMemoryShards (global per frame, not per slot), so
    // no per-tick update step is needed here.
    for (let index = runState.memoryShardCount - 1; index >= 0; index--) {
        const sx = runState.memoryShardX[index];
        const sy = runState.memoryShardY[index];
        const shardType = runState.memoryShardHeroType[index];
        const dist = Math.hypot(runState.player.x - sx, runState.player.y - sy);
        if (dist < runState.player.radius + MEMORYSHARD_RADIUS) {
            // Collect
            const color = getMemoryShardColor(runState, index);
            killMemoryShard(runState, index);
            showNotification("MEMORY RECOVERED!");
            createExplosion(sx, sy, color);

            // Save Memory
            if (!saveData.memories) saveData.memories = {};

            // Migration: Convert number to array if needed
            if (typeof saveData.memories[shardType] === 'number') {
                const count = saveData.memories[shardType];
                saveData.memories[shardType] = [];
                for (let i = 0; i < count; i++) saveData.memories[shardType].push(i);
            }

            if (!saveData.memories[shardType]) saveData.memories[shardType] = [];

            const unlockedIndices = saveData.memories[shardType];
            const allStories = MEMORY_STORIES[shardType] || [];
            const availableIndices = [];
            for (let i = 0; i < allStories.length; i++) {
                if (!unlockedIndices.includes(i)) availableIndices.push(i);
            }

            if (availableIndices.length > 0) {
                const newIndex = availableIndices[Math.floor(runState.rng() * availableIndices.length)];
                saveData.memories[shardType].push(newIndex);

                // Show Story Text
                const storyText = allStories[newIndex];
                showNotification(`MEMORY: "${storyText}"`);

                // Play Audio
                if (typeof audioManager !== 'undefined') {
                    audioManager.playVoice(shardType, newIndex);
                }
            } else {
                showNotification("MEMORY RECOVERED! (All collected)");
            }

            saveGame();

            // Secret Love shard — auto-reveal once all 50 regular Love shards are collected
            if (shardType === 'love' && typeof window.ECHOS_LOVE_SECRET !== 'undefined') {
                const collected = saveData.memories['love'] || [];
                const allFiftyCollected = collected.length >= 50 &&
                    Array.from({ length: 50 }, (_, i) => i).every(i => collected.includes(i));
                if (allFiftyCollected && !saveData.memories['love_secret_51']) {
                    saveData.memories['love_secret_51'] = true;
                    setTimeout(() => {
                        showNotification(`✦ REVELATION: "${window.ECHOS_LOVE_SECRET}"`);
                        if (typeof audioManager !== 'undefined') audioManager.playVoice('love', 50);
                    }, 3000);
                    saveGame();
                }
            }
        } else if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2._ghost && !runState.player2.isDead) {
            const distP2 = Math.hypot(runState.player2.x - sx, runState.player2.y - sy);
            if (distP2 < runState.player2.radius + MEMORYSHARD_RADIUS) {
                const color = getMemoryShardColor(runState, index);
                killMemoryShard(runState, index);
                showNotification("MEMORY RECOVERED!");
                createExplosion(sx, sy, color);

                if (!saveData.memories) saveData.memories = {};
                if (typeof saveData.memories[shardType] === 'number') {
                    const count = saveData.memories[shardType];
                    saveData.memories[shardType] = [];
                    for (let i = 0; i < count; i++) saveData.memories[shardType].push(i);
                }
                if (!saveData.memories[shardType]) saveData.memories[shardType] = [];
                const unlockedIndices = saveData.memories[shardType];
                const allStories = MEMORY_STORIES[shardType] || [];
                const availableIndices = [];
                for (let i = 0; i < allStories.length; i++) {
                    if (!unlockedIndices.includes(i)) availableIndices.push(i);
                }
                if (availableIndices.length > 0) {
                    const newIndex = availableIndices[Math.floor(runState.rng() * availableIndices.length)];
                    saveData.memories[shardType].push(newIndex);
                    const storyText = allStories[newIndex];
                    showNotification(`MEMORY: "${storyText}"`);
                    if (typeof audioManager !== 'undefined') audioManager.playVoice(shardType, newIndex);
                } else {
                    showNotification("MEMORY RECOVERED! (All collected)");
                }
                saveGame();
            }
        }
    }


    // Gold Drops — ECS. Pickup is plain
    // pickup-range collision (despite the legacy "Golden Magnet" comment, no
    // actual magnet pull). Reverse iter for killGoldDrop swap-with-last safety.
    // Who collects: P1 (local co-op shares P1's wallet); on the online server
    // each player has their own, so both pick up (the guest never got any).
    updateGoldDrops(runState);
    const _goldPickers = runState.perPlayerLoot ? hazardTargets() : [runState.player];
    for (let index = runState.goldDropCount - 1; index >= 0; index--) {
        const gx = runState.goldDropX[index];
        const gy = runState.goldDropY[index];
        const picker = _goldPickers.find(p => Math.hypot(p.x - gx, p.y - gy) < (p.pickupRange || (p.radius + 20)));
        if (picker) {
            const value = runState.goldDropValue[index];
            const amount = Math.floor(value * picker.goldMultiplier);
            if (picker.gainGold) picker.gainGold(amount);
            else picker.gold += amount;

            if (runState.isChaosShuffleMode) checkChaosEvent('GOLD', amount);
            if (runState.isTutorialMode) TutorialMode.onGold();
            runState.currentRunStats.moneyGained += amount;
            saveData.global.totalGold += value;
            if (typeof audioManager !== 'undefined') audioManager.play('pickup_gold');
            // Online: predicted — the server credits it (snapshot gold).
            if (runState.isOnlineMode) {
                if (!runState.predictedGold) runState.predictedGold = new Map();
                runState.predictedGold.set(runState.goldDropId[index], Date.now());
            }
            killGoldDrop(runState, index);
        }
    }

    // Card Drops — split / ECS. Reverse iter for
    // killCardDrop's swap-with-last safety.
    updateCardDrops(runState);
    for (let index = runState.cardDropCount - 1; index >= 0; index--) {
        const dx = runState.cardDropX[index];
        const dy = runState.cardDropY[index];
        const cardKey = runState.cardDropKey[index];
        const dist = Math.hypot(runState.player.x - dx, runState.player.y - dy);
        if (dist < runState.player.radius + CARDDROP_RADIUS) {
            const card = COLLECTOR_CARDS[cardKey];

            if (card && !saveData.collection.includes(cardKey)) {
                saveData.collection.push(cardKey);
                saveGame();

                // Show notification
                const notif = document.createElement('div');
                notif.className = 'achievement-popup'; // Reuse achievement style
                notif.style.borderColor = card.color;
                notif.innerHTML = `
                    <div style="font-size: 12px; color: #aaa;">NEW CARD FOUND!</div>
                    <div style="color: ${card.color}; font-weight: bold; font-size: 16px; margin: 5px 0;">${card.name}</div>
                    <div style="font-size: 12px;">${card.desc}</div>
                `;
                document.body.appendChild(notif);

                if (typeof audioManager !== 'undefined') {
                    audioManager.play('pickup_card');
                    audioManager.playHeroExclamation(runState.player.type, 'found');
                }

                // Trigger animation
                setTimeout(() => notif.classList.add('show'), 10);

                setTimeout(() => {
                    notif.classList.remove('show');
                    setTimeout(() => notif.remove(), 1000);
                }, 4000);
            }

            killCardDrop(runState, index);
        } else if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2._ghost && !runState.player2.isDead) {
            const distP2 = Math.hypot(runState.player2.x - dx, runState.player2.y - dy);
            if (distP2 < runState.player2.radius + CARDDROP_RADIUS) {
                const card = COLLECTOR_CARDS[cardKey];
                if (card && !saveData.collection.includes(cardKey)) {
                    saveData.collection.push(cardKey);
                    saveGame();
                    const notif = document.createElement('div');
                    notif.className = 'achievement-popup';
                    notif.style.borderColor = card.color;
                    notif.innerHTML = `
                        <div style="font-size: 12px; color: #aaa;">NEW CARD FOUND!</div>
                        <div style="color: ${card.color}; font-weight: bold; font-size: 16px; margin: 5px 0;">${card.name}</div>
                        <div style="font-size: 12px;">${card.desc}</div>
                    `;
                    document.body.appendChild(notif);
                    if (typeof audioManager !== 'undefined') {
                        audioManager.play('pickup_card');
                        audioManager.playHeroExclamation(runState.player2.type, 'found');
                    }
                    setTimeout(() => notif.classList.add('show'), 10);
                    setTimeout(() => { notif.classList.remove('show'); setTimeout(() => notif.remove(), 1000); }, 4000);
                }
                killCardDrop(runState, index);
            }
        }
    }

    // Holy Masks — ECS.
    updateHolyMasks(runState);
    for (let index = runState.holyMaskCount - 1; index >= 0; index--) {
        const mx = runState.holyMaskX[index];
        const my = runState.holyMaskY[index];
        const isTrueGolden = !!runState.holyMaskIsTrueGolden[index];
        const dist = Math.hypot(runState.player.x - mx, runState.player.y - my);
        // Online the True Golden Mask is the server's (a stat boost): it says
        // who got it (golden_mask event) — no local pickup.
        if (isTrueGolden && runState.isOnlineMode) continue;
        if (dist < runState.player.radius + HOLYMASK_RADIUS) {
            if (isTrueGolden) {
                applyTrueGoldenMask(runState.player);
                if (runState.lootListener) runState.lootListener('golden_mask', runState.player);
                showNotification("TRUE GOLDEN MASK! ALL STATS BOOSTED!");
                createExplosion(runState.player.x, runState.player.y, '#fff');
                if (typeof audioManager !== 'undefined') {
                    audioManager.play('pickup_mask');
                    audioManager.playHeroExclamation(runState.player.type, 'found');
                }
            } else {
                saveData[runState.player.type].level++;
                saveGame();
                if (typeof audioManager !== 'undefined') {
                    audioManager.play('pickup_mask');
                    audioManager.playHeroExclamation(runState.player.type, 'found');
                }
                showNotification("PERMANENT LEVEL UP!");
                createExplosion(runState.player.x, runState.player.y, '#f1c40f');
            }
            killHolyMask(runState, index);
        } else if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2._ghost && !runState.player2.isDead) {
            const distP2 = Math.hypot(runState.player2.x - mx, runState.player2.y - my);
            if (distP2 < runState.player2.radius + HOLYMASK_RADIUS) {
                if (isTrueGolden) {
                    applyTrueGoldenMask(runState.player2);
                    if (runState.lootListener) runState.lootListener('golden_mask', runState.player2);
                    showNotification("TRUE GOLDEN MASK! ALL STATS BOOSTED!");
                    createExplosion(runState.player2.x, runState.player2.y, '#fff');
                } else {
                    saveData[runState.player2.type].level++;
                    saveGame();
                    showNotification("PERMANENT LEVEL UP!");
                    createExplosion(runState.player2.x, runState.player2.y, '#f1c40f');
                }
                if (typeof audioManager !== 'undefined') {
                    audioManager.play('pickup_mask');
                    audioManager.playHeroExclamation(runState.player2.type, 'found');
                }
                killHolyMask(runState, index);
            }
        }
    }

    // Powerups: timers tick first, then a
    // reverse-iter pickup-collision pass. ECS slot allocation means killPowerUp
    // does swap-with-last, so the reverse iteration stays correct.
    updatePowerUps(runState);
    for (let index = runState.powerUpCount - 1; index >= 0; index--) {
        const px = runState.powerUpX[index];
        const py = runState.powerUpY[index];
        const ptype = getPowerUpType(runState, index);
        const dist = Math.hypot(runState.player.x - px, runState.player.y - py);
        if (dist < runState.player.radius + POWERUP_RADIUS) {
            if (ptype === 'HEAL') {
                runState.player.hp = Math.min(runState.player.hp + 30, runState.player.maxHp);
                if (runState.isChaosShuffleMode) checkChaosEvent('HEAL');
                createExplosion(runState.player.x, runState.player.y, '#2ecc71');
                if (typeof audioManager !== 'undefined') audioManager.play('pickup_heal');
            }
            else if (ptype === 'MAXHP') {
                runState.player.maxHp += 20; runState.player.hp += 20;
                createExplosion(runState.player.x, runState.player.y, '#e74c3c');
                if (typeof audioManager !== 'undefined') audioManager.play('pickup_maxhp');
            }
            else if (ptype === 'SPEED') {
                runState.player.buffs.speed = 600;
                createExplosion(runState.player.x, runState.player.y, '#f1c40f');
                if (typeof audioManager !== 'undefined') audioManager.play('pickup_speed');
            }
            else if (ptype === 'MULTI') {
                runState.player.buffs.multi = 600;
                createExplosion(runState.player.x, runState.player.y, '#3498db');
                if (typeof audioManager !== 'undefined') audioManager.play('pickup_multi');
            }
            else if (ptype === 'AUTOAIM') {
                if (runState.player.heroType === 'EARTH') {
                    // Earth Hero: Temporary Ram Damage Boost (frame-based, decays in Player.update)
                    if (!(runState.player.ramBoostFrames > 0)) {
                        runState.player._ramBoostBonus = 1.0;
                        runState.player.stats.ramDmgMult = (runState.player.stats.ramDmgMult || 1) + 1.0; // +100% Ram Damage
                    }
                    runState.player.ramBoostFrames = 600; // 10s @ 60fps
                    showNotification("RAM DAMAGE BOOST!");
                    createExplosion(runState.player.x, runState.player.y, '#e74c3c');
                } else {
                    runState.player.buffs.autoaim = 600;
                    createExplosion(runState.player.x, runState.player.y, '#9b59b6');
                }
                if (typeof audioManager !== 'undefined') audioManager.play('pickup_autoaim');
            }
            // Online this pickup is a prediction (instant buff); the server
            // decides — note it so the next snapshots don't re-show it.
            if (runState.isOnlineMode) {
                if (!runState.predictedPickups) runState.predictedPickups = new Map();
                runState.predictedPickups.set(runState.powerUpId[index], { type: ptype, at: Date.now() });
            }
            killPowerUp(runState, index);
        } else if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2._ghost && !runState.player2.isDead) {
            // Co-op: P2 collects power-ups
            const distP2 = Math.hypot(runState.player2.x - px, runState.player2.y - py);
            if (distP2 < runState.player2.radius + POWERUP_RADIUS) {
                if (ptype === 'HEAL') { runState.player2.hp = Math.min(runState.player2.hp + 30, runState.player2.maxHp); createExplosion(runState.player2.x, runState.player2.y, '#2ecc71'); }
                else if (ptype === 'MAXHP') { runState.player2.maxHp += 20; runState.player2.hp += 20; }
                else if (ptype === 'SPEED') { runState.player2.buffs.speed = 600; }
                else if (ptype === 'MULTI') { runState.player2.buffs.multi = 600; }
                else if (ptype === 'AUTOAIM') { runState.player2.buffs.autoaim = 600; }
                killPowerUp(runState, index);
            } else if (runState.powerUpTimer[index] <= 0) killPowerUp(runState, index);
        } else if (runState.powerUpTimer[index] <= 0) killPowerUp(runState, index);
    }

    for (let index = projectiles.length - 1; index >= 0; index--) {
        const proj = projectiles[index];
        if (!_isHitStopped && !proj._ghost) proj.update();
        // Ghost (server-driven) projectiles are authoritative on the host. Their
        // lifetime is owned by the snapshot rebuild + orphan-splice loop above; the
        // server arena is flat, so running local life / arena-obstacle / arena-bounds
        // kills here would clip them early at client-only obstacles. Render only.
        if (proj._ghost) continue;
        if (proj.dead || (proj.life !== null && proj.life <= 0)) {
            Projectile.release(proj);
            projectiles.splice(index, 1);
            continue;
        }

        // --- PVP LOGIC ---
        // Check collision against AI Players (Avoiding Self-Damage)
        if (typeof window.additionalPlayers !== 'undefined' && window.additionalPlayers.length > 0 && !proj.isEnemy) {
            window.additionalPlayers.forEach(p2 => {
                // Avoid self-damage 
                if (proj.owner === p2) return;

                if (Math.hypot(p2.x - proj.x, p2.y - proj.y) < p2.radius + proj.radius) {
                    p2.hp -= proj.damage;
                    tookHit(p2, proj.damage);
                    floatingTexts.push(FloatingText.acquire(p2.x, p2.y - 40, proj.damage.toFixed(0), "#ff0000", 25));
                    proj.dead = true; // Mark dead
                    createExplosion(proj.x, proj.y, proj.color);
                    if (p2.hp <= 0) {
                        if (typeof runState.isEvilMode !== 'undefined' && runState.isEvilMode) {
                            // Evil Mode: mark dead so checkWaveEnd() sees it — don't splice yet
                            p2.isDead = true;
                            createExplosion(p2.x, p2.y, '#fff');
                        } else {
                            const idx = window.additionalPlayers.indexOf(p2);
                            if (idx > -1) window.additionalPlayers.splice(idx, 1);
                            createExplosion(p2.x, p2.y, '#fff');
                            showNotification("OPPONENT KO!");

                            if (runState.isVersusMode && window.additionalPlayers.length === 0) {
                                audioManager.playHeroExclamation(runState.player.type, 'boss_win');
                                runState.versusWinTimer = VERSUS_WIN_FRAMES;
                            } else if (!runState.isVersusMode && runState.bossActive && window.additionalPlayers.length === 0) {
                                // Story Mode Duel Victory
                                runState.bossActive = false;
                                runState.bossDeathTimer = GAMEPLAY.BOSS_DEATH_FRAMES; // 3 seconds for dramatic effect
                                triggerHitStop(GAMEPLAY.HITSTOP_BOSS_KILL); // Boss-kill freeze

                                // Clear any remaining enemies/projectiles
                                enemies.forEach(e => createExplosion(e.x, e.y, '#fff'));
                                enemies.length = 0;
                                projectiles.length = 0;
                            }
                        }
                    }
                }
            });

            // Also check collision against Main Player (Player 1) if owner is not Player 1
            if (proj.owner && proj.owner !== runState.player) {
                const p1 = runState.player;
                if (Math.hypot(p1.x - proj.x, p1.y - proj.y) < p1.radius + proj.radius) {
                    p1.takeDamage(proj.damage); // Use standard take damage
                    proj.dead = true;
                    createExplosion(proj.x, proj.y, proj.color);
                }
            }

            if (proj.dead) {
                Projectile.release(proj);
                projectiles.splice(index, 1);
                continue;
            }
        }

        // 2P Versus PvP: projectile hits between P1 and P2
        if (runState.isVersusMode && runState.isCoopMode && runState.player2 && !runState.player2.isDead && !proj.isEnemy) {
            if (proj.owner === runState.player) {
                // P1 projectile → P2. Online the opponent is a ghost: the
                // shot ends on it here, the server deals the damage / KO.
                if (Math.hypot(runState.player2.x - proj.x, runState.player2.y - proj.y) < runState.player2.radius + proj.radius) {
                    proj.dead = true;
                    createExplosion(proj.x, proj.y, proj.color);
                    if (!runState.player2._ghost) {
                        const dmg = proj.damage * (1 - runState.player2.damageReduction);
                        runState.player2.hp -= dmg;
                        tookHit(runState.player2, dmg);
                        floatingTexts.push(FloatingText.acquire(runState.player2.x, runState.player2.y - 40, Math.ceil(dmg), "#ff4444", 25));
                        if (runState.player2.hp <= 0) _player2Fell();
                    }
                }
            } else if (proj.owner === runState.player2 && !runState.player.isInvincible) {
                // P2 projectile → P1
                if (Math.hypot(runState.player.x - proj.x, runState.player.y - proj.y) < runState.player.radius + proj.radius) {
                    runState.player.takeDamage(proj.damage);
                    proj.dead = true;
                    createExplosion(proj.x, proj.y, proj.color);
                }
            }
            if (proj.dead) { Projectile.release(proj); projectiles.splice(index, 1); continue; }
        }

        // A player's field that stands still (Miasma, frost zone, the CRESCENDO
        // ring) is no shot: a wall or the arena's edge inside it does not end it.
        const isField = !proj.isEnemy && proj.velocity.x === 0 && proj.velocity.y === 0;
        if (!isField && arena.checkCollision(proj.x, proj.y, proj.radius)) {
            if (proj.isExplosive) {
                const _cands = queryEnemiesNear(proj.x, proj.y, 100);
                for (let _ci = 0; _ci < _cands.length; _ci++) {
                    const e = _cands[_ci];
                    if (Math.hypot(e.x - proj.x, e.y - proj.y) < 100) {
                        e.hp -= proj.damage;
                        runState.currentRunStats.damageDealt += proj.damage; // Track Damage
                        saveData.global.totalDamage += proj.damage;
                        bumpDamageSource('projectile', proj.damage);
                    }
                }
                createExplosion(proj.x, proj.y, '#e67e22');
            }
            Projectile.release(proj);
            projectiles.splice(index, 1);
            continue;
        }
        if (proj.x < 0 || proj.x > arena.width || proj.y < 0 || proj.y > arena.height) {
            Projectile.release(proj);
            projectiles.splice(index, 1);
        }
    }

    // Melee swipes: split update + PvP collision from draw.
    for (let index = meleeAttacks.length - 1; index >= 0; index--) {
        const att = meleeAttacks[index];
        att.update();

        // PvP Collision: P1 vs P2 (AI)
        if (att.owner === runState.player && typeof window.additionalPlayers !== 'undefined') {
            window.additionalPlayers.forEach(p2 => {
                const pid = p2.id || 'P2';
                if (att.hitList.includes(pid)) return;
                if (Math.hypot(p2.x - att.x, p2.y - att.y) < att.radius + p2.radius) {
                    const angleTo = Math.atan2(p2.y - att.y, p2.x - att.x);
                    let diff = angleTo - att.angle;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    if (Math.abs(diff) < Math.PI / 3) {
                        if (p2.hp > 0) {
                            p2.hp -= att.damage;
                            tookHit(p2, att.damage);
                            att.hitList.push(pid);
                            createExplosion(p2.x, p2.y, att.color);
                            floatingTexts.push(FloatingText.acquire(p2.x, p2.y - 40, att.damage.toFixed(0), "#ff0000", 25));
                            if (p2.hp <= 0) {
                                if (typeof runState.isEvilMode !== 'undefined' && runState.isEvilMode) {
                                    // Evil Mode: mark dead so checkWaveEnd() sees it — don't splice yet
                                    p2.isDead = true;
                                    createExplosion(p2.x, p2.y, '#fff');
                                } else {
                                    const idx = window.additionalPlayers.indexOf(p2);
                                    if (idx > -1) window.additionalPlayers.splice(idx, 1);
                                    createExplosion(p2.x, p2.y, '#fff');
                                    showNotification("OPPONENT KO!");

                                    if (runState.isVersusMode && window.additionalPlayers.length === 0) {
                                        audioManager.playHeroExclamation(runState.player.type, 'boss_win');
                                        runState.versusWinTimer = VERSUS_WIN_FRAMES;
                                    } else if (!runState.isVersusMode && runState.bossActive && window.additionalPlayers.length === 0) {
                                        runState.bossActive = false;
                                        runState.bossDeathTimer = GAMEPLAY.BOSS_DEATH_FRAMES;
                                        triggerHitStop(GAMEPLAY.HITSTOP_BOSS_KILL); // Boss-kill freeze
                                        enemies.forEach(e => createExplosion(e.x, e.y, '#fff'));
                                        enemies.length = 0;
                                        projectiles.length = 0;
                                    }
                                }
                            }
                        }
                    }
                }
            });
        }

        // 2P Versus: P1 melee → P2
        if (runState.isVersusMode && runState.isCoopMode && runState.player2 && !runState.player2.isDead && att.owner === runState.player) {
            const pid = 'PLAYER_2';
            if (!att.hitList.includes(pid) && Math.hypot(runState.player2.x - att.x, runState.player2.y - att.y) < att.radius + runState.player2.radius) {
                const angleTo = Math.atan2(runState.player2.y - att.y, runState.player2.x - att.x);
                let diff = angleTo - att.angle;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                if (Math.abs(diff) < Math.PI / 3) {
                    att.hitList.push(pid);
                    createExplosion(runState.player2.x, runState.player2.y, att.color);
                    if (!runState.player2._ghost) { // online: the server deals it
                        const dmg = att.damage * (1 - runState.player2.damageReduction);
                        runState.player2.hp -= dmg;
                        tookHit(runState.player2, dmg);
                        floatingTexts.push(FloatingText.acquire(runState.player2.x, runState.player2.y - 40, Math.ceil(dmg), "#ff4444", 25));
                        if (runState.player2.hp <= 0) _player2Fell();
                    }
                }
            }
        }

        // PvP Collision: P2 (AI or 2P-Versus) vs P1
        if (att.owner && att.owner !== runState.player && !att.hitList.includes('PLAYER')) {
            if (Math.hypot(runState.player.x - att.x, runState.player.y - att.y) < att.radius + runState.player.radius) {
                const angleTo = Math.atan2(runState.player.y - att.y, runState.player.x - att.x);
                let diff = angleTo - att.angle;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                if (Math.abs(diff) < Math.PI / 3) {
                    if (!runState.player.isInvincible && runState.player.hp > 0) {
                        runState.player.takeDamage(att.damage);
                        att.hitList.push('PLAYER');
                        createExplosion(runState.player.x, runState.player.y, att.color);
                    }
                }
            }
        }

        if (att.life <= 0) { MeleeSwipe.release(att); meleeAttacks.splice(index, 1); }
    }

    // Camera-bounds culling. Skip draw for off-screen particles +
    // floating text; skip update entirely when far outside (≥2× margin),
    // because those particles will never return into view.
    const _cullMargin   = 64;
    const _cullFarMargin = _cullMargin * 2;
    const _camL = arena.camera.x - _cullMargin;
    const _camT = arena.camera.y - _cullMargin;
    const _camR = arena.camera.x + arena.camera.width  + _cullMargin;
    const _camB = arena.camera.y + arena.camera.height + _cullMargin;
    const _camLFar = arena.camera.x - _cullFarMargin;
    const _camTFar = arena.camera.y - _cullFarMargin;
    const _camRFar = arena.camera.x + arena.camera.width  + _cullFarMargin;
    const _camBFar = arena.camera.y + arena.camera.height + _cullFarMargin;

    // Particles split into update+cull pass + draw pass.
    // The far-offscreen cull (≥2× margin) releases immediately because those
    // particles will never re-enter the camera. The on-screen draw check is
    // recomputed in the draw pass since `part.x/y` may have shifted in update.
    // ECS particle tick. Far-offscreen cull first (slots will
    // never re-enter camera bounds), then physics step + alpha decay via
    // updateParticles which handles kill-on-zero-alpha internally.
    for (let index = runState.particleCount - 1; index >= 0; index--) {
        const px = runState.particleX[index];
        const py = runState.particleY[index];
        if (px < _camLFar || px > _camRFar || py < _camTFar || py > _camBFar) {
            killParticle(runState, index);
        }
    }
    updateParticles(runState);

    // ECS floating-text tick. Cap is enforced at spawn time
    // (spawnFloatingText returns -1 when at MAX). Far-offscreen cull first
    // then physics step + life decay via updateFloatingTexts (which handles
    // kill-on-zero-life internally).
    for (let index = runState.floatingTextCount - 1; index >= 0; index--) {
        const fx = runState.floatingTextX[index];
        const fy = runState.floatingTextY[index];
        if (fx < _camLFar || fx > _camRFar || fy < _camTFar || fy > _camBFar) {
            killFloatingText(runState, index);
        }
    }
    updateFloatingTexts(runState);

    // Versus AI: update pass only. Draws moved to the draw
    // cluster so AI players + HP bars render on top of all entities.
    if (typeof window.additionalPlayers !== 'undefined') {
        window.additionalPlayers.forEach(p2 => {
            if (p2.controller) {
                p2.update();
            }
        });
    }

    if (!_isHitStopped) updateStatusEffects();

    // Lift enemy-projectile vs player(s) collision OUT of the
    // per-enemy inner sweep. Each enemy projectile collides with the
    // player exactly once regardless of how many enemies are on screen,
    // so this branch is independent of the enemies array. Running it
    // here trims the inner sweep's responsibilities to friendly
    // projectile → enemy hits, which CAN exploit spatial locality.
    for (let _pi = projectiles.length - 1; _pi >= 0; _pi--) {
        const _proj = projectiles[_pi];
        if (!_proj.isEnemy) continue;
        const _pDist = Math.hypot(_proj.x - runState.player.x, _proj.y - runState.player.y);
        if (_pDist < runState.player.radius + _proj.radius) {
            const _bonuses = getCollectionBonuses(_proj.shooterType, runState.player);

            if (_proj.shooterType === 'SHOOTER' && _bonuses.specials.includes('SHOOTER_DODGE') && runState.rng() < 0.15) {
                floatingTexts.push(FloatingText.acquire(runState.player.x, runState.player.y - 40, "DODGE", "#f1c40f", 20));
                Projectile.release(_proj);
                projectiles.splice(_pi, 1);
                continue;
            }

            if (_proj.shooterType === 'TOXIC' && _bonuses.specials.includes('TOXIC_IMMUNE')) {
                continue;
            }

            const _finalDmg = _proj.damage * _bonuses.defenseMult;
            const _dmgTaken = _finalDmg * (1 - runState.player.damageReduction);

            if (!runState.player.isInvincible && !evades(runState.player, _dmgTaken)) {
                runState.player.hp -= _dmgTaken;
                tookHit(runState.player, _dmgTaken);
                recordPlayerDamage(runState.player, _proj.shooterType || 'PROJECTILE', _dmgTaken);
                audioManager.play('damage');
                floatingTexts.push(FloatingText.acquire(runState.player.x, runState.player.y - 20, Math.ceil(_dmgTaken), '#e74c3c', 20));
                runState.currentRunStats.damageTaken += _dmgTaken;
                runState.player.resetCombo();
                triggerImpact(3.5, 10, 0.28, 0.55, 180);

                if (runState.player.heroType === 'EARTH' && runState.player.momentum > 0) {
                    runState.player.momentum = Math.max(0, runState.player.momentum - 30);
                }
            }

            createExplosion(runState.player.x, runState.player.y, _proj.color);
            Projectile.release(_proj);
            projectiles.splice(_pi, 1);

            if (runState.player.transformActive) {
                _endForm(runState.player);
                showNotification("FORM BROKEN!");
            }
        } else if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2.isDead && !runState.player2.isInvincible) {
            const _pDistP2 = Math.hypot(_proj.x - runState.player2.x, _proj.y - runState.player2.y);
            if (_pDistP2 < runState.player2.radius + _proj.radius) {
                const _p2Dmg = _proj.damage * (1 - runState.player2.damageReduction);
                if (!evades(runState.player2, _p2Dmg)) {
                    runState.player2.hp -= _p2Dmg;
                    tookHit(runState.player2, _p2Dmg);
                    floatingTexts.push(FloatingText.acquire(runState.player2.x, runState.player2.y - 20, Math.ceil(_p2Dmg), '#e74c3c', 20));
                }
                createExplosion(runState.player2.x, runState.player2.y, _proj.color);
                Projectile.release(_proj);
                projectiles.splice(_pi, 1);
                // Online the partner's form is the server's to end
                if (runState.player2.transformActive && !runState.player2._ghost) _endForm(runState.player2);
                if (runState.player2.hp <= 0) _player2Fell();
            }
        }
    }

    // Build broad-phase indices for this frame. Enemies hash
    // serves AOE-radius scans + per-enemy projectile queries below;
    // projectiles hash serves the per-enemy collision sweep that was
    // O(N×M) before inversion. Both honour _SPATIAL_HASH_MIN: when
    // entity counts are low, the rebuild + map overhead exceeds the
    // savings, so the per-frame _*HashActive flag flips off and the
    // queryEnemiesNear / queryProjectilesNear helpers linear-scan.
    _enemyHashActive = !!_enemySpatialHash && enemies.length >= _SPATIAL_HASH_MIN;
    _projectileHashActive = !!_projectileSpatialHash && projectiles.length >= _SPATIAL_HASH_MIN;
    if (_enemyHashActive) _enemySpatialHash.rebuild(enemies);
    if (_projectileHashActive) _projectileSpatialHash.rebuild(projectiles);

    // Time the enemy update + draw + collision phase.
    // Wave 30+ profile feeds the decision whether a Web Worker AI
    // pass is worth the rewrite.
    const _enemiesT0 = performance.now();
    for (let eIndex = enemies.length - 1; eIndex >= 0; eIndex--) {
        const enemy = enemies[eIndex];
        if (enemy.dead) { enemies.splice(eIndex, 1); continue; }

        // Biome-zone collision cache. AABB iteration is the hottest
        // zone cost (200 enemies × ~10 zones = 2k checks/frame). Refresh
        // the cached speed mod every 4 frames, or whenever LAVA DPS could
        // fire (frame % 60 === 0). Enemies move ~3–5 px/frame and zones
        // are 200–800 px wide, so staleness is invisible.
        if (enemy._zoneRefreshAt === undefined || runState.frame >= enemy._zoneRefreshAt || runState.frame % 60 === 0) {
            let enemySpeedMod = 1;
            arena.biomeZones.forEach(zone => {
                if (enemy.x > zone.x && enemy.x < zone.x + zone.w &&
                    enemy.y > zone.y && enemy.y < zone.y + zone.h) {

                    if (zone.type === 'MUD') enemySpeedMod = 0.5;
                    if (zone.type === 'ICE') enemySpeedMod = 1.3;
                    if (zone.type === 'WATER') enemySpeedMod = 0.7;

                    if (zone.type === 'LAVA' && runState.frame % 60 === 0) {
                        if (!enemy._ghost) enemy.hp -= 5;
                        createExplosion(enemy.x, enemy.y, '#e74c3c');
                    }
                }
            });
            enemy.biomeSpeedMod = enemySpeedMod;
            enemy._zoneRefreshAt = runState.frame + 4;
        }


        if (!_isHitStopped && !enemy._ghost) updateEnemy(enemy);
        // enemy.draw + hit-flash overlay moved to dedicated draw pass after
        // this loop. The hit-flash decrement stays here since
        // it's state mutation; the visual is drawn below at the new flash value.
        if (enemy._ghost && enemy._hitFlash > 0) enemy._hitFlash--;
        // Online ghosts are server-owned: local contact / melee may still show
        // feedback, but must not push or kill them — the next snapshot snaps a
        // pushed ghost back (visible jitter), and the server confirms deaths.
        const _ownsEnemy = !enemy._ghost;
        const dist = Math.hypot(runState.player.x - enemy.x, runState.player.y - enemy.y);

        if (dist - enemy.radius - runState.player.radius < 0 && !runState.player.isDashing) {
            // Invincibility Check
            if (runState.player.invincibleTimer > 0) {
                _touchInvincible(runState.player, enemy, _ownsEnemy);
                continue; // Skip damage
            }

            // Earth Hero Max Momentum Invulnerability (Ramming)
            if (runState.player.heroType === 'EARTH' && runState.player.momentum >= runState.player.maxMomentum * 0.95) {
                // Bounce enemy away
                const angle = Math.atan2(enemy.y - runState.player.y, enemy.x - runState.player.x);
                if (_ownsEnemy && !(enemy instanceof Boss)) {
                    enemy.x += Math.cos(angle) * 50;
                    enemy.y += Math.sin(angle) * 50;
                }
                createExplosion(runState.player.x, runState.player.y, '#8d6e63');
                continue; // No damage taken
            }

            // Void Hero Realm Shift (Phasing)
            if (runState.player.type === 'void' && runState.player.inRealmShift) {
                continue; // No collision damage
            }

            let dmgTaken = touchDamage(enemy) * (1 - runState.player.damageReduction);

            // Speedster Explosion
            if (enemy.subType === 'SPEEDSTER') {
                let speedsterDmg = 20;
                const bonuses = getCollectionBonuses('SPEEDSTER', runState.player);
                speedsterDmg *= bonuses.defenseMult;

                dmgTaken = speedsterDmg * (1 - runState.player.damageReduction);
                createExplosion(runState.player.x, runState.player.y, '#e74c3c');
                if (_ownsEnemy) enemy.hp = 0; // Suicide
            }

            _thornmail(runState.player, enemy, _ownsEnemy);

            if (!runState.player.isInvincible) {
                // Hook: Custom pre-damage check (for Shields etc)
                let damagePrevented = false;
                if (runState.player.customOnDamage) {
                    damagePrevented = runState.player.customOnDamage(dmgTaken);
                }
                damagePrevented ||= evades(runState.player, dmgTaken);

                if (!damagePrevented) {
                    runState.player.hp -= dmgTaken;
                    tookHit(runState.player, dmgTaken);
                    recordPlayerDamage(runState.player, enemy.subType || 'ENEMY', dmgTaken);
                    audioManager.play('damage');
                    if (runState.isChaosShuffleMode) checkChaosEvent('HIT');
                    floatingTexts.push(FloatingText.acquire(runState.player.x, runState.player.y - 20, Math.ceil(dmgTaken), "#e74c3c", 20));
                    runState.currentRunStats.damageTaken += dmgTaken; // Track Damage
                    runState.player.resetCombo(); // Reset Combo on Damage
                    // Player hit by enemy body — medium jolt
                    triggerImpact(4, 10, 0.30, 0.55, 200);
                }
            }
            createExplosion(runState.player.x, runState.player.y, '#5e3939');

            if (_touchEndsForm(runState.player)) {
                _endForm(runState.player);
                showNotification("FORM BROKEN!");
            }

            const angle = Math.atan2(enemy.y - runState.player.y, enemy.x - runState.player.x);
            if (_ownsEnemy && !(enemy instanceof Boss)) { enemy.x += Math.cos(angle) * 20; enemy.y += Math.sin(angle) * 20; }
        }

        // Co-op: P2 enemy body contact damage. Skipped for the online partner
        // ghost — its own client + the server own its HP / death state.
        if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2._ghost && !runState.player2.isDead && !runState.player2.isInvincible) {
            const distP2 = Math.hypot(runState.player2.x - enemy.x, runState.player2.y - enemy.y);
            if (distP2 - enemy.radius - runState.player2.radius < 0 && !runState.player2.isDashing && runState.player2.invincibleTimer > 0) {
                _touchInvincible(runState.player2, enemy, _ownsEnemy);
            } else if (distP2 - enemy.radius - runState.player2.radius < 0 && !runState.player2.isDashing && !runState.player2.inRealmShift) {
                let p2Dmg = touchDamage(enemy) * (1 - runState.player2.damageReduction);
                if (enemy.subType === 'SPEEDSTER') { p2Dmg = 20 * (1 - runState.player2.damageReduction); enemy.hp = 0; }
                _thornmail(runState.player2, enemy, _ownsEnemy);
                if (!runState.player2.customOnDamage?.(p2Dmg) && !evades(runState.player2, p2Dmg)) {
                    runState.player2.hp -= p2Dmg;
                    tookHit(runState.player2, p2Dmg);
                    floatingTexts.push(FloatingText.acquire(runState.player2.x, runState.player2.y - 20, Math.ceil(p2Dmg), '#e74c3c', 20));
                }
                if (_touchEndsForm(runState.player2)) _endForm(runState.player2);
                const a2 = Math.atan2(enemy.y - runState.player2.y, enemy.x - runState.player2.x);
                if (!(enemy instanceof Boss)) { enemy.x += Math.cos(a2) * 20; enemy.y += Math.sin(a2) * 20; }
                // P2 death in co-op
                if (runState.player2.hp <= 0) _player2Fell();
            }
        }

        // Per-enemy projectile collision. Iterates only the
        // spatial-hash candidates near this enemy (~3–10 at wave 30+)
        // instead of the full projectiles array (N×M → N×k). Enemy
        // projectiles vs player were lifted into the pre-pass above
        // and are skipped here. pIndex is resolved lazily via
        // projectiles.indexOf only when a splice is needed.
        const _qR = (enemy.radius || 30) + 60;
        const _projCandsRaw = queryProjectilesNear(enemy.x, enemy.y, _qR);
        // Snapshot into a stable array: the low-N fallback returns the live
        // `projectiles` sentinel directly, so a mid-loop swap-with-last splice
        // would shift the underlying array and make forward iteration skip the
        // element pulled into the current slot. The hash path already returns a
        // private array; this makes both paths behave identically. Iteration
        // order is preserved (RNG-consumption order unchanged).
        const _projCands = [];
        for (let _k = 0; _k < _projCandsRaw.length; _k++) _projCands.push(_projCandsRaw[_k]);
        for (let _ci = 0; _ci < _projCands.length; _ci++) {
            const proj = _projCands[_ci];
            if (!proj || proj.isEnemy) continue;

            const pDist = Math.hypot(proj.x - enemy.x, proj.y - enemy.y);
            if (pDist - enemy.radius - proj.radius >= 0) continue;

            // Ghost enemies on the guest side: consume the projectile
            // for visual feedback but skip authoritative damage/flash. Only
            // locally-predicted shots are consumed — server-owned ghost shots
            // vanish when a snapshot drops them (the orphan pass lets them
            // finish their rendered flight); consuming one here made the next
            // snapshot re-create it mid-flight.
            if (enemy._ghost) {
                if (!proj._ghost && (!proj.pierce || proj.pierce <= 0)) {
                    const _gIdx = projectiles.indexOf(proj);
                    if (_gIdx >= 0) { Projectile.release(proj); projectiles.splice(_gIdx, 1); }
                }
                continue;
            }

            // DLC projectile hook — STOP suppresses default damage.
            if (proj.onHit) {
                const result = proj.onHit(enemy);
                if (result === 'STOP') {
                    if (proj.life <= 0) {
                        const _hIdx = projectiles.indexOf(proj);
                        if (_hIdx >= 0) { Projectile.release(proj); projectiles.splice(_hIdx, 1); }
                    }
                    continue;
                }
            }

            // Boss immunity check
            if (enemy instanceof Boss && enemy.immune) {
                floatingTexts.push(FloatingText.acquire(enemy.x, enemy.y - 40, "IMMUNE", "#fff", 20));
                const _bIdx = projectiles.indexOf(proj);
                if (_bIdx >= 0) { Projectile.release(proj); projectiles.splice(_bIdx, 1); }
                continue;
            }

            let finalDamage = proj.damage;

            // The shooting player's cards (online: each player brings their
            // own) and crit stats. Non-player owners (summons, shadows) count as P1.
            const _shooter = (proj.owner && typeof proj.owner.critChance === 'number') ? proj.owner : runState.player;
            const bonuses = getCollectionBonuses(enemy.subType, _shooter);
            if (enemy instanceof Boss) {
                const bossBonuses = getCollectionBonuses('BOSS', _shooter);
                bonuses.damageMult += (bossBonuses.damageMult - 1);

                if (enemy.type === 'TANK' && enemy.phase === 2) {
                    bonuses.damageMult *= 1.5;
                }
            }

            finalDamage *= bonuses.damageMult;

            let isCrit = proj.isCrit;
            if (!isCrit && runState.rng() < (_shooter.critChance + bonuses.critChance)) {
                isCrit = true;
                finalDamage *= _shooter.critMultiplier;
            }

            if (enemy.subType === 'SHIELDER' && bonuses.specials.includes('SHIELD_PIERCE')) {
                finalDamage *= 1.5;
            }

            if (proj.isWildfire) {
                finalDamage += 10;
                createExplosion(enemy.x, enemy.y, '#e67e22');
            }

            if (proj.isCryo) {
                enemy.frozenTimer = 60;
                floatingTexts.push(FloatingText.acquire(enemy.x, enemy.y - 40, "FROZEN", "#aaddff", 16));
            }

            if (_shooter.type === 'fire') finalDamage *= fireMult(enemy);

            const _hpBefore = enemy.hp;
            enemy.hp -= finalDamage;
            finalDamage = dealt(enemy, _hpBefore, finalDamage);
            enemy.hitFlashTimer = 6;
            audioManager.play('enemy_damage');
            if (enemy.hp <= 0 && _hpBefore > 0) {
                enemy.lastHitBy = 'PROJECTILE';
                enemy.killer = proj.owner || runState.player;
            }

            triggerImpact(isCrit ? 3.5 : 2, isCrit ? 8 : 5,
                          isCrit ? 0.15 : 0.08, isCrit ? 0.25 : 0.12,
                          isCrit ? 120 : 80);
            if (isCrit) triggerHitStop(GAMEPLAY.HITSTOP_CRIT_SHOT);

            floatingTexts.push(FloatingText.acquire(
                enemy.x,
                enemy.y - 20,
                Math.floor(finalDamage) + (isCrit ? '!' : ''),
                isCrit ? '#f1c40f' : '#fff',
                isCrit ? 30 : 16
            ));

            runState.currentRunStats.damageDealt += finalDamage;
            saveData.global.totalDamage += finalDamage;
            bumpDamageSource('projectile', finalDamage);
            createExplosion(enemy.x, enemy.y, proj.color);
            if (proj.isExplosive) {
                triggerImpact(4.5, 12, 0.22, 0.55, 220);
                const _splashCands = queryEnemiesNear(proj.x, proj.y, 100);
                for (let _si = 0; _si < _splashCands.length; _si++) {
                    const nearby = _splashCands[_si];
                    if (Math.hypot(nearby.x - proj.x, nearby.y - proj.y) < 100) {
                        const _nearBefore = nearby.hp;
                        nearby.hp -= proj.damage;
                        if (nearby.hp <= 0 && _nearBefore > 0) {
                            nearby.lastHitBy = 'PROJECTILE';
                            nearby.killer = proj.owner || runState.player;
                        }

                        floatingTexts.push(FloatingText.acquire(nearby.x, nearby.y - 20, Math.floor(proj.damage), '#e67e22', 16));

                        runState.currentRunStats.damageDealt += proj.damage;
                        saveData.global.totalDamage += proj.damage;
                        bumpDamageSource('projectile', proj.damage);
                    }
                }
                const _eIdx = projectiles.indexOf(proj);
                if (_eIdx >= 0) { Projectile.release(proj); projectiles.splice(_eIdx, 1); }
            } else {
                // Phase 3h.2 — snapshot proj fields BEFORE the splice below.
                // The non-explosive branch may splice (swap-with-last on the
                // ECS pool zeroes the slot's typed-array fields), so reading
                // `proj.x` / `proj.knockback` afterwards in the knockback
                // block would return 0. Renderer-side this was masked because
                // visual feedback is per-frame; server-side parity caught it.
                const _proj_x = proj.x, _proj_y = proj.y, _proj_kb = proj.knockback;
                if (proj.pierce > 0) {
                    proj.pierce--;
                } else {
                    const _nIdx = projectiles.indexOf(proj);
                    if (_nIdx >= 0) { Projectile.release(proj); projectiles.splice(_nIdx, 1); }
                }
                if (!(enemy instanceof Boss)) {
                    const angle = Math.atan2(enemy.y - _proj_y, enemy.x - _proj_x);
                    enemy.x += Math.cos(angle) * _proj_kb; enemy.y += Math.sin(angle) * _proj_kb;
                }
                continue;
            }
            if (!(enemy instanceof Boss)) {
                const angle = Math.atan2(enemy.y - proj.y, enemy.x - proj.x);
                enemy.x += Math.cos(angle) * proj.knockback; enemy.y += Math.sin(angle) * proj.knockback;
            }
        }

        meleeAttacks.forEach(att => {
            // Keyed on the stable enemy id, not the transient loop index —
            // kills swap-with-last and shift indices during the swipe's ~15f life.
            if (att.hitList.includes(enemy._id)) return;
            const dx = enemy.x - att.x; const dy = enemy.y - att.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < att.radius + enemy.radius) {
                const angleToEnemy = Math.atan2(dy, dx);
                let diff = angleToEnemy - att.angle;
                while (diff < -Math.PI) diff += Math.PI * 2; while (diff > Math.PI) diff -= Math.PI * 2;
                if (Math.abs(diff) < Math.PI / 3) {
                    const _hpBefore = enemy.hp;
                    if (_ownsEnemy) enemy.hp -= att.damage;
                    const _dealt = dealt(enemy, _hpBefore, att.damage);
                    enemy.hitFlashTimer = 6;
                    if (enemy.hp <= 0 && _hpBefore > 0) {
                        enemy.lastHitBy = 'MELEE';
                        enemy.killer = att.owner || runState.player;
                    }
                    if (_ownsEnemy) att.owner?.onMeleeHit?.(enemy); // Void: executions
                    if (runState.isTutorialMode) TutorialMode.onMelee();

                    // Melee impact — heavier thud
                    const isCrit = att.isCrit;
                    triggerImpact(isCrit ? 7 : 5, isCrit ? 16 : 13,
                                  isCrit ? 0.35 : 0.22, isCrit ? 0.70 : 0.50,
                                  isCrit ? 220 : 160);
                    if (isCrit) triggerHitStop(GAMEPLAY.HITSTOP_CRIT_MELEE); else triggerHitStop(GAMEPLAY.HITSTOP_HIT);
                    floatingTexts.push(FloatingText.acquire(
                        enemy.x,
                        enemy.y - 20,
                        Math.floor(_dealt) + (isCrit ? '!' : ''),
                        isCrit ? '#f1c40f' : '#fff',
                        isCrit ? 35 : 20
                    ));

                    runState.currentRunStats.damageDealt += _dealt; // Track Damage
                    saveData.global.totalDamage += _dealt;
                    bumpDamageSource('melee', _dealt);
                    createExplosion(enemy.x, enemy.y, att.color); att.hitList.push(enemy._id);
                    if (_ownsEnemy && !(enemy instanceof Boss)) { enemy.x += Math.cos(angleToEnemy) * 50; enemy.y += Math.sin(angleToEnemy) * 50; }
                }
            }
        });

        // Ghosts only die when the server drops them from a snapshot (its
        // `enemy_death` event plays the burst) — a local kill would splice the
        // ghost, then the snapshot re-adds it until the server catches up.
        if (enemy.hp <= 0 && _ownsEnemy) {
            enemy.dead = true; // Prevent double-processing if forEach+splice skips this enemy
            if (!(enemy instanceof Boss)) createDeathBurst(enemy.x, enemy.y, enemy.color || '#e74c3c', enemy.subType);
            if (runState.isChaosShuffleMode) checkChaosEvent('KILL', { isMelee: (enemy.lastHitBy === 'MELEE') });
            if (runState.isTutorialMode && !(enemy instanceof Boss)) TutorialMode.onKill();
            // Boss Minion Logic
            if (enemy.isSummonedMinion && enemy.parentBoss) {
                enemy.parentBoss.minionsToKill--;
            }

            // Co-op: the killer gets the XP, the combo and its on-kill effect
            // (e.g. Black Hero heal). Combo and on-kill were always P1's, so
            // P2's / the online guest's kills fed the host's combo.
            const _killer = (runState.isCoopMode && enemy.killer) ? enemy.killer : runState.player;
            if (_killer.addCombo) _killer.addCombo();
            if (_killer.onKill) _killer.onKill(enemy);
            // The AI companion earns no XP, but its own on-kill effect (Lifebloom …) works
            if (runState.isAICompanionMode && enemy.killer && enemy.killer !== _killer) enemy.killer.onKill?.(enemy);
            // Save-side rewards (achievements, kill stats, card + mask drops).
            // Online they are per player: each client grants its own from the
            // server's `kill` event (killListener) instead.
            const _kill = {
                x: enemy.x, y: enemy.y, subType: enemy.subType, isBoss: enemy instanceof Boss,
                type: enemy.type, bossLabel: enemy.bossType, eliteId: enemy.isElite ? enemy.eliteType.id : null,
            };
            if (!runState.perPlayerLoot) grantKillRewards(_kill);
            if (runState.killListener) runState.killListener(enemy, _killer, _kill);

            // Mutator: Explosive Personality
            if ((runState.isDailyMode || runState.isWeeklyMode) && runState.activeMutators.some(m => m.id === 'EXPLOSIVE')) {
                createExplosion(enemy.x, enemy.y, '#e74c3c');
                for (const _hp of hazardTargets()) {
                    if (Math.hypot(_hp.x - enemy.x, _hp.y - enemy.y) < 100) applyDamage(_hp, 10, { label: 'EXPLOSION' });
                }
            }

            if (enemy instanceof Boss) {
                runState.score += 1000; runState.player.gainXp(500);
                if ((runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2.isDead) runState.player2.gainXp(500);
                createExplosion(enemy.x, enemy.y, '#c0392b');

                // CHAOS EVENT HOOK
                if (typeof checkChaosEvent === 'function') checkChaosEvent('BOSS_KILL', enemy.type);

                enemies.splice(eIndex, 1);
                // The splice above removes the boss from runState.bossInstances too
                // (sentinel keeps them in sync), so read the count directly instead
                // of allocating a filtered array every boss kill.
                const remainingBosses = runState.bossInstances.length;
                if (remainingBosses === 0) {
                    runState.bossActive = false;

                    // Start Boss Death Sequence
                    runState.bossDeathTimer = GAMEPLAY.BOSS_DEATH_FRAMES; // 3 seconds at 60 FPS
                    triggerHitStop(GAMEPLAY.HITSTOP_BOSS_KILL); // Boss-kill freeze
                    if (typeof audioManager !== 'undefined') {
                        audioManager.play('wave_completed');
                        if (runState.currentStoryEvent && runState.currentStoryEvent.type === 'BOSS_FIGHT') {
                            audioManager.playHeroExclamation(runState.player.type, 'boss_win');
                            // Villain defeat cry (delayed so it doesn't clash with player's win line)
                            if (enemy.type === 'GREEN_GOBLIN' || enemy.type === 'MAKUTA') {
                                const _vType = enemy.type === 'GREEN_GOBLIN' ? 'green_goblin' : 'makuta';
                                setTimeout(() => audioManager.playHeroExclamation(_vType, 'failure'), 2200);
                            }
                        }
                    }


                    // Clear all other enemies instantly for dramatic effect
                    enemies.forEach(e => createExplosion(e.x, e.y, '#fff'));
                    enemies.length = 0;
                    projectiles.length = 0; // Clear projectiles too
                }
            } else {
                // Swarm Explosion (Tier 4) — the killer's card
                if (enemy.subType === 'SWARM' && getPlayerCollection(_killer).includes('SWARM_4')) {
                    createExplosion(enemy.x, enemy.y, '#8e44ad');
                    const _swarmCands = queryEnemiesNear(enemy.x, enemy.y, 100);
                    for (let _wi = 0; _wi < _swarmCands.length; _wi++) {
                        const nearby = _swarmCands[_wi];
                        if (nearby !== enemy && Math.hypot(nearby.x - enemy.x, nearby.y - enemy.y) < 100) {
                            nearby.hp -= 20;
                            floatingTexts.push(FloatingText.acquire(nearby.x, nearby.y - 20, "20", "#8e44ad", 16));
                        }
                    }
                }

                const _eventXpMult = window.worldEvents?.getXpMultiplier?.() ?? 1;
                const _xpMod = (runState.bossActive ? 0.15 : 1) * _eventXpMult;
                runState.score += 10; _killer.gainXp(Math.round(20 * _xpMod));
                createExplosion(enemy.x, enemy.y, '#aaa');

                // Elite Logic on Death
                if (enemy.isElite) {
                    runState.score += 500;
                    _killer.gainXp(Math.round(200 * _xpMod));
                    createExplosion(enemy.x, enemy.y, enemy.eliteType.color);

                    if (enemy.eliteType.id === 'EXPLODER') {
                        createExplosion(enemy.x, enemy.y, '#e74c3c');
                        // Damage players in the blast (ELITE_EXPLODER_4 shrinks it for its owner)
                        for (const _hp of hazardTargets()) {
                            const radius = getPlayerCollection(_hp).includes('ELITE_EXPLODER_4') ? 160 : 200;
                            if (Math.hypot(_hp.x - enemy.x, _hp.y - enemy.y) < radius) applyDamage(_hp, 30, { label: 'EXPLODER' });
                        }
                    }
                }

                // Mutator: No Regen suppresses the gold drop (the only run-drop we have).
                const noRegenActive = (runState.isDailyMode || runState.isWeeklyMode)
                    && runState.activeMutators.some(m => m.id === 'NO_REGEN');
                if (!noRegenActive && runState.rng() < 0.3) {
                    spawnGoldDrop(runState, enemy.x, enemy.y);
                    // Cold Hard Cash: frozen enemies drop twice as much
                    if (enemy.frozenTimer > 0 && hasRune(_killer, 'cv_ch_i')) spawnGoldDrop(runState, enemy.x, enemy.y);
                }

                enemies.splice(eIndex, 1);
                if (!runState.bossActive) runState.enemiesKilledInWave++;
            }
        }
    }
    _recordPhase('enemies', performance.now() - _enemiesT0);

    // P2 at 0 HP from a source without its own check (lava, acid fog,
    // exploders, slams — hazards hit P2 too now), like P1's check below.
    if (runState.player2 && runState.player2.hp <= 0) _player2Fell();
    // Versus: the opponent's KO → victory after VERSUS_WIN_FRAMES.
    if (runState.versusWinTimer > 0 && --runState.versusWinTimer === 0) gameOver(true);

    // Player-death cinematic state machine. Trigger detection
    // (hp ≤ 0), co-op revive marker drop, isPlayerDying flag flip, timer
    // decrement, and gameOver() call. Pure state mutation — the visual fade
    // + screen shake lives in _drawGameplayPost (driven by isPlayerDying +
    // playerDeathTimer). Photo mode skips this entirely (caller-side gate)
    // so the death sequence pauses with the rest of the world.
    if (runState.player.hp <= 0 && !runState.player.isDead && !cheatsDeath(runState.player)) {
        if (!runState.isVersusMode && (runState.isCoopMode || runState.isAICompanionMode) && runState.player2 && !runState.player2.isDead) {
            // Co-op / AI companion: P1 dies but P2 is alive — drop revival marker.
            runState.player.isDead = true;
            runState.player.hp = 0;
            runState.player.isInvincible = true;
            runState.player.isDashing = false;
            runState.player.moveInput = { x: 0, y: 0 };
            runState.p1RevivalMarker = { x: runState.player.x, y: runState.player.y, progress: 0, maxProgress: 240 };
            createExplosion(runState.player.x, runState.player.y, '#ffffff');
            showNotification(runState.isAICompanionMode ? 'You\'re down! Ally is coming to revive you.' : 'P1 down! Stand on marker to revive.');
        } else if (!runState.isPlayerDying && !runState.isOnlineGuest) {
            runState.isPlayerDying = true;
            runState.playerDeathTimer = 180; // 3 seconds animation
            createExplosion(runState.player.x, runState.player.y, '#c0392b');
            triggerImpact(14, 30, 0.70, 1.0, 800); // Death — maximum rumble
            runState.player.isDashing = false;
            runState.player.moveInput = { x: 0, y: 0 };
            runState.player.isInvincible = true; // Prevent further damage (negative HP)
            if (typeof audioManager !== 'undefined') {
                try { audioManager.play('death'); } catch (e) { }
                audioManager.playHeroExclamation(runState.player.type, 'failure');
            }
        }
    }
    // Co-op: both players dead → game over (separate check needed because the
    // revival-marker path sets player.isDead=true, which blocks the block above).
    if (!runState.isPlayerDying && !runState.isOnlineGuest &&
        !runState.isVersusMode && (runState.isCoopMode || runState.isAICompanionMode) &&
        runState.player.isDead && runState.player2 && runState.player2.isDead) {
        runState.isPlayerDying = true;
        runState.playerDeathTimer = 180;
        createExplosion(runState.player.x, runState.player.y, '#c0392b');
        triggerImpact(14, 30, 0.70, 1.0, 800);
        runState.player.isDashing = false;
        runState.player.moveInput = { x: 0, y: 0 };
        if (typeof audioManager !== 'undefined') {
            try { audioManager.play('death'); } catch (e) { }
            audioManager.playHeroExclamation(runState.player.type, 'failure');
        }
    }
    // Cinematic timer tick — spawns blood-burst particles at regular intervals
    // and ends the run when the timer hits 0.
    if (runState.isPlayerDying) {
        runState.playerDeathTimer--;
        if (runState.playerDeathTimer % 15 === 0) {
            createExplosion(runState.player.x + (runState.rng() - 0.5) * 60, runState.player.y + (runState.rng() - 0.5) * 60, '#c0392b');
        }
        if (runState.playerDeathTimer <= 0) {
            runState.isPlayerDying = false;
            gameOver();
        }
    }
}
// — end leaf module —
