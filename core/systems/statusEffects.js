// Status effects on enemies: Bleed, Drowsy, Revealed, Confused, blind, slowed,
// stunned, weakened. Any hero (or altar rune) applies them through the
// functions below; this module alone counts them down, ticks their damage and
// decides what they do. Two rules follow from that:
//
//   - Extra damage taken lives in the `hp` setter of enemies and bosses
//     (core/systems/enemySystem.js, Boss.js), because every hit in the game is
//     a plain `e.hp -= x`. The setter reads `_takenBonus` / `_execute`, which
//     updateStatusEffects() works out once per step.
//   - Slows scale the distance an enemy covered in its own update()
//     (updateEnemy), so they also hold DLC enemies and bosses, which bring
//     their own movement code.
//
// Runs in the browser and in the online server. Online clients only show the
// marks: `statusBits` travels in the snapshot, ghosts are never touched here.
import { runState } from '../../RunState.js';
import { acquireEnemySlot } from './enemySystem.js';
import { FloatingText } from '../../Entities/FloatingText.js';
import { Projectile } from '../../Entities/Projectile.js';

const SECOND = 60;
export const BLEED_ARC_RANGE = 200;
const BOSS_RESIST = 0.5;       // bosses take half of every slow
const BLIND_SPREAD = 0.6;      // blinded shots go up to this far off (radians)
const DROWSY_MAX = 5;
const DROWSY_SLOW_MAX = 0.9;   // a full skill tree adds up to more than a standstill

// ── Altar runes ─────────────────────────────────────────────────────────────

/** Does this player's altar hold the rune? Online every player brings their own list. */
export function hasRune(player, id) {
    const save = (player && player._save) || (typeof saveData !== 'undefined' ? saveData : null);
    return !!(save && save.altar && save.altar.active && save.altar.active.includes(id));
}

/** The players in the arena (co-op partner and AI companion included). */
export function playersInPlay() {
    const p2 = runState.player2;
    return p2 && !p2.isDead && !runState.isVersusMode ? [runState.player, p2] : [runState.player];
}

/** The player whose rune is at work: the hero it names, else whoever carries it. */
export function runeHolder(id, type) {
    let holder = null;
    for (const p of playersInPlay()) {
        if (!hasRune(p, id)) continue;
        if (p.type === type) return p;
        holder ||= p;
    }
    return holder;
}

/** The player of this hero, for runes that need both heroes in play. */
export const heroInPlay = (type) => playersInPlay().find(p => p && p.type === type) || null;

/** A Revelation that covers this point (or, without a point, any that is active). */
export function revelationAt(x, y) {
    const light = heroInPlay('light');
    if (!light || !light.revelationActive) return null;
    if (x === undefined) return light;
    return Math.hypot(x - light.x, y - light.y) < (light._revelationRadius || 0) ? light : null;
}

/** Does a Dreamscape cover this point? */
export function insideDreamscape(x, y) {
    const pocket = heroInPlay('dream')?.dreamPocket;
    return !!pocket && Math.hypot(x - pocket.x, y - pocket.y) < pocket.radius;
}

/** +5 Lucidity and the like for the Dream hero in play. */
export function refundLucidity(amount) {
    const dream = heroInPlay('dream');
    if (dream) dream.lucidity = Math.min(dream.maxLucidity, dream.lucidity + amount);
}

/** Add to a player's damage reduction while `on`, and take exactly that away again. */
export function holdReduction(player, key, amount, on) {
    if (on && !player[key]) {
        player[key] = Math.max(0, Math.min(amount, 0.9 - (player.damageReduction || 0)));
        player.damageReduction = (player.damageReduction || 0) + player[key];
        player.heldReduction = (player.heldReduction || 0) + player[key]; // a saved run leaves it out
    } else if (!on && player[key]) {
        player.damageReduction -= player[key];
        player.heldReduction -= player[key];
        player[key] = 0;
    }
}

// ── Applying ────────────────────────────────────────────────────────────────

const canTake = (e) => !!e && e.hp > 0 && !e._ghost;
function atLeast(e, field, frames) {
    if (!canTake(e)) return false;
    if (!(e[field] >= frames)) e[field] = frames;
    e._fxOn = true;
    return true;
}

export const reveal   = (e, frames) => atLeast(e, '_lightRevealed', frames);
export const blind    = (e, frames) => atLeast(e, '_smokeBlind', frames);
export const stun     = (e, frames) => atLeast(e, '_stunTimer', frames);
/** Cannot fire. */
export const silence  = (e, frames) => atLeast(e, '_silenceTimer', frames);
/** Shots go astray, without the mark of a blinded enemy. */
export const daze     = (e, frames) => atLeast(e, '_dazeTimer', frames);
/** The next hit kills. */
export const doom     = (e, frames) => !e.isBoss && atLeast(e, '_doomTimer', frames);
/** Takes 25 % more damage inside a Dreamscape. */
export const dreaming = (e, frames) => atLeast(e, '_dreamPocketVuln', frames);
/** Struck by CRESCENDO (Sound). */
export const resonate = (e, frames) => atLeast(e, '_resonating', frames);
/** Hit by a reflected projectile (Master of Deception). */
export const markReflected = (e, frames) => atLeast(e, '_mirrorHit', frames);

export function confuse(e, frames, owner) {
    if (atLeast(e, '_psychoConfused', frames)) e._psychoConfusedBy = owner || runState.player;
}

/** Slow to `factor` of the speed. The stronger of two slows wins. */
export function slow(e, factor, frames) {
    if (!canTake(e)) return;
    if (!(e._slowTimer > 0) || factor < e._slowFactor) { e._slowFactor = factor; e._slowTimer = frames; }
    else if (factor === e._slowFactor) e._slowTimer = Math.max(e._slowTimer, frames);
    e._fxOn = true;
}

/** Takes `bonus` more damage (0.25 = 25 %). */
export function weaken(e, bonus, frames) {
    if (!canTake(e)) return;
    e._weakBonus = e._weakTimer > 0 ? Math.max(e._weakBonus || 0, bonus) : bonus;
    e._weakTimer = Math.max(e._weakTimer || 0, frames);
    e._fxOn = true;
}

/** Void Echo: hits 15 % softer for the rest of its life. Shots read `damage`, a touch costs 1 HP. */
export function sap(e) {
    if (!canTake(e) || e._sapped) return;
    e._sapped = true;
    e.damage *= 0.85;
}
export const touchDamage = (e) => (e._sapped ? 0.85 : 1);

/** Bosses cannot be frozen. */
export function freeze(e, frames) {
    if (canTake(e) && !e.isBoss) e.frozenTimer = Math.max(e.frozenTimer || 0, frames);
}

/** On fire: 3 damage per second, more with the damage bonuses of whoever lit it. */
export function burn(e, frames, owner) {
    if (!canTake(e)) return;
    e.burnTimer = Math.max(e.burnTimer || 0, frames);
    e._burnOwner = owner || runState.player;
    e._fxOn = true;
}

/** Poison stacks from another hero's ability (Acid Rain, Toxic Frequency). They tick without Poison in play too. */
export function applyPoison(e, owner, stacks) {
    if (!canTake(e)) return;
    e.poisonStacks = Math.min((e.poisonStacks || 0) + stacks, 100);
    e._poisonOwner = owner;
    e._fxOn = true;
}
/** Damage of one half-second poison tick, before the hero's multipliers. */
export const poisonTick = (e) => Math.max(1, (e.maxHp * 0.001 + 0.1) * e.poisonStacks);
/** One tick takes at most this much. */
export const poisonCap = (e) => e.hp * 0.05 + 10;

/** Thorn's Bleed. Returns the stacks added. */
export function applyBleed(e, owner, stacks = 1) {
    if (!canTake(e)) return 0;
    const before = e._thornBleedStacks || 0;
    const max = Math.max(owner.maxBleedStacks || 5, before);
    e._thornBleedStacks = Math.min(max, before + stacks);
    e._thornBleedTimer = (owner.bleedDurationFrames || 6 * SECOND) + (hasRune(owner, 'cv_ror_thr_time') ? 2 * SECOND : 0);
    e._thornBleedOwner = owner;
    e._fxOn = true;
    // Frozen Sap
    if (before < max && e._thornBleedStacks >= max && hasRune(owner, 'cv_ror_thr_ice')) freeze(e, SECOND);
    return e._thornBleedStacks - before;
}

/** Dream's Drowsy. */
export function applyDrowsy(e, owner, stacks = 1) {
    if (!canTake(e)) return;
    e._dreamDrowsy = Math.min(DROWSY_MAX, (e._dreamDrowsy || 0) + stacks);
    e._dreamDrowsyTimer = Math.max(e._dreamDrowsyTimer || 0, 2 * SECOND + (owner.drowsyDurationBonus || 0));
    e._dreamDrowsySlow = Math.max(e._dreamDrowsySlow || 0, Math.min(DROWSY_SLOW_MAX, 0.30 + (owner.drowsySlowBonus || 0)));
    e._fxOn = true;
}

export function clearDrowsy(e) {
    e._dreamDrowsy = 0;
    e._dreamDrowsyTimer = 0;
    e._dreamDrowsySlow = 0;
}

export function refreshDrowsy(e, frames) {
    if (e._dreamDrowsy > 0) e._dreamDrowsyTimer = Math.max(e._dreamDrowsyTimer, frames);
}

// ── Asking ──────────────────────────────────────────────────────────────────

export const isRevealed = (e) => e._lightRevealed > 0;
export const isBleeding = (e) => e._thornBleedStacks > 0;
export const isResonating = (e) => e._resonating > 0;
/** Drowsy stacks. Lucid Madness: a confused enemy counts as one. */
export function drowsyStacks(e) {
    if (e._dreamDrowsy > 0) return e._dreamDrowsy;
    return e._psychoConfused > 0 && runeHolder('cv_ror_drm_psycho') ? 1 : 0;
}
/** Burning Dreams: Fire damage to drowsy enemies. */
export const fireMult = (e) => (drowsyStacks(e) > 0 && runeHolder('cv_ror_drm_fire') ? 1.5 : 1);
/** Sleeper Brew: Poison damage to drowsy enemies. */
export const poisonMult = (e) => (drowsyStacks(e) > 0 && runeHolder('cv_ror_drm_poison') ? 1.5 : 1);

/** Damage over time or from an arc: names the killer, so the kill branch credits them. */
export function harm(e, dmg, owner) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    if (e.hp <= 0) { e.killer = owner || runState.player; e.lastHitBy = 'STATUS'; }
}

/** Damage arcing from one enemy to up to `count` others within `range`. */
export function arcFrom(e, dmg, owner, count, range, color = '#ffeb3b') {
    const near = [];
    enemies.forEach(o => {
        if (o === e || o.hp <= 0) return;
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (d < range) near.push([d, o]);
    });
    near.sort((a, b) => a[0] - b[0]);
    for (const [, o] of near.slice(0, count)) {
        runState.statusArcs.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, life: 10, color });
        createExplosion(o.x, o.y, color, 6);
        harm(o, dmg, owner);
    }
    return near.length;
}

// ── One step ────────────────────────────────────────────────────────────────

const TIMERS = ['_lightRevealed', '_smokeBlind', '_stunTimer', '_silenceTimer', '_dazeTimer', '_doomTimer',
    '_dreamPocketVuln', '_mirrorHit', '_psychoConfused', '_slowTimer', '_weakTimer', '_resonating'];

function readRunes() {
    const thrVoid = runeHolder('cv_ror_thr_void', 'void');
    const litVoid = runeHolder('cv_ror_lit_void');
    const drmIce  = runeHolder('cv_ror_drm_ice', 'ice');
    const shatter = runeHolder('i3', 'ice');
    return {
        litVoid, thrVoid, drmIce, shatter,
        thrFire:   runeHolder('cv_ror_thr_fire'),
        thrPoison: runeHolder('cv_ror_thr_poison'),
        thrLight:  runeHolder('cv_ror_thr_lightning'),
        thrSound:  runeHolder('cv_ror_thr_sound'),
        thrPsycho: runeHolder('cv_ror_thr_psycho', 'psycho'),
        thrDream:  runeHolder('cv_ror_thr_drm', 'thorn'),
        drmPsycho: runeHolder('cv_ror_drm_psycho'),
        psyFire:   runeHolder('cv_dod_psy_fire', 'psycho'),
        psyTime:   runeHolder('cv_dod_psy_time', 'psycho'),
        rorTrio:   runeHolder('cv_ror_trio'),
        dodTrio:   runeHolder('cv_dod_trio'),
        poisonHero: heroInPlay('poison'),
        // These act on enemies that carry none of this module's effects yet.
        all: !!(thrVoid || drmIce || shatter),
    };
}

// `e` is the enemy, `x` where its `_…` fields live (an ECS slot's extras bag,
// the boss itself) — reading that directly keeps 200 enemies cheap.
function tick(e, x, R, f) {
    if (e.hp <= 0) return;
    const second = f % SECOND === 0;

    // Frostlull: drowsy on thawing
    if (R.drmIce) {
        if (e.frozenTimer > 0) x._wasFrozen = true;
        else if (x._wasFrozen) { x._wasFrozen = false; applyDrowsy(e, R.drmIce); }
    }
    // Hemorrhagic Glitch: 2 stacks per second
    if (R.thrVoid && e.glitched && f % (SECOND / 2) === 0) applyBleed(e, R.thrVoid);
    const brittle = !!R.shatter && e.frozenTimer > 0;
    if (brittle) x._fxOn = true;
    if (!x._fxOn) return;

    const revealed = x._lightRevealed > 0, blinded = x._smokeBlind > 0, stunned = x._stunTimer > 0;
    const confused = x._psychoConfused > 0;

    if (x._dreamDrowsy > 0 && --x._dreamDrowsyTimer <= 0) clearDrowsy(e);
    const drowsy = x._dreamDrowsy > 0 || (confused && !!R.drmPsycho);

    if (confused) {
        // Confused enemies drift away from whoever confused them.
        const from = x._psychoConfusedBy || runState.player;
        const a = Math.atan2(e.y - from.y, e.x - from.x);
        e.x += Math.cos(a) * 0.6;
        e.y += Math.sin(a) * 0.6;
        if (R.psyFire && f % 20 === 0) harm(e, fireMult(e) * (R.psyFire.damageMultiplier || 1), R.psyFire); // 3/s
        if (R.thrPsycho && second) applyBleed(e, R.thrPsycho);
    }
    if (drowsy && R.thrDream && second) applyBleed(e, R.thrDream);

    if (x._thornBleedStacks > 0) {
        x._thornBleedTimer--;
        if (second) {
            const o = x._thornBleedOwner || runState.player;
            let dmg = x._thornBleedStacks * (o.bleedDpsPerStack || 4) * (o.bleedDmgMult || 1) * (o.damageMultiplier || 1);
            if (R.thrSound && isResonating(e)) dmg *= 1.25;
            harm(e, dmg, o);
            if (R.thrPoison) harm(e, 3 * poisonMult(e), o);
            if (R.thrLight) arcFrom(e, dmg * 0.5, o, 1, BLEED_ARC_RANGE);
        }
        if (R.thrFire) burn(e, 2, R.thrFire);
        if (x._thornBleedTimer <= 0) x._thornBleedStacks = 0;
    }
    const bleeding = x._thornBleedStacks > 0;

    const burning = e.burnTimer > 0;
    if (burning) {
        e.burnTimer--;
        if (second) {
            const dmg = 3 * fireMult(e) * (x._burnOwner?.damageMultiplier || 1);
            harm(e, dmg, x._burnOwner);
            floatingTexts.push(FloatingText.acquire(e.x, e.y - 20, Math.floor(dmg), '#e67e22', 14));
        }
    }

    let bonus = 0;
    if (revealed) bonus += 0.30;
    if (revealed && R.litVoid && e.glitched) bonus += 0.40;
    if (x._dreamPocketVuln > 0) bonus += 0.25;
    if (x._weakTimer > 0) bonus += x._weakBonus;
    if (R.rorTrio && (revealed || bleeding || drowsy)) bonus += 0.20;
    if (R.dodTrio && (confused || blinded || x._mirrorHit > 0)) bonus += 0.25;
    if (brittle) bonus += 1; // Shatter
    x._takenBonus = bonus;
    x._execute = x._doomTimer > 0;

    let speed = 1;
    if (stunned) speed = 0;
    if (x._slowTimer > 0) speed = Math.min(speed, x._slowFactor);
    if (drowsy) speed = Math.min(speed, 1 - (x._dreamDrowsySlow || 0.30));
    if (confused && R.psyTime) speed = Math.min(speed, 0.7);
    x._moveFactor = e.isBoss ? 1 - (1 - speed) * BOSS_RESIST : speed;
    x._holdFire = stunned || x._silenceTimer > 0;
    x._shootWild = blinded || x._dazeTimer > 0;

    // Poison's own hero ticks every stack in play himself (PoisonHero.update).
    const poisoned = x._poisonOwner && e.poisonStacks > 0;
    if (poisoned && !R.poisonHero && f % (SECOND / 2) === 0) {
        harm(e, Math.min(poisonTick(e) * (x._poisonOwner.damageMultiplier || 1), poisonCap(e)) * poisonMult(e), x._poisonOwner);
        e.poisonStacks--;
    }

    let on = bleeding || poisoned || burning || brittle || x._dreamDrowsy > 0;
    for (const t of TIMERS) if (x[t] > 0) { x[t]--; on = true; }
    if (!on) x._fxOn = false; // values above are already back to "nothing"
}

/** Once per game step, after the players moved and before anything is hit. */
export function updateStatusEffects() {
    // Own count: `frame` also runs through hit stops, which skip this step.
    const f = ++runState.statusStep, R = readRunes();
    for (let i = 0; i < runState.enemyCount; i++) {
        const x = runState.enemyExtras[i];
        if (R.all || (x && x._fxOn)) {
            const e = acquireEnemySlot(runState, i);
            if (!x) e._fxOn = false; // makes the bag
            tick(e, runState.enemyExtras[i], R, f);
        }
    }
    for (const b of runState.bossInstances) if (!b._ghost && (R.all || b._fxOn)) tick(b, b, R, f);

    const arcs = runState.statusArcs;
    for (let i = arcs.length - 1; i >= 0; i--) if (--arcs[i].life <= 0) arcs.splice(i, 1);
}

/** An enemy's own step, held back by what it suffers from. */
export function updateEnemy(e) {
    if (!e._fxOn) { e.update(); return; }
    const x = e.x, y = e.y, shots = projectiles.length;
    e.update();
    const factor = e._moveFactor;
    if (factor < 1) {
        const dx = e.x - x, dy = e.y - y;
        if (Math.hypot(dx, dy) < 120) { e.x = x + dx * factor; e.y = y + dy * factor; } // farther is a teleport
    }
    if (!e._holdFire && !e._shootWild) return;
    for (let i = projectiles.length - 1; i >= shots; i--) {
        const p = projectiles[i];
        if (!p.isEnemy) continue;
        if (e._holdFire) {
            Projectile.release(p);
            projectiles.splice(i, 1);
        } else {
            const a = (runState.rng() * 2 - 1) * BLIND_SPREAD, v = p.velocity, vx = v.x, vy = v.y;
            v.x = vx * Math.cos(a) - vy * Math.sin(a);
            v.y = vx * Math.sin(a) + vy * Math.cos(a);
        }
    }
}

/** Damage an enemy really took, for its number and the statistics. */
export const dealt = (e, hpBefore, dmg) => (e._takenBonus > 0 || e._execute ? hpBefore - e.hp : dmg);

/** A hero that slips past death (Dream's Lucid Step) does so here, whatever the damage came from. */
export const cheatsDeath = (player) =>
    !runState.isOnlineGuest && typeof player.onLethal === 'function' && player.onLethal() === true; // online the server decides

/** A hero that dodges a body or projectile hit, or strikes back at it (Ascension, Golden Bell). */
export const evades = (player, dmg) => typeof player.onHurt === 'function' && player.onHurt(dmg) === true;

/**
 * Health lost to an enemy, whatever dealt it: heroes that answer to it set
 * `player.onDamaged(dmg)` (Lucidity, Peace, gauge, Refraction, "no hit" goals).
 * A touch hurts again and again, so they hear of it at most twice a second,
 * with the damage in between added up.
 */
export function tookHit(player, dmg) {
    if (!(dmg > 0) || typeof player.onDamaged !== 'function') return;
    player._hitSum = (player._hitSum || 0) + dmg;
    if (runState.statusStep < player._hitAgain) return;
    player._hitAgain = runState.statusStep + SECOND / 2;
    const sum = player._hitSum;
    player._hitSum = 0;
    player.onDamaged(sum);
}

/** Monolith: for a moment after an attack only the player's own step moves them. */
export function holdGround(player) {
    const step = player.update;
    let braced = 0, x = 0, y = 0;
    player.update = function (...args) {
        const pushed = Math.hypot(this.x - x, this.y - y);
        if (braced > 0 && pushed > 0 && pushed < 120 && !this.isDashing && !runState.isOnlineGuest) { this.x = x; this.y = y; } // farther is a teleport
        const range = this.rangeCooldown, melee = this.meleeCooldown;
        const result = step.apply(this, args);
        const attacked = this.rangeCooldown > range || this.meleeCooldown > melee;
        braced = attacked && hasRune(this, 'cv_s_e') ? 20 : braced - 1;
        x = this.x; y = this.y;
        return result;
    };
}

// ── Marks ───────────────────────────────────────────────────────────────────
// One number per enemy: 4 bits Bleed stacks, 3 bits Drowsy stacks, one bit each
// for Revealed, Confused, blind and Resonating, 4 bits for how long it still
// carries Poison's virus, 3 bits for how strong its poison is, and one bit each
// for the rest of STATUS. Online it is all a client gets.
const VIRAL_STEP = 40; // frames; 600 at most
export const STATUS = { revealed: 1 << 7, burning: 1 << 18, slowed: 1 << 19, charmed: 1 << 20, stunned: 1 << 21, weakened: 1 << 22 };
/** Stacks of poison (0 to 100) to show on this enemy. A ghost's `poisonStacks` are the client's own guess. */
export const poisonShown = e => (e._ghost ? (e._fx >> 15 & 7) / 7 * 100 : e.poisonStacks || 0);

/** Viral Mutation (PoisonHero): frames this enemy stays a carrier. */
export const viralTimeLeft = (e) => (e._ghost ? (e._fx >> 11 & 15) * VIRAL_STEP : e.isViralCarrier ? e.viralTimer : 0);

export function statusBits(e) {
    if (e._ghost) return e._fx | 0;
    const always = Math.ceil(viralTimeLeft(e) / VIRAL_STEP) << 11 | Math.ceil(Math.min(100, e.poisonStacks || 0) / 100 * 7) << 15
        | (e._loveCharmed > 0 ? STATUS.charmed : 0); // heroes set these themselves
    if (!e._fxOn) return always;
    return always | Math.min(15, e._thornBleedStacks | 0)
        | Math.min(7, e._dreamDrowsy | 0) << 4
        | (e._lightRevealed > 0) << 7
        | (e._psychoConfused > 0) << 8
        | (e._smokeBlind > 0) << 9
        | (e._resonating > 0) << 10
        | (e.burnTimer > 0 ? STATUS.burning : 0) | (e._slowTimer > 0 ? STATUS.slowed : 0) | (e._stunTimer > 0 ? STATUS.stunned : 0)
        | (e._weakTimer > 0 || e._doomTimer > 0 ? STATUS.weakened : 0);
}

/** `gpu`: the renderer that draws the bodies, and on them the states of STATUS. */
export function drawStatusMarks(ctx, f, gpu) {
    enemies.forEach(e => {
        const bits = statusBits(e);
        if (!bits || e.hp <= 0 || e._netHidden) return;
        const r = e.radius || 18, bleed = bits & 15, drowsy = bits >> 4 & 7;
        const confused = bits >> 8 & 1, blinded = bits >> 9 & 1;
        // What floats above the enemy stands side by side.
        let mx = e.x - ((drowsy ? 1 : 0) + confused + blinded - 1) * 11;
        if (bits & STATUS.revealed && !gpu?.hasBody(e)) { // gold outline
            ctx.strokeStyle = 'rgba(241, 196, 15, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(e.x, e.y, r + 4, 0, Math.PI * 2);
            ctx.stroke();
        }
        if (bits & 1 << 10) { // Resonating: rings running outward
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 2; i++) {
                const t = (f * 0.025 + i / 2) % 1;
                ctx.strokeStyle = `rgba(0, 229, 255, ${0.8 * (1 - t)})`;
                ctx.beginPath();
                ctx.arc(e.x, e.y, r + 2 + t * 12, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        if (bleed) { // one orbiting drop per stack
            ctx.fillStyle = 'rgba(192, 57, 43, 0.9)';
            for (let i = 0; i < bleed; i++) {
                const a = (i / Math.max(5, bleed)) * Math.PI * 2 + f * 0.03;
                ctx.beginPath();
                ctx.arc(e.x + Math.cos(a) * (r + 6), e.y + Math.sin(a) * (r + 6), 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        if (drowsy) { // one z per stack
            ctx.fillStyle = 'rgba(180, 160, 240, 0.85)';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            for (let i = 0; i < drowsy; i++) {
                ctx.fillText('z', mx + i * 6 - (drowsy - 1) * 3, e.y - r - 12 - Math.sin(f * 0.1 + i) * 2);
            }
            mx += 22;
        }
        if (confused) { // turning swirl
            ctx.save();
            ctx.translate(mx, e.y - r - 16);
            ctx.rotate(f * 0.2);
            ctx.strokeStyle = '#1abc9c';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 1.4); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, 5, Math.PI, Math.PI * 2.4); ctx.stroke();
            ctx.restore();
            mx += 22;
        }
        if (blinded) { // a cross
            ctx.strokeStyle = 'rgba(180, 180, 195, 0.9)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(mx - 4, e.y - r - 20); ctx.lineTo(mx + 4, e.y - r - 12);
            ctx.moveTo(mx + 4, e.y - r - 20); ctx.lineTo(mx - 4, e.y - r - 12);
            ctx.stroke();
        }
    });
    for (const a of runState.statusArcs) {
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = a.life / 10;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x1, a.y1);
        ctx.lineTo((a.x1 + a.x2) / 2 + Math.sin(a.x1 + a.life) * 10, (a.y1 + a.y2) / 2 + Math.cos(a.y1 + a.life) * 10);
        ctx.lineTo(a.x2, a.y2);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}
