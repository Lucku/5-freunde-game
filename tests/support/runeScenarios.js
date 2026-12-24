// One situation per altar convergence, for tests/convergenceRunes.test.js. Each
// is played twice from the same seed, with and without the rune, and returns
// what the rune's text promises: health lost, distance walked, gold, healing …
//
//   heroes  [host, partner?]   the host carries the rune
//   also    runes active in both runs
//   want    'more' | 'less' | { times } | { plus }, or a list of them for a
//           scenario that returns a list
//
// Measure the outcome, never a field the rune sets: several runes used to set
// fields that nothing read.
/* global HERO_LOGIC */

const lost = (e) => e.maxHp - e.hp;
const lostAll = (list) => list.reduce((sum, e) => sum + lost(e), 0);
const ring = (a, n, dx, r) => Array.from({ length: n }, (_, i) =>
    a.dummy(dx + r * Math.cos(i * 2 * Math.PI / n), r * Math.sin(i * 2 * Math.PI / n)));
const shoot = (a) => a.press({ shoot: true, aimAngle: 0 });
const strike = (a) => a.press({ melee: true });
const roll = (a) => a.step(1, { dash: true });
const wind = (a, direction) => { a.host.weatherVane.direction = direction; };
const gold = (a, n = 1, dx = 0) => { for (let i = 0; i < n; i++) a.dropGold(dx, 0); };
const cloud = (a) => a.within(() => HERO_LOGIC.smoke._spawnCloud(a.host, a.host.x, a.host.y));
const withCompanion = (a) => { a.partner._loveCompSpawn = 1; a.step(3); };
/** In the Sound biome, every press on the beat. */
const inSync = (a) => { a.rs.currentBiomeType = 'sound'; a.host.onBeat = true; };
/** The partner comes to `dx, dy` from the host and casts. */
const partnerCasts = (a, dx = 0, dy = 60) => {
    a.partner.x = a.host.x + dx;
    a.partner.y = a.host.y + dy;
    a.partner.lucidity = 100;
    a.partnerDoes({ special: true });
};
/** Mirror throws one enemy shot back at a dummy. */
const reflectAt = (a) => {
    const e = a.dummy(250, 0);
    a.special({ aimAngle: Math.PI });
    a.enemyShot(100, 0, -8, 0);
    return e;
};
const SLOT_TIER = { BAD: 0, MEH: 1, GOOD: 2, DIAMOND: 3, JACKPOT: 4 };
const R = 'RED', G = 'GREEN', B = 'BLUE';
const FLASKS = [[], [R], [B], [G], [R, R], [B, B], [G, G], [R, B], [R, G], [B, G]];

export const SCENARIOS = {
    // ── Base heroes ──
    c1: {
        heroes: ['water'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special(); const hit = lost(e); a.step(200); return lost(e) - hit; },
    },
    c2: {
        heroes: ['metal'], want: 'less',
        run: a => {
            const e = a.dummy(45, 0, { speed: 2 }); a.special().step(30); a.host.x -= 500; return a.walked(e, 60);
        },
    },
    c3: {
        heroes: ['fire'], want: 'less',
        run: a => { const e = a.dummy(150, 0, { speed: 2 }); a.special(); return a.walked(e, 50); },
    },
    c4: {
        heroes: ['plant'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special().step(180); return lost(e); },
    },
    c5: {
        heroes: ['metal'], want: 'more',
        run: a => { const e = a.dummy(150, 0); a.special().step(60); return lost(e); },
    },
    c6: {
        heroes: ['ice'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special().step(5); return e.x - a.host.x; },
    },
    c7: {
        heroes: ['water'], want: 'more',
        run: a => { a.dummy(100, 0); a.dummy(0, 100); a.dummy(-100, 0); a.host.hp = 10; a.special(); return a.host.hp; },
    },
    c8: {
        heroes: ['water'], want: 'more',
        run: a => { a.dummy(100, 0); a.host.hp = 10; a.special(); return a.host.hp; },
    },
    c9: {
        heroes: ['plant'], want: 'less',
        run: a => { const e = a.dummy(100, 0, { speed: 2 }); a.special().step(12); return a.walked(e, 40); },
    },
    c10: {
        heroes: ['plant'], want: 'less',
        run: a => {
            a.special().step(60); a.dummy(25, 0, { speed: 1, damage: 10 }); return a.hostLoses(() => a.step(30));
        },
    },
    c11: {
        heroes: ['earth'], want: 'more',
        run: a => { const e = a.dummy(75, 50); roll(a); a.step(45, { x: 1 }); return lost(e); },
    },
    c12: {
        heroes: ['earth'], want: { times: 0.5 },
        run: a => {
            const e = a.dummy(60, 0, { speed: 2 }); a.press({ melee: true }); a.host.x -= 400; return a.walked(e, 60);
        },
    },
    c13: {
        heroes: ['earth'], want: 'more',
        run: a => {
            roll(a); a.step(40, { x: 1 }); const e = a.dummy(60, 0); e.frozenTimer = 300; a.step(12, { x: 1 });
            return lost(e);
        },
    },
    c14: {
        heroes: ['earth'], want: 'more',
        run: a => {
            roll(a); a.step(40, { x: 1 }); a.dummy(60, 0, { damage: 0 }); a.host.hp = 50; a.step(12, { x: 1 });
            return a.host.hp;
        },
    },
    c15: {
        heroes: ['earth'], want: { times: 0.5 },
        run: a => { roll(a); a.step(3); a.dummy(10, 0, { damage: 10 }); return a.hostLoses(() => a.step(20)); },
    },
    c16: {
        heroes: ['fire'], want: 'more',
        run: a => { const e = a.dummy(150, 0); a.special().step(60); return lost(e); },
    },
    c17: {
        heroes: ['lightning'], want: { times: 2 },
        run: a => {
            const e = a.dummy(100, 0); e.frozenTimer = 300; a.press({ shoot: true, aimAngle: 0 }).step(20); return lost(e);
        },
    },
    c18: {
        heroes: ['lightning'], want: 'more',
        run: a => {
            const e = [100, 160, 220].map(x => a.dummy(x, 0)); a.press({ shoot: true, aimAngle: 0 }).step(60);
            return lostAll(e);
        },
    },
    c19: {
        heroes: ['water'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special(); return lost(e); },
    },
    c20: {
        heroes: ['plant'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special().step(30); return lost(e); },
    },
    c21: {
        heroes: ['earth'], want: 'more',
        run: a => {
            const e = a.dummy(60, 0);
            const o = ring(a, 8, 60, 170);
            a.press({ melee: true }).step(60); return lost(e) + lostAll(o);
        },
    },
    c22: { // over 3 seconds
        heroes: ['air'], want: 'more',
        run: a => {
            wind(a, 'EAST'); const e = a.dummy(100, 0); shoot(a).step(20);
            const hit = lost(e); a.step(200); return lost(e) - hit;
        },
    },
    c23: {
        heroes: ['air'], want: { times: 1.5 },
        run: a => { wind(a, 'EAST'); const e = a.dummy(100, 0), x = e.x; shoot(a).step(20); return e.x - x; },
    },
    c24: {
        heroes: ['air'], want: 'more',
        run: a => { wind(a, 'EAST'); const e = a.dummy(100, 0); e.frozenTimer = 300; shoot(a).step(20); return lost(e); },
    },
    c25: {
        heroes: ['air'], want: 'more',
        run: a => {
            wind(a, 'EAST'); a.dummy(100, 0); a.host.hp = 10; for (let i = 0; i < 20; i++) shoot(a).step(5);
            return a.host.hp;
        },
    },
    c26: { // over time
        heroes: ['air'], want: 'more',
        run: a => {
            wind(a, 'EAST'); const e = a.dummy(100, 0); shoot(a).step(20);
            const hit = lost(e); a.step(200); return lost(e) - hit;
        },
    },
    c27: {
        heroes: ['air'], want: 'more',
        run: a => {
            wind(a, 'EAST'); const e = a.dummy(150, 0, { type: 'SHOOTER' }); let astray = 0;
            for (let i = 0; i < 40; i++) {
                e.frozenTimer = e.shootCooldown = 0;
                shoot(a);
                for (const p of a.enemyShots()) astray += Math.abs(p.velocity.y);
                a.step(5);
            }
            return astray;
        },
    },
    c28: {
        heroes: ['air'], want: 'more',
        run: a => { wind(a, 'EAST'); const e = a.dummy(100, 0); shoot(a).step(20); return lost(e); },
    },
    // ── Champions of Chaos ──
    c30: {
        heroes: ['gravity'], want: 'more',
        run: a => { a.host.gravityMass = 100; const e = a.dummy(60, 0); a.special().step(120); return lost(e); },
    },
    c31: {
        heroes: ['gravity'], want: 'more',
        run: a => {
            a.host.gravityMass = 100; const e = a.dummy(300, 0, { type: 'BRUTE' }); a.special().step(290); return lost(e);
        },
    },
    c32: {
        heroes: ['void'], want: 'less',
        run: a => {
            const e = a.dummy(60, 0); e.hp = 20000; e.frozenTimer = 300; a.press({ melee: true }).step(2); return a.alive();
        },
    },
    c33: {
        heroes: ['gravity'], want: 'more',
        run: a => {
            a.host.gravityMass = 100; a.special().step(60); const e = a.dummy(60, 0); a.special(); return lost(e);
        },
    },
    c34: {
        heroes: ['void'], also: ['v3'], want: 'more',
        run: a => {
            const e = a.dummy(60, 0); e.hp = 1000;
            const far = ring(a, 40, 60, 220); // beyond the reach of the Echoes
            a.press({ melee: true }).step(60);
            return lostAll(far);
        },
    },
    // ── Echos of Eternity ──
    cl1: {
        heroes: ['love'], want: 'more',
        run: a => { a.host._loveCompSpawn = 1e6; const e = a.dummy(70, 0); strike(a).step(120); return lost(e); },
    },
    cl2: {
        heroes: ['love'], want: 'less',
        run: a => {
            a.host._loveCompSpawn = 1e6; const e = a.dummy(100, 0); shoot(a).step(20); return e._loveCharmed || 0;
        },
    },
    cl3: {
        heroes: ['love'], want: 'more',
        run: a => {
            a.host._loveCompSpawn = 1e6; const e = a.dummy(400, 0), o = a.dummy(400, 100); a.special().step(120);
            return lost(e) + lost(o);
        },
    },
    cl4: {
        heroes: ['love'], want: 'less',
        run: a => { const e = a.dummy(400, -150), o = a.dummy(400, 150); a.special().step(80); return o.y - e.y; },
    },
    cl5: {
        heroes: ['love'], want: 'more',
        run: a => {
            a.host._loveCompSpawn = 1; a.host.hp = 20;
            // walks over to the first flower
            a.each = () => { const f = a.host._loveFlowers[0]; if (f) { a.host.x = f.x; a.host.y = f.y; } };
            a.step(300);
            return a.host.hp;
        },
    },
    cl6: {
        heroes: ['love'], want: 'less',
        run: a => { const e = a.dummy(70, 0); strike(a); return e.x - a.host.x; },
    },
    cl7: {
        heroes: ['love'], want: 'less',
        run: a => { const e = a.dummy(70, 0, { speed: 2 }); strike(a); a.host.x -= 400; return a.walked(e, 200); },
    },
    'cl7/restart': { // the charm would be over after 117 steps
        id: 'cl7', heroes: ['love', 'time'], want: 'more',
        run: a => {
            const e = a.dummy(70, 0, { speed: 2 }); strike(a).step(80);
            a.partner.x = e.x + 60; a.partner.y = e.y;
            a.partnerDoes({ melee: true });
            a.partner.y -= 600; a.host.x -= 400;
            a.step(45);
            return a.walked(e, 40) === 0 ? 1 : 0;
        },
    },
    ct1: {
        heroes: ['time'], want: 'more',
        run: a => { const e = a.dummy(200, 0), o = a.dummy(200, 60); a.step(420); return lost(e) + lost(o); },
    },
    ct2: {
        heroes: ['time'], want: 'less',
        run: a => { const e = a.dummy(70, 0); strike(a).step(40); return e.x - a.host.x; },
    },
    ct3: {
        heroes: ['time'], want: 'more',
        run: a => { const e = a.dummy(600, 0); a.special().step(175); return lost(e); },
    },
    ct4: {
        heroes: ['time'], want: { times: 0 },
        run: a => { const e = a.dummy(70, 0, { speed: 2 }); strike(a); return a.walked(e, 80); },
    },
    ct5: {
        heroes: ['time'], want: { times: 0.85 },
        run: a => {
            const e = a.dummy(200, 0); a.step(300); a.host.activeEchoes = []; e.x = a.host.x + 10;
            return a.hostLoses(() => a.step(10));
        },
    },
    ct6: {
        heroes: ['time'], want: { times: 0 },
        run: a => { const e = a.dummy(600, 0, { speed: 2 }); a.special(); return a.walked(e, 44); },
    },
    ct7: {
        heroes: ['time'], want: 'more',
        run: a => { const e = a.dummy(500, 0); a.step(400); return lost(e); },
    },
    // ── Faith of Fortune: Spirit ──
    cv_s_f: {
        heroes: ['spirit'], want: 'more',
        run: a => { const e = a.dummy(100, 0); shoot(a).step(200); return lost(e); },
    },
    cv_s_w: {
        heroes: ['spirit'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.host.hp = 50; a.step(200); return e.x - a.host.x; },
    },
    cv_s_i: {
        heroes: ['spirit'], want: { times: 0.5 },
        run: a => { const e = a.dummy(250, 0, { speed: 2 }); return a.walked(e, 60); },
    },
    cv_s_p: {
        heroes: ['spirit'], want: 'more',
        run: a => { const e = a.dummy(45, 0); a.step(600); return lost(e); },
    },
    cv_s_m: {
        heroes: ['spirit'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.dummy(-10, 0); a.step(30); return lost(e); },
    },
    cv_s_a: {
        heroes: ['spirit'], want: { times: 0.8, within: 0.05 },
        run: a => {
            const e = a.dummy(0, 0); a.host.hp = a.host.maxHp = 1e6; a.each = () => { e.x = a.host.x + 5; e.y = a.host.y; };
            return a.hostLoses(() => { for (let i = 0; i < 30; i++) a.step(20, { x: i % 2 ? 1 : -1 }); });
        },
    },
    cv_s_e: {
        heroes: ['spirit'], want: 'less',
        run: a => { shoot(a); const x = a.host.x; a.each = () => { a.host.x -= 5; }; a.step(15); return x - a.host.x; },
    },
    cv_s_l: {
        heroes: ['spirit'], want: 'more',
        run: a => {
            a.dummy(100, 0); const o = a.dummy(100, 120); for (let i = 0; i < 10; i++) shoot(a).step(20); return lost(o);
        },
    },
    cv_s_ch: {
        heroes: ['spirit'], want: 'more',
        run: a => { a.host.hp = 20; a.step(600); return a.host.hp; },
    },
    cv_s_ch2: {
        id: 'cv_s_ch', heroes: ['chance'], want: 'more',
        run: a => { a.host.luck = 100; a.host.hp = 20; a.step(600); return a.host.hp; },
    },
    // ── Faith of Fortune: Chance ──
    cv_ch_w: {
        heroes: ['chance'], want: 'more',
        run: a => { a.host.hp = 10; gold(a, 100); a.step(5); return a.host.hp; },
    },
    cv_ch_i: {
        heroes: ['chance'], want: { times: 2, within: 0.25 },
        run: a => {
            a.host.gold = 0;
            for (let i = 0; i < 40; i++) {
                const e = a.dummy(100, 0, { hp: 1 });
                e.frozenTimer = 300;
                a.step(1);
                a.within(() => a.fx.harm(e, 5, a.host));
                a.step(1);
            }
            const g = a.gold(); return g;
        },
    },
    cv_ch_p: {
        heroes: ['chance'], want: { plus: 10 },
        run: a => { a.host.gold = 1000; a.gs.wave++; a.step(2); return a.host.gold; },
    },
    cv_ch_m: {
        heroes: ['chance'], want: 'more',
        run: a => { a.host.gold = 0; gold(a, 5, 60); a.step(5); return a.host.gold; },
    },
    cv_ch_a: {
        heroes: ['chance'], want: { times: 1.5 },
        run: a => { gold(a, 1); a.step(3); const x = a.host.x; a.step(60, { x: 1 }); return a.host.x - x; },
    },
    cv_ch_e: {
        heroes: ['chance'], want: 'less',
        run: a => { const e = a.dummy(250, 0, { speed: 2 }); gold(a, 40); a.step(2); return a.walked(e, 50); },
    },
    cv_ch_l: {
        heroes: ['chance'], want: 'more',
        run: a => { const e = a.dummy(250, 0); gold(a, 3); a.step(3); return lost(e); },
    },
    cv_ch_f: {
        heroes: ['chance'], want: 'more',
        run: a => { a.host.critChance = 1; const e = a.dummy(250, 45); shoot(a).step(200); return lost(e); },
    },
    // ── Symphony of Sickness: Sound ──
    cv_so_f: {
        heroes: ['sound'], want: 'more',
        run: a => { const e = a.dummy(150, 0); a.special().step(160); return lost(e); },
    },
    cv_so_i: {
        heroes: ['sound'], want: { times: 0 },
        run: a => { const e = a.dummy(150, 0, { speed: 2 }); a.special().step(22); return a.walked(e, 60); },
    },
    cv_so_p: {
        heroes: ['sound'], want: { plus: 3 },
        run: a => {
            a.host.hp = 20; a.dummy(150, 0); a.dummy(-150, 0); a.dummy(0, 200); a.special().step(40); return a.host.hp;
        },
    },
    cv_so_m: {
        heroes: ['sound'], want: { times: 0.7 },
        run: a => { inSync(a); a.host.syncMeter = 100; a.step(2); a.dummy(5, 0); return a.hostLoses(() => a.step(10)); },
    },
    cv_so_w: {
        heroes: ['sound'], want: 'less',
        run: a => { inSync(a); let n = 0; while (!a.host.syncStateActive && n < 40) { shoot(a).step(1); n++; } return n; },
    },
    cv_so_po: {
        heroes: ['sound'], want: 'more',
        run: a => { const e = a.dummy(150, 0, { hp: 5000 }); a.special().step(160); return lost(e); },
    },
    // ── Symphony of Sickness: Poison ──
    cv_po_w: {
        heroes: ['water'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special().step(180); return lost(e); },
    },
    cv_po_f: {
        heroes: ['poison'], want: 'more',
        run: a => { const e = a.dummy(300, 0, { hp: 5000 }); e.poisonStacks = 90; a.step(100); return lost(e); },
    },
    cv_po_i: {
        heroes: ['poison'], want: { times: 2, within: 0.05 },
        run: a => {
            const e = a.dummy(300, 0, { hp: 5000 }); e.poisonStacks = 10; e.frozenTimer = 600; a.step(31); return lost(e);
        },
    },
    cv_po_p: {
        heroes: ['poison'], want: 'more',
        run: a => {
            a.host.hp = 20;
            for (let i = 0; i < 10; i++) { const e = a.dummy(300, i * 40, { hp: 1000 }); e.hp = 1; e.poisonStacks = 50; }
            a.step(40); return a.host.hp;
        },
    },
    cv_po_m: {
        heroes: ['poison'], want: { times: 1.25 },
        run: a => { const e = a.dummy(300, 0); e.poisonStacks = 50; a.step(60); return a.hitFor100(e); },
    },
    // ── Disciples of Deception ──
    cv_dod_psy_fire: {
        heroes: ['psycho'], want: 'more',
        run: a => { const e = a.dummy(200, 0); a.special().step(130); return lost(e); },
    },
    cv_dod_psy_ice: {
        heroes: ['psycho'], want: 'less',
        run: a => { const e = a.dummy(300, 0, { speed: 2 }); a.special(); return a.walked(e, 28); },
    },
    cv_dod_psy_lightning: {
        heroes: ['psycho'], want: { times: 1.5 },
        run: a => { const e = a.dummy(200, 0), o = a.dummy(300, 0); a.special(); return lost(e) + lost(o); },
    },
    cv_dod_psy_time: {
        heroes: ['psycho'], want: [{ times: 1.5 }, 'less'],
        run: a => {
            const e = a.dummy(400, 0, { speed: 3 }); a.confuse(e, a.host); const w = a.walked(e, 60);
            a.host.hysteriaGauge = a.host.maxHysteria - 1; a.dummy(300, 300).hp = 0; a.step(2); let n = 0;
            while (a.host.hysteriaActive && n < 900) { a.step(1); n++; } return [n, w];
        },
    },
    cv_dod_mir_water: {
        heroes: ['mirror'], want: 'more',
        run: a => { const e = reflectAt(a); a.step(60); return e.x - a.host.x; },
    },
    cv_dod_mir_metal: {
        heroes: ['mirror'], want: { times: 0.7 },
        run: a => { a.special().step(1); a.dummy(5, 0); return a.hostLoses(() => a.step(5)); },
    },
    cv_dod_mir_lightning: {
        heroes: ['mirror'], want: 'more',
        run: a => {
            reflectAt(a); const o = a.dummy(250, 150), q = a.dummy(250, -150); a.step(60);
            return Math.min(lost(o), lost(q));
        },
    },
    cv_dod_mir_air: {
        heroes: ['mirror'], want: 'more',
        run: a => {
            a.dummy(200, 0, { hp: 1 }); const e = a.dummy(300, 90); a.special({ aimAngle: 0 }).step(100); return lost(e);
        },
    },
    cv_dod_smk_fire: {
        heroes: ['smoke'], want: { plus: 60 },
        run: a => { const e = a.dummy(45, 0); a.press({ dash: true, x: -1 }).step(5); return lost(e); },
    },
    cv_dod_smk_poison: {
        heroes: ['smoke'], want: { plus: 20 },
        run: a => { const e = a.dummy(45, 0); a.press({ dash: true, x: -1 }).step(400); return lost(e); },
    },
    cv_dod_smk_plant: {
        heroes: ['smoke'], want: { plus: 4 },
        run: a => { a.host.hp = 20; cloud(a); a.step(121); return a.host.hp; },
    },
    cv_dod_smk_earth: {
        heroes: ['smoke'], want: { times: 0 },
        run: a => {
            cloud(a); a.dummy(50, 0, { type: 'SHOOTER' }); let most = 0;
            for (let i = 0; i < 200; i++) { a.step(1); most = Math.max(most, a.enemyShots().length); } return most;
        },
    },
    cv_dod_trio: {
        heroes: ['psycho'], want: [{ plus: 25 }, { plus: 25 }, { plus: 25 }],
        run: a => {
            const c = a.dummy(300, 0), b = a.dummy(300, 100), m = a.dummy(300, 200); a.confuse(c, a.host);
            a.fx.blind(b, 60); a.fx.markReflected(m, 30); a.step(2); return [c, b, m].map(a.hitFor100);
        },
    },
    // ── Radiance of Ruin: Light ──
    cv_ror_lit_water: {
        heroes: ['water'], want: { times: 1.3 },
        run: a => { const e = a.dummy(100, 0); a.special().step(290); return a.hitFor100(e); },
    },
    cv_ror_lit_plant: {
        heroes: ['plant', 'light'], want: { times: 1.3 },
        run: a => {
            const e = a.dummy(100, 0, { type: 'BASIC' }); a.within(() => 0); a.reveal(e); a.special().step(30);
            return lost(e);
        },
    },
    cv_ror_lit_earth: {
        heroes: ['earth', 'light'], want: 'more',
        run: a => {
            a.partnerDoes({ special: true }); const e = a.dummy(a.host.meleeRadius * 1.1, 0); a.press({ melee: true });
            return lost(e);
        },
    },
    cv_ror_lit_lightning: {
        heroes: ['lightning', 'light'], want: { times: 1.5 },
        run: a => { const e = a.dummy(150, 0); a.reveal(e); a.special().step(200); return lost(e); },
    },
    cv_ror_lit_gravity: {
        heroes: ['gravity', 'light'], want: 'more',
        run: a => {
            a.host.gravityMass = 100; const e = a.dummy(250, 0, { type: 'BRUTE' }); a.reveal(e); a.special().step(260);
            return 1750 - e.x;
        },
    },
    cv_ror_lit_void: {
        heroes: ['void', 'light'], want: { plus: 40 },
        run: a => { const e = a.dummy(300, 0); a.reveal(e); e.glitched = true; a.step(2); return a.hitFor100(e); },
    },
    cv_ror_lit_time: {
        heroes: ['time', 'light'], want: { plus: 10 },
        run: a => { a.partner.integrity = 50; a.dummy(80, 0); a.dummy(-80, 0); strike(a); return a.partner.integrity; },
    },
    cv_ror_lit_air: {
        heroes: ['air'], want: { times: 1.3 },
        run: a => { wind(a, 'SOUTH'); const e = a.dummy(150, 0); a.special().step(20); return a.hitFor100(e); },
    },
    cv_ror_lit_spirit: {
        heroes: ['spirit'], want: { times: 1.3 },
        run: a => { a.host.innerPeace = 100; const e = a.dummy(100, 0); a.special().step(20); return a.hitFor100(e); },
    },
    cv_ror_lit_chance: {
        heroes: ['chance', 'light'], want: 'more',
        run: a => {
            a.partnerDoes({ special: true }); let sum = 0;
            for (let i = 0; i < 20; i++) { a.special(); sum += SLOT_TIER[a.host.slotMachine.outcome]; a.host.slotMachine.active = false; }
            return sum;
        },
    },
    cv_ror_lit_sound: {
        heroes: ['sound'], want: { times: 1.3 },
        run: a => { const e = a.dummy(150, 0); a.special().step(60); return a.hitFor100(e); },
    },
    cv_ror_lit_poison: {
        heroes: ['poison'], want: { plus: 30 },
        run: a => {
            return FLASKS.map(flasks => {
                a.gs.enemies.length = 0;
                a.host.poisonFlasks = flasks;
                const e = a.dummy(100, 0);
                a.special({ aimAngle: 0 });
                let best = 0;
                for (let i = 0; i < 12; i++) { a.step(10); best = Math.max(best, a.hitFor100(e)); }
                return best;
            });
        },
    },
    cv_ror_lit_fire: {
        heroes: ['light'], want: 'more',
        run: a => { a.step(30, { x: 1 }); const e = a.dummy(-60, 0); a.step(40, { x: 1 }).step(200); return lost(e); },
    },
    cv_ror_lit_ice: {
        heroes: ['light'], want: { times: 0 },
        run: a => { const e = a.dummy(300, 0, { speed: 2 }); a.special(); return a.walked(e, 50); },
    },
    cv_ror_lit_metal: {
        heroes: ['light'], want: [{ plus: 15 }, { plus: -120 }],
        run: a => {
            a.host.integrity = 0; a.press({ shoot: true }); const hp = a.host.hp; let n = 0;
            while (a.host.civilianForm && n < 900) { a.step(1); n++; } return [hp, n];
        },
    },
    cv_ror_lit_love: {
        heroes: ['light', 'love'], want: { plus: 5 },
        run: a => { withCompanion(a); a.host.hp = 20; a.special(); return a.host.hp; },
    },
    cv_ror_lit_psycho: {
        heroes: ['light'], want: 'more',
        run: a => { const e = a.dummy(200, 0); a.special(); return a.walked(e, 400); },
    },
    cv_ror_lit_mirror: {
        heroes: ['mirror'], want: { times: 1.3 },
        run: a => { const e = reflectAt(a); a.step(80); return a.hitFor100(e); },
    },
    cv_ror_lit_smoke: {
        heroes: ['smoke', 'light'], want: { times: 1.3 },
        run: a => { partnerCasts(a); cloud(a); const e = a.dummy(50, 0); a.step(5); return a.hitFor100(e); },
    },
    cv_ror_lit_thr: {
        heroes: ['thorn', 'light'], want: { times: 1.3 },
        run: a => { partnerCasts(a); a.special(); const e = a.dummy(150, 0); a.step(40); return a.hitFor100(e); },
    },
    cv_ror_lit_drm: {
        heroes: ['light', 'dream'], want: { times: 1.3 },
        run: a => {
            a.host.integrity = 0; a.partner.lucidity = 100; const e = a.dummy(200, 0); a.special().step(2);
            return a.hitFor100(e);
        },
    },
    // ── Radiance of Ruin: Thorn ──
    cv_ror_thr_water: {
        heroes: ['water'], want: 'more',
        run: a => { const e = a.dummy(100, 0); a.special().step(180); return lost(e); },
    },
    cv_ror_thr_metal: {
        heroes: ['metal', 'thorn'], want: 'more',
        run: a => {
            const e = a.dummy(45, 0, { speed: 2 }); a.bleed(e, a.partner, 3); a.host.hp = 10; a.special().step(60);
            return a.host.hp;
        },
    },
    cv_ror_thr_gravity: {
        heroes: ['gravity', 'thorn'], want: 'more',
        run: a => {
            a.host.gravityMass = 100; const e = a.dummy(250, 0, { type: 'BRUTE' }); a.bleed(e, a.partner, 1);
            a.special().step(260); return 1750 - e.x;
        },
    },
    cv_ror_thr_void: {
        heroes: ['void'], want: 'more',
        run: a => { const e = a.dummy(300, 0); e.glitched = true; a.step(120); return lost(e); },
    },
    cv_ror_thr_love: {
        heroes: ['love'], want: { times: 1.5 },
        run: a => { a.host._loveCompSpawn = 1; a.host.hp = 20; const e = a.dummy(250, 0); a.step(300); return lost(e); },
    },
    cv_ror_thr_air: {
        heroes: ['air'], want: 'more',
        run: a => { wind(a, 'SOUTH'); const e = a.dummy(500, 0); a.special({ aimAngle: 0 }).step(390); return lost(e); },
    },
    cv_ror_thr_spirit: {
        heroes: ['spirit'], want: { times: 1.5 },
        run: a => { const e = a.dummy(100, 0); shoot(a).step(30); return lost(e); },
    },
    cv_ror_thr_sound: {
        heroes: ['sound', 'thorn'], want: { times: 1.25 },
        run: a => {
            const e = a.dummy(150, 0); a.special().step(20); a.bleed(e, a.partner, 3); const hp = e.hp; a.step(130);
            return hp - e.hp;
        },
    },
    cv_ror_thr_fire: {
        heroes: ['thorn'], want: 'more',
        run: a => { const e = a.dummy(300, 0); a.bleed(e, a.host, 1); a.step(200); return lost(e); },
    },
    cv_ror_thr_ice: {
        heroes: ['thorn'], want: { times: 0 },
        run: a => { const e = a.dummy(300, 0, { speed: 2 }); a.bleed(e, a.host, 5); return a.walked(e, 50); },
    },
    cv_ror_thr_plant: {
        heroes: ['thorn'], want: ['more', { times: 1.5 }],
        run: a => {
            a.host.hp = 30; a.special(); const near = a.host.hp; a.dummy(100, 0); a.step(32);
            const healed = a.host.hp - near; const far = a.dummy(300, 0); a.step(60); return [lost(far), healed];
        },
    },
    cv_ror_thr_earth: {
        heroes: ['thorn'], want: { times: 0.5 },
        run: a => { a.transform(); a.host.hp = 40; a.step(1); a.dummy(5, 0); return a.hostLoses(() => a.step(20)); },
    },
    cv_ror_thr_lightning: {
        heroes: ['thorn'], want: 'more',
        run: a => {
            const e = a.dummy(300, 0), o = a.dummy(300, 150); a.bleed(e, a.host, 2); a.step(130); return lost(o);
        },
    },
    cv_ror_thr_chance: {
        heroes: ['thorn'], want: 'more',
        run: a => {
            a.host.maxHp = 100000; a.host.hp = 100;
            for (let i = 0; i < 80; i++) a.dummy(300, i * 5 - 200, { hp: 1000 }).hp = 0.001; a.special().step(40);
            for (const e of a.gs.enemies) e.hp = 0; a.step(3); return a.host.hp;
        },
    },
    cv_ror_thr_poison: {
        heroes: ['thorn'], want: 'more',
        run: a => { const e = a.dummy(300, 0); a.bleed(e, a.host, 1); a.step(200); return lost(e); },
    },
    cv_ror_thr_time: {
        heroes: ['thorn'], want: 'more',
        run: a => { const e = a.dummy(300, 0); a.bleed(e, a.host, 1); a.step(700); return lost(e); },
    },
    cv_ror_thr_psycho: {
        heroes: ['psycho'], want: 'more',
        run: a => { const e = a.dummy(300, 0); a.special().step(150); return lost(e); },
    },
    cv_ror_thr_mirror: {
        heroes: ['mirror'], want: 'more',
        run: a => { const e = reflectAt(a); a.step(200); return lost(e); },
    },
    cv_ror_thr_smoke: {
        heroes: ['smoke', 'thorn'], want: 'more',
        run: a => { partnerCasts(a, -240); cloud(a); const e = a.dummy(50, 0); a.step(200); return lost(e); },
    },
    cv_ror_thr_drm: {
        heroes: ['dream'], want: 'more',
        run: a => { const e = a.dummy(300, 0); a.drowse(e, a.host, 2); a.step(200); return lost(e); },
    },
    // ── Radiance of Ruin: Dream ──
    cv_ror_drm_water: {
        heroes: ['water'], want: { times: 0.7 },
        run: a => { const e = a.dummy(100, 0, { speed: 2 }); a.special().step(2); return a.walked(e, 60); },
    },
    cv_ror_drm_plant: {
        heroes: ['plant'], want: { times: 0.7 },
        run: a => { const e = a.dummy(100, 0, { speed: 2 }); a.special().step(20); return a.walked(e, 60); },
    },
    cv_ror_drm_metal: {
        heroes: ['metal'], want: { times: 0.7 },
        run: a => { const e = a.dummy(180, 0, { speed: 0.4 }); a.special().step(130); return a.walked(e, 120); },
    },
    cv_ror_drm_earth: {
        heroes: ['earth'], want: { times: 0.7 },
        run: a => {
            const e = a.dummy(60, 0, { speed: 2 }); a.press({ melee: true }); a.host.x -= 400; return a.walked(e, 60);
        },
    },
    cv_ror_drm_lightning: {
        heroes: ['lightning'], want: { times: 0.7 },
        run: a => {
            const e = a.dummy(100, 0, { speed: 2 }); a.host.staticCharge = 100;
            a.press({ shoot: true, aimAngle: 0 }).step(60); a.host.x -= 400; return a.walked(e, 40);
        },
    },
    cv_ror_drm_gravity: {
        heroes: ['gravity', 'dream'], want: { plus: 5 },
        run: a => {
            a.host.gravityMass = 100; a.partner.lucidity = 20; a.dummy(10, 0); a.special().step(60);
            return a.partner.lucidity;
        },
    },
    cv_ror_drm_chance: {
        heroes: ['chance', 'dream'], want: { times: 0.5 },
        run: a => {
            a.partner.x = a.host.x; a.partner.y = a.host.y; a.partner.lucidity = 100; a.partnerDoes({ special: true });
            a.special(); return a.host.specialCooldown;
        },
    },
    cv_ror_drm_sound: {
        heroes: ['sound', 'dream'], want: 'less',
        run: a => {
            const e = a.dummy(300, 0, { speed: 2 }); a.drowse(e, a.partner, 1); a.special(); return a.walked(e, 150);
        },
    },
    cv_ror_drm_poison: {
        heroes: ['poison', 'dream'], want: { times: 1.5 },
        run: a => {
            const e = a.dummy(300, 0); e.poisonStacks = 5; a.drowse(e, a.partner, 1); a.step(31); return lost(e);
        },
    },
    cv_ror_drm_fire: {
        heroes: ['fire', 'dream'], want: { times: 1.5 },
        run: a => {
            const e = a.dummy(200, 0); a.drowse(e, a.partner, 5); a.press({ shoot: true, aimAngle: 0 }).step(40);
            return lost(e);
        },
    },
    cv_ror_drm_ice: {
        heroes: ['ice'], want: 'less',
        run: a => { const e = a.dummy(400, 0, { speed: 2 }); e.frozenTimer = 10; a.step(15); return a.walked(e, 60); },
    },
    cv_ror_drm_void: {
        heroes: ['dream'], want: 'more',
        run: a => {
            a.host.hp = 0; a.step(1); a.host.lucidStepTimer = 1; a.step(3); a.host.hp = 0; a.step(2); return a.host.hp;
        },
    },
    cv_ror_drm_air: {
        heroes: ['dream'], want: { times: 1.25 },
        run: a => {
            a.host.lucidity = 100; a.special().step(2); const x = a.host.x; a.step(25, { x: 1 }); return a.host.x - x;
        },
    },
    cv_ror_drm_spirit: {
        heroes: ['dream', 'spirit'], want: { plus: 0.5 },
        run: a => {
            a.each = () => { a.partner.currentForm = 'ENLIGHTENED'; }; a.host.lucidity = 0; a.step(60);
            return a.host.lucidity;
        },
    },
    cv_ror_drm_time: {
        heroes: ['dream'], want: ['less', 'more'],
        run: a => {
            a.host.lucidity = 100; const e = a.dummy(700, 0, { speed: 1 }), low = a.dummy(0, 700); a.transform();
            const far = a.walked(e, 640); a.host.hp = a.host.maxHp; a.step(300); low.hp = 1000; a.step(2); a.hitFor100(low);
            return [far, low.hp <= 0 ? 1 : 0];
        },
    },
    cv_ror_drm_love: {
        heroes: ['dream', 'love'], want: { plus: 1 },
        run: a => { withCompanion(a); a.host.lucidity = 0; a.step(60); return a.host.lucidity; },
    },
    cv_ror_drm_psycho: {
        heroes: ['psycho'], want: 'less',
        run: a => { const e = a.dummy(400, 0, { speed: 5 }); a.confuse(e, a.host); a.step(1); return a.walked(e, 40); },
    },
    cv_ror_drm_mirror: {
        heroes: ['mirror', 'dream'], want: { plus: 5 },
        run: a => {
            a.partner.lucidity = 0; a.dummy(250, 0); a.special({ aimAngle: Math.PI }); a.enemyShot(100, 0, -8, 0);
            a.step(30); return a.partner.lucidity;
        },
    },
    cv_ror_drm_smoke: {
        heroes: ['smoke'], want: 'less',
        run: a => {
            cloud(a); const e = a.dummy(50, 0, { speed: 2 }); a.step(65); a.host.x += 500; a.host.smokeClouds.length = 0;
            a.step(6); return a.walked(e, 50);
        },
    },
    cv_ror_trio: {
        heroes: ['light'], want: [{ plus: 20 }, { plus: 20 }, { plus: 20 }],
        run: a => {
            const r = a.dummy(300, 0), b = a.dummy(300, 100), d = a.dummy(300, 200); a.reveal(r); a.bleed(b, a.host, 1);
            a.drowse(d, a.host, 1); a.step(2); return [r, b, d].map(a.hitFor100);
        },
    },
};
