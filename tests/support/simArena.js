// A real match in Node, for tests that measure what an ability does: the
// shared simulation (server/simulation) with the trash spawner off, dummies
// placed by hand and every source of randomness seeded, so that two runs of
// the same script differ only by what the test changed.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const quiet = (fn) => {
    const { log, warn } = console;
    console.log = console.warn = () => {};
    try { return fn(); } finally { console.log = log; console.warn = warn; }
};
const { GameSession, NEUTRAL_EVENT } = quiet(() => {
    require('../../server/simulation/loader');
    return { GameSession: require('../../server/simulation/GameSession'), NEUTRAL_EVENT: { data: { suppressMinions: true } } };
});
export const fx = require('../../core/systems/statusEffects.js');
const { spawnGoldDrop } = require('../../core/systems/goldDropSystem.js');

const STEP_MS = 1000 / 60;
const ENGINE = { random: Math.random, setTimeout: globalThis.setTimeout, now: Date.now };

function mulberry32(seed) {
    return () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * One match. `heroes` = [host, partner]; the partner stands far away and
 * cannot die unless the test moves them. `runes` are the host's altar runes,
 * `save` the rest of their progress (skill tree, shop, achievements).
 */
export function openArena({ heroes, runes = [], partnerRunes = [], seed = 7, save = {} }) {
    const timers = [];
    Math.random = mulberry32(seed);
    globalThis.setTimeout = (fn, ms = 0) => { timers.push({ fn, due: clock + ms }); return timers.length; };
    let clock = 0;
    const start = ENGINE.now();
    Date.now = () => start + clock; // Air and Lightning time their shots by it

    const gs = new GameSession({ host: { ws: 'H' }, guest: { ws: 'G' } }, () => {});
    gs._rngSeed = seed;
    quiet(() => {
        gs.init(heroes[0], heroes[1] || 'water');
        gs.setPlayerLoadout('host', { ...save, altar: { active: runes } });
        gs.setPlayerLoadout('guest', { altar: { active: partnerRunes } });
    });
    timers.length = 0; // the session's own tick loop
    const rs = gs._runState;
    const [host, partner] = gs.players;
    host.x = host.y = 1500;
    partner.x = 1500; partner.y = 900; // farther apart, the co-op rope pulls them together

    const a = {
        gs, rs, host, partner, fx,
        /** Set false to let the partner take damage. */
        partnerSafe: true,
        /** Runs every step, before the game does. */
        each: null,

        /** Run `n` game steps; `input` is held on the host for all of them. */
        step(n = 1, input = null) {
            quiet(() => {
                for (let i = 0; i < n; i++) {
                    if (input) gs.applyInput('host', { x: 0, y: 0, ...input });
                    else { host.moveInput.x = 0; host.moveInput.y = 0; }
                    a.each?.();
                    host.xp = partner.xp = 0;
                    if (a.partnerSafe) partner.hp = partner.maxHp;
                    gs.bossActive = true;                   // trash spawner off …
                    rs.currentStoryEvent = NEUTRAL_EVENT;   // … and no boss minions
                    gs._currentTickMs = gs._FAST_TICK_MS;   // one step per tick
                    gs._currentTickFrames = 1;
                    clock += STEP_MS;
                    a.within(() => {
                        for (let t = timers.length - 1; t >= 0; t--) {
                            if (timers[t].due <= clock) timers.splice(t, 1)[0].fn();
                        }
                    });
                    gs._tick();
                }
            });
            return a;
        },
        /** Press the special / ultimate / … once, with its cooldown ready. */
        press(input) {
            host.specialCooldown = 0;
            host.rangeCooldown = host.meleeCooldown = 0;
            host.lastShotTime = 0; // Air and Lightning time their shots by the clock
            return a.step(1, input);
        },
        /** The partner presses something. */
        partnerDoes(input) {
            partner.specialCooldown = 0;
            gs.applyInput('guest', input);
            return a.step(1);
        },
        special(input = {}) { return a.press({ special: true, ...input }); },
        /** Run something the way hero code runs: this match's globals, the host's save. */
        within(fn) {
            const save = globalThis.saveData;
            globalThis.saveData = host._save || save;
            globalThis.player = host;
            globalThis.player2 = partner;
            globalThis._world = gs._world;
            try { return fn(); } finally { globalThis.saveData = save; }
        },

        /** A dummy at an offset from the host. It stands still unless given a speed. */
        dummy(dx, dy, { hp = 100000, speed = 0, type = 'BASIC', damage = 10 } = {}) {
            return a.within(() => {
                const e = new globalThis.Enemy(false, type);
                Object.assign(e, { x: host.x + dx, y: host.y + dy, hp, maxHp: hp, speed, damage, eliteType: null, _coopScaled: true });
                globalThis.enemies.push(e);
                return e;
            });
        },
        /** An enemy shot, placed at an offset from the host. */
        enemyShot(dx, dy, vx, vy, damage = 10) {
            return a.within(() => {
                const p = globalThis.Projectile.acquire(host.x + dx, host.y + dy, { x: vx, y: vy }, damage, '#fff', 5, 'enemy', 0, true);
                globalThis.projectiles.push(p);
                return p;
            });
        },
        /** Enemy shots in flight. */
        enemyShots: () => a.within(() => globalThis.projectiles.filter(p => p.isEnemy)),
        /** Unleash a hero's ultimate form. */
        transform: (player = host) => a.within(() => gs._applyUpgrade(player, 'transform')),
        reveal: (e, frames = 600) => fx.reveal(e, frames),
        bleed: (e, owner, stacks) => fx.applyBleed(e, owner, stacks),
        drowse: (e, owner, stacks) => fx.applyDrowsy(e, owner, stacks),
        confuse: (e, owner, frames = 600) => fx.confuse(e, frames, owner),
        dropGold: (dx = 0, dy = 0) => spawnGoldDrop(rs, host.x + dx, host.y + dy),
        /** Gold pieces lying around. */
        gold: () => rs.goldDropCount,
        /** Damage a plain hit of 100 does to it now. */
        hitFor100(e) {
            const before = e.hp;
            e.hp -= 100;
            return before - e.hp;
        },
        alive: () => a.within(() => globalThis.enemies.filter(e => e.hp > 0).length),
        /** How far it gets in `n` steps. */
        walked(e, n = 60, input = null) {
            let sum = 0;
            for (let i = 0; i < n; i++) {
                const { x, y } = e;
                a.step(1, input);
                sum += Math.hypot(e.x - x, e.y - y);
            }
            return sum;
        },
        /** HP the host loses while `fn` runs. */
        hostLoses(fn) {
            const before = host.hp;
            fn();
            return before - host.hp;
        },
        close() {
            gs.stop();
            Math.random = ENGINE.random;
            globalThis.setTimeout = ENGINE.setTimeout;
            Date.now = ENGINE.now;
        },
    };
    a.step(2); // the session hands out its enemy and projectile lists on its first tick
    return a;
}

/** Play the script with and without the runes (`also`: runes active in both runs). */
export function compare(script, { heroes, runes, also = [], ...rest }) {
    const play = (active) => {
        const a = openArena({ heroes, runes: [...also, ...active], ...rest });
        try { return script(a); } finally { a.close(); }
    };
    return { with: play(runes), without: play([]) };
}
