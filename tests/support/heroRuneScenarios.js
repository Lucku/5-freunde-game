// One situation per hero rune (Rune I to III of every hero), in the format of
// runeScenarios.js and under the same rule: measure the outcome, never a field
// the rune sets.
/* global HERO_LOGIC */

const lost = (e) => e.maxHp - e.hp;
const shoot = (a) => a.press({ shoot: true, aimAngle: 0 });
const strike = (a) => a.press({ melee: true });
/** Steps until the host may cast again after `cast`. */
const recharge = (a, cast = () => a.special()) => { cast(); return a.host.specialCooldown; };
const row = (a, from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => a.dummy(0, from + i * step));
/** How far away `cast` still reaches a dummy (they are lined up in steps of 4). */
const reach = (a, cast, touched = (e) => lost(e) > 0, to = 500) => {
    const list = row(a, 20, to, 4), spots = list.map(e => ({ x: e.x, y: e.y }));
    cast();
    return 20 + 4 * list.reduce((far, e, i) => (touched(e, spots[i]) ? i : far), -5);
};
const moved = (e, spot) => Math.hypot(e.x - spot.x, e.y - spot.y) > 1;
/** Steps until a dummy that walks moves again. */
const stillFor = (a, e, max = 600) => { let n = 0; while (n < max && a.walked(e, 1) === 0) n++; return n; };
const cooldowns = (a) => { shoot(a); const range = a.host.rangeCooldown; return [recharge(a), range]; };
const casts = (a, n, wait = 40) => { for (let i = 0; i < n; i++) shoot(a).step(wait); return a; };
const wind = (a, direction) => { a.host.weatherVane.direction = direction; };
const hurtBy = (a, cast) => { const before = a.host.hp; cast(); return a.host.hp - before; };

const CD = { times: 0.9 };

export const HERO_SCENARIOS = {
    // ── Fire ──
    f1: { hero: 'fire', want: CD, run: a => recharge(a) },
    f2: { hero: 'fire', want: 'more', run: a => reach(a, () => a.special().step(60)) },
    f3: { // someone who walks in after the explosions
        hero: 'fire', want: 'more',
        run: a => { a.special().step(60); const e = a.dummy(150, 0); a.step(200); return lost(e); },
    },
    // ── Water ──
    w1: { hero: 'water', want: CD, run: a => recharge(a) },
    w2: { hero: 'water', want: { times: 1.3 }, run: a => { const e = a.dummy(100, 0), x = e.x; a.special(); return e.x - x; } },
    w3: { hero: 'water', want: { times: 1.5 }, run: a => { const e = a.dummy(100, 0); a.special().step(90); return lost(e); } },
    // ── Ice ──
    i1: { hero: 'ice', want: CD, run: a => recharge(a) },
    i2: { hero: 'ice', want: { times: 1.5 }, run: a => { const e = a.dummy(200, 0, { speed: 2 }); a.special(); return stillFor(a, e); } },
    i3: { hero: 'ice', want: { times: 2 }, run: a => { const e = a.dummy(200, 0); a.special().step(3); return a.hitFor100(e); } },
    // ── Plant ──
    p1: { hero: 'plant', want: CD, run: a => recharge(a) },
    p2: { hero: 'plant', want: { times: 1.2 }, run: a => { a.host.hp = 5; return hurtBy(a, () => a.special()); } },
    p3: {
        hero: 'plant', want: 'more',
        run: a => { a.special().step(60); const e = a.dummy(30, 0); a.step(5); return lost(e); },
    },
    // ── Metal ──
    m1: { hero: 'metal', want: CD, run: a => recharge(a) },
    m2: { // how long touching an enemy does nothing
        hero: 'metal', want: { times: 1.5 },
        run: a => {
            const e = a.dummy(300, 0); a.special(); const hp = a.host.hp; let n = 0;
            while (n < 600 && a.host.hp === hp) { e.x = a.host.x + 20; e.y = a.host.y; a.step(1); n++; }
            return n;
        },
    },
    m3: { hero: 'metal', want: 'less', run: a => { const e = a.dummy(300, 0); a.special(); return e.x - a.host.x; } },
    // ── Gravity ──
    g1: {
        hero: 'gravity', want: CD,
        run: a => { a.host.gravityMass = 100; a.special().step(60); return recharge(a); },
    },
    g2: { // the hero walks away from what the hole pulls in
        hero: 'gravity', want: { times: 1.2, within: 0.05 },
        run: a => { a.host.gravityMass = 100; return reach(a, () => { a.special(); a.host.x += 1000; a.step(400); }, moved, 900); },
    },
    g3: {
        hero: 'gravity', want: { times: 1.5 },
        run: a => { a.host.gravityMass = 100; a.special().step(100); const e = a.dummy(100, 0); a.step(3); return a.hitFor100(e); },
    },
    // ── Void ──
    v1: { hero: 'void', want: CD, run: a => { strike(a); return a.host.meleeCooldown; } },
    v2: { hero: 'void', want: 'more', run: a => reach(a, () => a.press({ melee: true, aimAngle: Math.PI / 2 })) },
    v3: { hero: 'void', want: 'less', run: a => { a.dummy(60, 0).hp = 14000; strike(a).step(2); return a.alive(); } },
    // ── Psycho ──
    py1: { hero: 'psycho', want: CD, run: a => { a.dummy(100, 0); return cooldowns(a); } },
    py2: {
        hero: 'psycho', want: { times: 1.25 },
        run: a => { a.host.takeDamage(10); return a.host.hysteriaGauge; },
    },
    py3: {
        hero: 'psycho', want: 'more',
        run: a => {
            const list = Array.from({ length: 12 }, (_, i) => a.dummy(100 + i * 25, 0));
            a.host.hysteriaGauge = a.host.maxHysteria - 1;
            a.host.takeDamage(1); casts(a, 5, 20);
            return list.filter(e => lost(e) > 0).length;
        },
    },
    // ── Mirror ──
    mr1: { hero: 'mirror', want: CD, run: cooldowns },
    mr2: {
        hero: 'mirror', want: 'more',
        run: a => { const e = a.dummy(250, 0); a.special({ aimAngle: Math.PI }); a.enemyShot(100, 0, -8, 0); a.step(80); return lost(e); },
    },
    mr3: {
        hero: 'mirror', want: { times: 1.5, within: 0.05 },
        run: a => {
            a.special({ aimAngle: 0 }); const hp = a.host.hp; let n = 0;
            while (n < 600 && a.host.hp === hp) { if (n % 5 === 0) a.enemyShot(60, 0, -8, 0, 1); a.step(1, { aimAngle: 0 }); n++; }
            return n;
        },
    },
    // ── Smoke ──
    sm1: { hero: 'smoke', want: CD, run: cooldowns },
    sm2: {
        hero: 'smoke', also: ['sm3'], want: { times: 1.25, within: 0.08 },
        run: a => { a.within(() => HERO_LOGIC.smoke._spawnCloud(a.host, a.host.x, a.host.y)); return reach(a, () => a.step(5), e => a.hitFor100(e) > 101); },
    },
    sm3: {
        hero: 'smoke', want: { times: 1.2 },
        run: a => { const e = a.dummy(20, 0); a.within(() => HERO_LOGIC.smoke._spawnCloud(a.host, a.host.x, a.host.y)); a.step(3); return a.hitFor100(e); },
    },
    // ── Time ──
    t1: { hero: 'time', want: { times: 1.2, within: 0.05 }, run: a => { a.dummy(60, 0); strike(a); return a.host.chronoEnergy; } },
    t2: { hero: 'time', want: 'more', run: a => { const e = a.dummy(150, 0); a.step(150); return lost(e); } },
    t3: {
        hero: 'time', want: 'more',
        run: a => {
            a.dummy(300, 0); a.host.timelineBurden = 60; a.special(); const s = a.host.fractureShadows[0];
            const e = a.dummy(s.x - a.host.x + 20, s.y - a.host.y);
            s.hp = 0; a.step(2);
            return lost(e);
        },
    },
    // ── Love ──
    l1: { hero: 'love', want: { plus: 45 }, run: a => { const e = a.dummy(70, 0, { speed: 2 }); strike(a); return stillFor(a, e); } },
    l2: { hero: 'love', want: 'more', run: a => { const e = a.dummy(150, 0); a.step(150); return lost(e); } },
    l3: {
        hero: 'love', want: 'more',
        run: a => { a.dummy(150, 0); a.dummy(150, 60); a.host.hp = 20; a.special().step(60); return a.host.hp; },
    },
    // ── Spirit ──
    s1: { hero: 'spirit', want: { plus: 5 }, run: a => { a.host.hp = 20; return hurtBy(a, () => a.step(300)); } },
    s2: {
        hero: 'spirit', want: { times: 1.2, within: 0.05 },
        run: a => { a.host.innerPeace = 100; a.transform(); a.host.currentForm = 'ENLIGHTENED'; return reach(a, () => a.step(15)); },
    },
    s3: { // the second blow kills
        hero: 'spirit', want: 'more',
        run: a => {
            const alive = () => { a.host.hp = 0; a.step(1); return a.host.hp > 0 && !a.host.isDead ? 1 : 0; };
            const first = alive(); a.step(200);
            return first * 2 - (first ? alive() : 0);
        },
    },
    // ── Chance ──
    ch1: { hero: 'chance', want: { plus: 10 }, run: a => a.within(() => HERO_LOGIC.chance.luckOf(a.host)) },
    ch2: { hero: 'chance', want: 'more', run: a => { const e = a.dummy(120, 0); casts(a, 60); return lost(e); } },
    ch3: { hero: 'chance', want: 'more', run: a => { const e = a.dummy(120, 0, { hp: 1e9 }); casts(a, 300, 30); return lost(e); } },
    // ── Light ──
    lt1: { hero: 'light', want: CD, run: cooldowns },
    lt2: { hero: 'light', want: { times: 0.85 }, run: a => { const full = a.host.integrity; a.special(); return full - a.host.integrity; } },
    lt3: {
        hero: 'light', want: [{ times: 1.5, within: 0.05 }, { plus: 300 }],
        run: a => {
            const e = a.dummy(60, 0, { hp: 1e7 });
            const far = reach(a, () => a.special().step(60), o => a.hitFor100(o) > 101, 900);
            let n = 60; while (n < 1500 && a.hitFor100(e) > 101) { a.step(1); n++; }
            return [far, n];
        },
    },
    // ── Thorn ──
    th1: { hero: 'thorn', want: CD, run: cooldowns },
    th2: { hero: 'thorn', want: { times: 1.25 }, run: a => { const e = a.dummy(300, 0); a.bleed(e, a.host, 3); a.step(130); return lost(e); } },
    th3: {
        hero: 'thorn', want: 'more',
        run: a => { a.dummy(60, 0); a.host.hp = a.host.maxHp; a.special(); a.host.hp = 5; return hurtBy(a, () => a.step(900)); },
    },
    // ── Dream ──
    dr1: { hero: 'dream', want: CD, run: a => { a.host.lucidity = 100; return cooldowns(a); } },
    dr2: {
        hero: 'dream', want: { times: 1.25, within: 0.05 },
        run: a => { a.host.lucidity = 100; return reach(a, () => a.special().step(60), e => a.hitFor100(e) > 101); },
    },
    dr3: { // healed while phased out, and for how long shots pass through
        hero: 'dream', want: ['more', { plus: 60 }],
        run: a => {
            a.host.lucidity = 100; a.host.hp = 0; a.step(1); const start = a.host.hp; let n = 0;
            while (n < 600 && a.host.lucidStepTimer > 0) { a.step(1); n++; }
            return [a.host.hp - start, n];
        },
    },
    // ── Earth ──
    e1: { hero: 'earth', want: CD, run: a => { strike(a); return a.host.meleeCooldown; } },
    e2: { hero: 'earth', want: { times: 1.2, within: 0.05 }, run: a => reach(a, () => strike(a)) },
    e3: { hero: 'earth', want: { times: 2 }, run: a => { const e = a.dummy(40, 0); strike(a).step(40); return lost(e); } },
    // ── Sound ──
    so1: { hero: 'sound', want: CD, run: a => recharge(a) },
    so2: { hero: 'sound', want: { times: 1.125 }, run: a => { a.host.onBeat = true; const e = a.dummy(100, 0); shoot(a).step(15); return lost(e); } },
    so3: { // 4 s after CRESCENDO: twice the damage on the beat, the same off it
        hero: 'sound', want: { times: 2 },
        run: a => {
            const e = a.dummy(150, 0); a.special().step(240);
            const hp = e.hp; a.host.onBeat = true; shoot(a).step(40); return hp - e.hp;
        },
    },
    // ── Poison ──
    po1: { hero: 'poison', want: CD, run: a => recharge(a) },
    po2: { hero: 'poison', want: { times: 1.2 }, run: a => { const e = a.dummy(400, 0); e.poisonStacks = 50; a.step(100); return lost(e); } },
    po3: {
        hero: 'poison', want: 'more',
        run: a => { const e = a.dummy(300, 0, { hp: 100 }), o = a.dummy(400, 0); e.hp = 1; e.poisonStacks = 80; a.step(200); return lost(o); },
    },
    // ── Lightning ──
    lg1: { hero: 'lightning', want: CD, run: a => recharge(a) },
    lg2: {
        hero: 'lightning', want: { plus: 2 },
        run: a => { const list = Array.from({ length: 10 }, (_, i) => a.dummy(80 + i * 60, 0)); shoot(a).step(60); return list.filter(e => lost(e) > 0).length; },
    },
    lg3: {
        hero: 'lightning', want: 'less',
        run: a => { const e = a.dummy(250, 0, { speed: 0.5 }); let far = 0; for (let i = 0; i < 40; i++) { shoot(a); far += a.walked(e, 20); } return far; },
    },
    // ── Air ──
    a1: { hero: 'air', want: CD, run: a => recharge(a) },
    a2: { hero: 'air', want: { times: 1.3 }, run: a => { wind(a, 'EAST'); const e = a.dummy(100, 0), x = e.x; shoot(a).step(20); return e.x - x; } },
    a3: { hero: 'air', want: { times: 0.75 }, run: a => { const e = a.dummy(230, 0, { speed: 2 }); a.step(3); return a.walked(e, 40); } },
};

