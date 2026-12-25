// Online, the partner's screen shows a hero the way the hero's own does
// (core/systems/netView.js). Each hero plays through its abilities on the real
// server; a second copy of the hero, fed only with the snapshots, has to make
// the same canvas calls at the same places.
import { createRequire } from 'node:module';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { openArena } from './support/simArena.js';

const require = createRequire(import.meta.url);
const { applyOwnView, applyView, tickOwnView, tickView, viewChanges } = require('../core/systems/netView.js');

let a;
afterEach(() => { a?.close(); a = null; vi.unstubAllGlobals(); });

// ── A canvas that writes down what is drawn on it ────────────────────────────
function recorder() {
    const log = [];
    const gradient = { addColorStop: () => {} };
    const ctx = new Proxy({ canvas: { width: 1280, height: 800 } }, {
        get(t, k) {
            if (k in t) return t[k];
            if (/^create.*Gradient$/.test(k)) return () => gradient; // some are cached, so not every drawing makes them
            if (k === 'measureText') return () => ({ width: 10 });
            return (...args) => { log.push([k, ...args.filter(v => typeof v === 'number')]); };
        },
        set(t, k, v) { if (typeof v === 'number') log.push([`=${String(k)}`, v]); return true; },
    });
    return { ctx, log };
}
function drawingOf(hero) {
    const { ctx, log } = recorder();
    const isCPU = hero.isCPU;
    hero.isCPU = false; // server heroes are "CPU" players, which some HUD parts leave out
    vi.stubGlobal('ctx', ctx);
    vi.stubGlobal('canvas', ctx.canvas);
    const random = Math.random;
    Math.random = () => 0.5;
    try { a.within(() => hero.draw()); } finally { Math.random = random; hero.isCPU = isCPU; }
    return log;
}

/** The hero on the partner's client: built there, then told only what the snapshots say. */
function ghostOf(host) {
    const ghost = a.within(() => new globalThis.Player(host.type, true));
    const sent = { v: 0, bytes: 0, all: 0 };
    a.gs._snapStates.clear(); // the partner's client has just joined
    a.gs._emitSnapshot = (ws, msg) => {
        if (ws !== 'G') return;
        sent.all++;
        const { x, y, aimAngle, v } = JSON.parse(JSON.stringify(msg.p1));
        Object.assign(ghost, { x, y, aimAngle });
        if (!v) return;
        sent.v++;
        sent.bytes += JSON.stringify(v).length;
        a.within(() => applyView(ghost, v));
    };
    return { ghost, sent };
}

/** Same calls in the same order, positions within a few pixels (moving things follow smoothly). */
function expectSame(seen, real, when) {
    expect(seen.map(c => c[0]), when).toEqual(real.map(c => c[0]));
    seen.forEach((call, i) => call.forEach((v, j) => {
        if (typeof v !== 'number') return;
        const off = Math.abs(v - real[i][j]);
        if (!(off <= 20)) throw new Error(`${when}: ${call} instead of ${real[i]}`);
    }));
}

const crowd = () => { for (let i = 0; i < 6; i++) a.dummy(140 * Math.cos(i), 140 * Math.sin(i)); };
const SPECIAL = { special: true, aimAngle: 0 };

// What each hero does, and what it does not show by itself in a short test.
const PLAYS = {
    light:     { do: [() => a.press(SPECIAL), () => a.step(60, { x: 1 }), () => { a.host.integrity = 100; a.transform(); }, () => a.step(400)], runes: ['lt3'] },
    thorn:     { do: [() => a.press(SPECIAL), () => a.transform()] },
    dream:     { do: [() => a.press(SPECIAL), () => { a.host.lucidity = 100; a.transform(); }], set: h => { h.lucidity = 100; } },
    smoke:     { do: [() => a.press(SPECIAL), () => a.press({ dash: true, x: 1 }), () => a.press({ melee: true, aimAngle: 0 })] },
    mirror:    { do: [() => a.press(SPECIAL)] },
    psycho:    { do: [() => a.press(SPECIAL), () => { a.host.hysteriaActive = true; a.host.hysteriaTimer = 300; }] },
    love:      { do: [() => a.press(SPECIAL), () => a.step(200), () => a.press({ melee: true, aimAngle: 0 }), () => { a.host._heartburstStreak = 2; a.transform(); }], runes: ['cl5'], set: h => { h.affection = 60; } },
    time:      { do: [() => { a.host.timelineBurden = 60; a.host.chronoEnergy = 50; a.press(SPECIAL); }, () => { a.host.echoTimer = 0; a.step(20); }, () => a.transform()] },
    gravity:   { do: [() => { a.host.gravityMass = 100; a.press(SPECIAL); }, () => a.step(200), () => a.transform()], runes: ['c31'] },
    void:      { do: [() => a.press({ melee: true, aimAngle: 0 }), () => a.transform(), () => a.step(80)] },
    earth:     { do: [() => a.press(SPECIAL), () => { a.host.isRolling = true; a.host.momentum = 70; }] },
    lightning: { do: [() => a.step(120, { x: 1 }), () => a.press(SPECIAL)] },
    air:       { do: [...['EAST', 'NORTH', 'WEST', 'SOUTH'].flatMap(wind => [() => { a.host.weatherVane.direction = wind; a.press(SPECIAL); }, () => a.step(320)]),
        () => a.transform()], runes: ['cv_ror_thr_air'], set: h => { h.flow = 60; h.windArtifacts.push({ x: 1700, y: 1500, timer: 0 }); } },
    sound:     { do: [() => { a.rs.ritual.biome = 'sound'; a.host.syncMeter = 100; a.host.beatStreak = 3; }, () => a.transform()] },
    chance:    { do: [() => a.transform()] },
    spirit:    { do: [() => a.transform()] },
    fire:      { do: [() => { a.host.fires = [{ x: a.host.x + 90, y: a.host.y, radius: 60, life: 200 }]; }, () => a.transform()] },
    metal:     { do: [() => { a.host.invincibleTimer = 300; }] },
};

/** These always have something on the move; enlightened, Spirit renews its invincibility every frame. */
const RESTLESS = ['love', 'time', 'spirit'];

describe('the partner sees what the hero shows', () => {
    it.each(Object.entries(PLAYS))('%s', (type, play) => {
        a = openArena({ heroes: [type, 'water'], runes: play.runes || [] });
        a.rs.currentBiomeType = 'fire';
        crowd();
        const { ghost, sent } = ghostOf(a.host);
        play.set?.(a.host);
        // The client's own steps: one per game step, like the server's.
        const tick = a.gs._tick.bind(a.gs);
        a.gs._tick = () => { a.within(() => tickView(ghost)); tick(); a.within(() => a.gs._sendSnapshot()); };

        const shown = new Set();
        const compare = (when) => {
            for (const field of Object.keys(a.host.netView || {})) {
                const v = ghost[field];
                if (Array.isArray(v) ? v.length : v) shown.add(field);
            }
            ghost.dashCooldown = a.host.dashCooldown;
            Object.assign(ghost, { x: a.host.x, y: a.host.y, aimAngle: a.host.aimAngle, hp: a.host.hp, maxHp: a.host.maxHp, _lean: a.host._lean });
            expectSame(drawingOf(ghost), drawingOf(a.host), `${type}, ${when}`);
        };
        a.step(3);
        compare('at rest');
        play.do.forEach((act, i) => {
            act();
            a.within(() => a.gs._sendSnapshot());
            compare(`after ${i + 1}`);
            for (const wait of [2, 10, 25]) { a.step(wait); compare(`after ${i + 1}, later`); }
        });
        // Nothing in the list is a field that never gets there.
        expect([...shown].sort(), 'fields that were shown').toEqual(Object.keys(a.host.netView || {}).sort());
        // Standing around costs nothing.
        a.step(900);
        const { v, all } = sent;
        a.step(60);
        expect(sent.all - all).toBeGreaterThan(50);
        if (!RESTLESS.includes(type)) expect(sent.v - v, 'updates while nothing happens').toBeLessThanOrEqual(3);
    });
});

describe('the partner does not see', () => {
    it("Poison's flask row, which is part of its own HUD", () => {
        a = openArena({ heroes: ['poison', 'water'] });
        const { ghost } = ghostOf(a.host);
        ghost._ghost = true;
        a.rs.currentBiomeType = 'poison'; // no toxicity meter, which both players see
        a.step(2);
        const texts = (hero) => drawingOf(hero).filter(([call]) => call === 'fillText').length;
        expect(texts(a.host)).toBeGreaterThan(0); // "MIX: …"
        expect(texts(ghost)).toBe(0);
    });
});

describe('what is sent', () => {
    it('that a special was used: the body shows the cast', () => {
        a = openArena({ heroes: ['water', 'fire'] });
        const { ghost } = ghostOf(a.host);
        a.step(5);
        const before = ghost.specialCooldown || 0;
        a.press(SPECIAL);
        a.within(() => a.gs._sendSnapshot());
        expect(a.host.specialCooldown).toBeGreaterThan(before + 20);
        expect(Math.abs(ghost.specialCooldown - a.host.specialCooldown)).toBeLessThan(5);
    });

    it('a garden once, then again when it is gone', () => {
        a = openArena({ heroes: ['thorn', 'water'] });
        const { ghost, sent } = ghostOf(a.host);
        a.within(() => a.gs._sendSnapshot());
        a.special();
        a.step(20);
        const { v } = sent;
        expect(ghost.bloodRose).toMatchObject({ x: 1500, y: 1500 });
        a.step(300);
        expect(sent.v).toBe(v);
        a.step(300);
        expect(ghost.bloodRose).toBeNull();
    });

    it('an enemy as itself, so that a link follows it', () => {
        a = openArena({ heroes: ['love', 'water'] });
        const [e] = [a.dummy(100, 0), a.dummy(0, 100)];
        const { ghost } = ghostOf(a.host);
        a.special().step(3);
        expect(ghost._resonanceLinks.map(l => l.a)).toContain(e);
    });

    it('moving things go on from where they are shown, new ones start in place', () => {
        const ghost = { netView: { things: [['~x', '~y', '-life']] }, things: [] };
        const send = (frame, things) => applyView(ghost, viewChanges({ netView: ghost.netView, things }, {}, frame));
        send(10, [{ x: 100, y: 100, life: 50 }]);
        expect(ghost.things[0]).toMatchObject({ x: 100, y: 100, life: 50 });
        send(12, [{ x: 120, y: 100, life: 48 }, { x: 900, y: 900, life: 60 }]);
        expect(ghost.things.map(t => t.x)).toEqual([100, 900]);
        tickView(ghost);
        expect(ghost.things[0].x).toBeGreaterThan(100);
        expect(ghost.things[0].x).toBeLessThan(120);
        expect(ghost.things[0].life).toBe(47);
        for (let i = 0; i < 30; i++) tickView(ghost);
        expect(ghost.things[0].x).toBeCloseTo(120, 1);
    });
});

describe('what the server decides for the owner', () => {
    /** The host's own client: it runs the hero itself, but leaves this to the server. */
    const ownClient = () => {
        const own = a.within(() => new globalThis.Player(a.host.type, true));
        a.gs._snapStates.clear();
        a.gs._emitSnapshot = (ws, msg) => {
            if (ws !== 'H') return;
            if (msg.p2.v) a.within(() => applyOwnView(own, JSON.parse(JSON.stringify(msg.p2.v))));
            a.within(() => tickOwnView(own));
        };
        // One snapshot and one client step per game step
        const tick = a.gs._tick.bind(a.gs);
        a.gs._tick = () => { tick(); a.within(() => a.gs._sendSnapshot()); };
        return own;
    };

    it('a gauge that stays off is set right, a short difference is left alone', () => {
        a = openArena({ heroes: ['psycho', 'water'] });
        const own = ownClient();
        a.step(2);
        a.host.hysteriaGauge = 40; // kills, which only the server counts
        a.step(10);
        expect(own.hysteriaGauge).toBe(0);
        a.step(20);
        expect(own.hysteriaGauge).toBe(40);
        own.hysteriaGauge = 44; // a hit the client has already seen
        a.step(60);
        expect(own.hysteriaGauge).toBe(44);
    });

    it('a state the client missed starts there, with the time that is left', () => {
        a = openArena({ heroes: ['psycho', 'water'] });
        const own = ownClient();
        a.step(2);
        a.host.hysteriaGauge = 99;
        a.within(() => a.host.onKill({}));
        a.step(40);
        expect(a.host.hysteriaActive).toBe(true);
        expect(own.hysteriaActive).toBe(true);
        expect(Math.abs(own.hysteriaDuration - a.host.hysteriaDuration)).toBeLessThanOrEqual(25);
    });

    it.each(['fire', 'earth', 'lightning'])('%s: whether a touch has ended the form', (hero) => {
        a = openArena({ heroes: [hero, 'water'] });
        const own = ownClient();
        a.transform();
        a.step(5);
        const form = a.host.currentForm;
        expect(form).not.toBe('NONE');
        Object.assign(own, { transformActive: true, currentForm: form });
        a.step(1);

        // Only the client saw a touch: the form comes back
        Object.assign(own, { transformActive: false, currentForm: 'NONE' });
        a.step(10);
        expect(own.transformActive).toBe(false); // may still be on its way to the server
        a.step(15);
        expect(own).toMatchObject({ transformActive: true, currentForm: form });

        // Only the server saw one: the form ends
        Object.assign(a.host, { transformActive: false, currentForm: 'NONE' });
        a.step(25);
        expect(own).toMatchObject({ transformActive: false, currentForm: 'NONE' });
    });

    it('Time: where the shadows of a fractured timeline are', () => {
        a = openArena({ heroes: ['time', 'water'] });
        for (let i = 0; i < 4; i++) a.dummy(400, i * 60);
        const own = ownClient();
        a.host.timelineBurden = 60;
        a.special().step(30);
        expect(own.fractureShadows.length).toBe(a.host.fractureShadows.length);
        expect(own.fractureShadows.length).toBeGreaterThan(0);
        a.host.fractureShadows.forEach((s, i) => {
            expect(Math.hypot(s.x - own.fractureShadows[i]._to.x, s.y - own.fractureShadows[i]._to.y)).toBeLessThan(3);
        });

        a.rs.isOnlineGuest = true; // on a client no shadow comes up by itself
        try {
            const n = a.host.fractureShadows.length;
            a.within(() => globalThis.TimeHero._spawnFractureShadow(a.host));
            expect(a.host.fractureShadows.length).toBe(n);
        } finally { a.rs.isOnlineGuest = false; }
    });

    it('Air: where the relics of the objective lie', () => {
        a = openArena({ heroes: ['air', 'water'] });
        const own = ownClient();
        a.host.currentObjective = { type: 'COLLECT', target: 3, current: 0, text: '' };
        a.host.windArtifacts = [{ x: 1700, y: 1500, timer: 0 }];
        a.step(1);
        expect(own.windArtifacts[0]).toMatchObject({ x: 1700, y: 1500 });
        a.host.x = 1700;
        a.step(2);
        expect(own.windArtifacts).toEqual([]);
        expect(a.host.currentObjective.current).toBe(1);
    });
});

it('Love: the Ultimate card brings the Heart of Unity', () => {
    a = openArena({ heroes: ['love', 'water'] });
    const e = a.dummy(600, 0, { speed: 3 });
    a.transform();
    a.step(30);
    expect(a.host.transformActive).toBe(true);
    expect(e.frozenTimer).toBeGreaterThan(500);
    a.step(600);
    expect(a.host.transformActive).toBe(false);
});
