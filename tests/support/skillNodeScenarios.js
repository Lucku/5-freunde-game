// One situation per kind of skill node, for tests/skillNodes.test.js: played
// with none and with 20 of these nodes, it returns what the node's text
// promises. `DEFAULTS` serve every hero with such a node, `HEROES` the kinds of
// one hero (or heroes whose attack needs its own situation). Same rule as in
// runeScenarios.js: measure the outcome, never the field the node sets.
/* global HERO_LOGIC */

const lost = (e) => e.maxHp - e.hp;
const hold = (a, n, input = { shoot: true, aimAngle: 0 }) => a.step(n, input);
const strike = (a) => a.press({ melee: true });
const row = (a, n, from = 60, gap = 40) => Array.from({ length: n }, (_, i) => a.dummy(from + i * gap, 0));
/** Farthest dummy (in steps of 4) that `cast` touches. */
const reach = (a, cast, touched = e => lost(e) > 0, to = 700) => {
    const list = []; for (let d = 20; d <= to; d += 4) list.push(a.dummy(0, d));
    cast();
    return list.reduce((far, e, i) => (touched(e) ? i : far), -1);
};
const ran = (a, input = { x: 1 }, n = 60) => { const x = a.host.x; hold(a, n, input); return a.host.x - x; };
/** How often a held attack goes off. */
const attacks = (a, input, timer) => {
    let count = 0, before = a.host[timer], last = a.host.lastShotTime;
    for (let i = 0; i < 900; i++) {
        hold(a, 1, input);
        if (a.host[timer] > before || a.host.lastShotTime !== last) count++;
        before = a.host[timer]; last = a.host.lastShotTime;
    }
    return count;
};
const wear = (a, dx = 120, n = 120) => { const e = a.dummy(dx, 0, { hp: 1e7 }); hold(a, n); return lost(e); };
const cloud = (a) => a.within(() => HERO_LOGIC.smoke._spawnCloud(a.host, a.host.x, a.host.y));
const reflected = (a) => {
    const e = a.dummy(250, 0); a.special({ aimAngle: Math.PI }); a.enemyShot(100, 0, -8, 0); a.step(80); return lost(e);
};

export const DEFAULTS = {
    DAMAGE: a => wear(a),
    HEALTH: a => a.host.maxHp,
    SPEED: a => ran(a),
    COOLDOWN: a => [attacks(a, { shoot: true, aimAngle: 0 }, 'rangeCooldown'), attacks(a, { melee: true }, 'meleeCooldown')],
    ARMOR: a => { const hp = a.host.hp; a.host.takeDamage(20); return a.host.hp - hp; },
    CRIT: a => wear(a, 120, 1200),
    KNOCK: a => { const e = a.dummy(80, 0), x = e.x; hold(a, 60); return e.x - x; },
    PIERCE: a => { const list = row(a, 12); a.press({ shoot: true, aimAngle: 0 }); a.step(60); return list.filter(e => lost(e) > 0).length; },
    SPLIT: a => { a.press({ shoot: true, aimAngle: 0 }); return a.within(() => globalThis.projectiles.length); },
    PROJECTILE: a => { a.press({ shoot: true, aimAngle: 0 }); return a.within(() => globalThis.projectiles.length); },
    MELEE: a => reach(a, () => a.press({ melee: true, aimAngle: Math.PI / 2 })),
    EXPLODE_CHANCE: a => { row(a, 1); const o = a.dummy(60, 40); hold(a, 600); return lost(o); },
    ULT_DAMAGE: a => { a.transform(); return wear(a); },
    ULT_SPEED: a => { a.transform(); return ran(a); },
};

export const HEROES = {
    earth: {
        ULT_DAMAGE: a => { a.transform(); const e = a.dummy(150, 0, { hp: 1e7 }); hold(a, 60, { x: 1 }); return lost(e); },
        RAM_DMG: a => { hold(a, 1, { dash: true }); hold(a, 60, { x: 1 }); const e = a.dummy(80, 0, { hp: 1e7 }); hold(a, 30, { x: 1 }); return lost(e); },
        MOMENTUM_CAP: a => { hold(a, 1, { dash: true }); hold(a, 400, { x: 1 }); const e = a.dummy(40, 0, { hp: 1e7 }); strike(a); return lost(e); },
        MOMENTUM_DECAY: a => { hold(a, 1, { dash: true }); hold(a, 90, { x: 1 }); a.step(60); const e = a.dummy(40, 0, { hp: 1e7 }); strike(a); return lost(e); },
    },
    air: {
        DAMAGE: null,
        DMG: a => { a.host.weatherVane.direction = 'EAST'; return wear(a); },
        KNOCK: a => { a.host.weatherVane.direction = 'EAST'; const e = a.dummy(100, 0), x = e.x; a.press({ shoot: true, aimAngle: 0 }); a.step(20); return e.x - x; },
        FLOW_CAP: a => { // damage after a long run
            a.host.weatherVane.direction = 'EAST';
            for (let i = 0; i < 30; i++) hold(a, 20, { x: i % 2 ? 1 : -1 });
            const e = a.dummy(100, 0, { hp: 1e7 }); a.press({ shoot: true, aimAngle: 0 }); a.step(20); return lost(e);
        },
    },
    time: {
        CHRONO_CHARGE: a => { a.dummy(60, 0); strike(a); return a.host.chronoEnergy; },
        ECHO_DURATION: a => { const e = a.dummy(150, 0, { hp: 1e7 }); a.step(900); return lost(e); },
        SLOW_POWER: a => { const e = a.dummy(70, 0, { speed: 2 }); strike(a); a.host.x -= 600; return -a.walked(e, 400); },
    },
    love: {
        CHARM: a => { const e = a.dummy(70, 0, { speed: 2 }); strike(a); a.host.x -= 600; return -a.walked(e, 200); },
    },
    gravity: {
        ULT_DAMAGE: a => { a.transform(); const e = a.dummy(50, 0, { hp: 1e7 }); a.step(60); return lost(e); },
        RADIUS: a => { const e = a.dummy(150, 0), x = e.x; a.step(60); return x - e.x; },
        MASS_CAP: a => { // holes in a row, from a full store
            a.host.gravityMass = 1e9; a.host.gravityMass = Math.min(a.host.gravityMass, a.host.maxGravityMass);
            let n = 0; while (n < 20) { a.special(); if (!a.host.activeBlackHole) break; a.special(); n++; } return n;
        },
    },
    void: {
        ULT_DAMAGE: a => { a.transform(); return wear(a, 120, 600); },
        RIFT_SIZE: a => reach(a, () => a.press({ melee: true, aimAngle: Math.PI / 2 })),
        BIG_DASH: a => ran(a, { x: 1, dash: true }, 10),
    },
    lightning: {
        STATIC_GEN: a => { hold(a, 40, { x: 1 }); return a.host.staticCharge; },
        CHAIN_COUNT: a => { const list = row(a, 14, 80, 60); a.press({ shoot: true, aimAngle: 0 }); a.step(90); return list.filter(e => lost(e) > 0).length; },
    },
    sound: {
        SYNC_CAP: a => {
            a.rs.currentBiomeType = 'sound'; a.host.syncMeter = a.host.maxSyncMeter; a.step(1);
            let n = 0; while (n < 3000 && a.host.syncStateActive) { a.step(1); n++; } return n;
        },
        WAVE_SIZE: a => { // shots that just miss
            const e = a.dummy(150, 33, { hp: 1e7 }); hold(a, 200); return lost(e);
        },
        BEAT_WINDOW: null, // the music runs in the browser; see "Beat Window" in skillNodes.test.js
    },
    poison: {
        POTENCY: a => { const e = a.dummy(500, 0); e.poisonStacks = 50; a.step(100); return lost(e); },
        DOT_DURATION: a => { const e = a.dummy(500, 0, { hp: 1e6 }); e.poisonStacks = 20; a.step(1500); return lost(e); },
        RADIUS: a => { const e = a.dummy(150, 0); a.press({ shoot: true, aimAngle: 0 }); a.step(120); return lost(e); },
    },
    chance: {
        CHANCE_LUCK: a => a.within(() => HERO_LOGIC.chance.luckOf(a.host)),
    },
    spirit: {
        PEACE_REGEN: a => { a.host.innerPeace = 0; a.step(200); return a.host.innerPeace; },
        ULT_SPEED: a => { a.host.innerPeace = 100; a.transform(); return ran(a); },
    },
    dream: {
        COST_REDUCTION: a => { a.host.lucidity = 100; a.special(); return a.host.lucidity; },
        LUCIDITY_REGEN: a => { a.host.lucidity = 0; a.step(120); return a.host.lucidity; },
        DREAMSCAPE: a => reach(a, () => { a.host.lucidity = 100; a.special().step(60); }, e => a.hitFor100(e) > 101),
        DROWSY: a => { const e = a.dummy(300, 0, { speed: 2 }); a.drowse(e, a.host, 1); return -a.walked(e, 60); },
    },
    light: {
        COST_REDUCTION: a => { a.special(); return a.host.integrity; },
        MAX_INTEGRITY: a => a.host.integrity,
        INTEGRITY_ON_KILL: a => { a.special(); const before = a.host.integrity; a.dummy(80, 0, { hp: 1 }); hold(a, 60); return a.host.integrity - before; },
        REVELATION: a => reach(a, () => a.special().step(5), e => a.hitFor100(e) > 101, 900),
        CIVILIAN_RECOVERY: a => {
            a.within(() => HERO_LOGIC.light._enterCivilianForm(a.host));
            let n = 0; while (n < 3000 && a.host.civilianForm) { a.step(1); n++; } return -n;
        },
        AURUM_BURN: a => { hold(a, 60, { x: 1 }); const e = a.dummy(-100, 0, { hp: 1e7 }); a.step(60); return lost(e); },
    },
    thorn: {
        COST_REDUCTION: a => { a.host.hp = a.host.maxHp; const hp = a.host.hp; hold(a, 200); return a.host.hp - hp; },
        BLEED_DMG: a => { const e = a.dummy(300, 0); a.bleed(e, a.host, 3); a.step(130); return lost(e); },
        BLEED_STACKS: a => { const e = a.dummy(300, 0); a.bleed(e, a.host, 50); a.step(130); return lost(e); },
        LIFEBLOOM: a => { const e = a.dummy(80, 0, { hp: 1 }); a.bleed(e, a.host, 1); a.host.hp = 40; a.press({ shoot: true, aimAngle: 0 }); a.step(60); return a.host.hp; },
        GARDEN: a => { a.host.hp = a.host.maxHp; a.special(); let n = 0; while (n < 3000 && a.host.bloodRose) { a.host.hp = a.host.maxHp; a.step(1); n++; } return n; },
    },
    mirror: {
        REFLECT_DMG: reflected,
        SHIELD_DURATION: a => {
            a.special({ aimAngle: 0 }); const hp = a.host.hp; let n = 0;
            while (n < 2000 && a.host.hp === hp) { if (n % 5 === 0) a.enemyShot(60, 0, -8, 0, 1); a.step(1, { aimAngle: 0 }); n++; }
            return n;
        },
        FRAGMENTS: a => { // the shard splits where it hits
            const e = a.dummy(60, 0); a.special({ aimAngle: 0 });
            while (!lost(e)) a.step(1);
            return a.within(() => globalThis.projectiles.length);
        },
    },
    psycho: {
        HYSTERIA_GAIN: a => { a.host.takeDamage(2); return a.host.hysteriaGauge; },
        BOUNCE: a => { const list = row(a, 16, 60, 60); a.special().step(90); return list.filter(e => lost(e) > 0).length; },
    },
    smoke: {
        CLOUD_SIZE: a => { const e = a.dummy(80, 0, { speed: 1 }); cloud(a); a.step(1); return -a.walked(e, 10); },
        CLOUD_DURATION: a => { cloud(a); let n = 0; while (n < 6000 && a.host.smokeClouds.length) { a.step(1); n++; } return n; },
        CLOUD_COUNT: a => { for (let i = 0; i < 12; i++) cloud(a); return a.host.smokeClouds.length; },
    },
};

