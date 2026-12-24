// The biome rituals of Symphony of Sickness: Sound conquers two totems, Poison
// infects enough enemies at once, and the arena turns into their biome.
//
// The state belongs to the match (`runState.ritual`), so online matches on one
// server do not share totems. Online the server decides everything; the clients
// get it with the snapshots (ritualNetState / applyRitualNet) and only show it.
import { runState } from '../../RunState.js';
import { FloatingText } from '../../Entities/FloatingText.js';
import { heroInPlay } from './statusEffects.js';

export const TOTEMS_NEEDED = 2;
const TOTEM_COUNT = 3;
const TOTEM_FRAMES = 600; // 10 s alone in the circle

const IS_BIOME = {
    sound:  (b) => b.includes('sound')  || b === 'rhythm',
    poison: (b) => b.includes('poison') || b === 'sickness',
};
const TURNED = {
    sound:  { text: 'THE RHYTHM TAKES OVER!',  color: '#00e5ff' },
    poison: { text: 'THE TOXINS CONSUME ALL!', color: '#76ff03' },
};

/** Is the arena Sound's / Poison's biome: this wave's, or turned by a ritual (which lasts for the run)? */
export function inBiome(kind) {
    return [runState.ritual.biome, runState.currentBiomeType]
        .some(b => typeof b === 'string' && IS_BIOME[kind](b.toLowerCase()));
}

/** 30 % of the spawns belong to the biome; undefined if it is neither of the two. */
export function biomeSpawn() {
    const biome = (runState.ritual.biome || runState.currentBiomeType || '').toLowerCase();
    if (IS_BIOME.poison(biome)) return runState.rng() < 0.3 ? 'TOXIC' : null;
    if (IS_BIOME.sound(biome))  return runState.rng() < 0.3 ? 'SPEEDSTER' : null;
    return undefined;
}

/** A Sound hero starts over (new run, new hero). */
export function resetTotems() {
    Object.assign(runState.ritual, { wave: null, totems: [] });
}

/** One step of Sound's ritual: three totems per wave, each taken by standing in it alone. */
export function tickTotems(player, { arena, wave, enemies, frame, showNotification }) {
    const ritual = runState.ritual;
    if (runState.isOnlineGuest || inBiome('sound') || _turnedIn(wave)) return;
    if (ritual.wave !== (wave || 1) || !ritual.totems.length) {
        ritual.wave = wave || 1;
        ritual.totems = _placeTotems(player, arena?.width || 4000, arena?.height || 4000);
    }
    for (const totem of ritual.totems) {
        if (totem.state === 'conquered') continue;
        const inside = (o) => Math.hypot(o.x - totem.x, o.y - totem.y) < totem.radius;
        const enemyInside = (enemies || []).some(e => e.hp > 0 && inside(e));
        if (inside(player)) {
            totem.state = enemyInside ? 'contested' : 'capturing';
            if (enemyInside || ++totem.progress < totem.max) continue;
            totem.state = 'conquered';
            showNotification?.('TOTEM HARMONIZED!', '#4fc3f7');
        } else {
            totem.state = 'neutral';
            // Enemies alone take it back at once; abandoned it fades slowly.
            if (enemyInside) totem.progress = 0;
            else if ((frame || 0) % 10 === 0) totem.progress = Math.max(0, totem.progress - 1);
        }
    }
    if (conqueredTotems() >= TOTEMS_NEEDED) _turn('sound', wave);
}

export const conqueredTotems = () => runState.ritual.totems.filter(t => t.state === 'conquered').length;

/** One step of Poison's ritual: enough infected enemies at the same time. */
export function tickInfection({ wave, enemies }) {
    const ritual = runState.ritual;
    if (runState.isOnlineGuest) return;
    if (inBiome('poison') || _turnedIn(wave)) { ritual.infected = ritual.needed = 0; return; }
    ritual.infected = (enemies || []).filter(e => e.poisonStacks > 0).length;
    ritual.needed = 10 + Math.floor(wave * 1.5);
    if (ritual.infected < ritual.needed) return;
    ritual.infected = ritual.needed = 0;
    _turn('poison', wave);
    for (const e of enemies) e.poisonStacks = (e.poisonStacks || 0) + 50;
}

function _placeTotems(player, width, height) {
    const margin = 350, totems = [];
    for (let tries = 0; totems.length < TOTEM_COUNT && tries < 300; tries++) {
        const x = margin + Math.random() * (width - margin * 2);
        const y = margin + Math.random() * (height - margin * 2);
        if (Math.hypot(x - player.x, y - player.y) < 500) continue;
        if (totems.some(t => Math.hypot(x - t.x, y - t.y) < 600)) continue;
        // state: neutral | capturing | contested | conquered
        totems.push({ x, y, radius: 150, progress: 0, max: TOTEM_FRAMES, state: 'neutral' });
    }
    return totems;
}

// With both heroes in a match, the first ritual done in a wave decides its
// biome; the other one can turn it back in the next.
const _turnedIn = (wave) => runState.ritual.turnedWave === (wave || 1);

function _turn(biome, wave) {
    Object.assign(runState.ritual, { biome, turnedWave: wave || 1, totems: [] });
    runState.currentBiomeType = biome;
    const arena = globalThis._world?.arena;
    if (arena) arena.biomeType = biome; // its biome logic runs from here on
    _announce(biome);
}

// What players see of it. On the server these calls do nothing.
function _announce(biome) {
    const { text, color } = TURNED[biome];
    showNotification(text, color, 300);
    if (biome !== 'poison') return;
    for (const e of enemies) floatingTexts.push(FloatingText.acquire(e.x, e.y - 30, 'TOXIC SURGE!', color, 16));
    const hero = heroInPlay('poison');
    if (!hero) return;
    const { x, y } = hero;
    createExplosion(x, y, color, 100);
    for (let r = 100; r <= 800; r += 100) {
        setTimeout(() => {
            const count = 8 + r / 50;
            for (let i = 0; i < count; i++) {
                const angle = (i / count) * Math.PI * 2;
                createExplosion(x + Math.cos(angle) * r, y + Math.sin(angle) * r, color, 30);
            }
        }, r / 2);
    }
}

// ── Online ───────────────────────────────────────────────────────────────────
const STATES = ['neutral', 'capturing', 'contested', 'conquered'];

/** What the clients show of it, or null in a match without either hero. */
export function ritualNetState(rs) {
    const { biome, totems, infected, needed } = rs.ritual;
    if (!biome && !totems.length && !needed) return null;
    return {
        b: biome,
        now: biome !== null && rs.currentBiomeType === biome,
        // Progress in the whole per cent that is shown
        t: totems.map(t => [Math.round(t.x), Math.round(t.y), Math.floor(t.progress / t.max * 100), STATES.indexOf(t.state)]),
        i: [infected, needed],
    };
}

export function applyRitualNet(net) {
    const ritual = runState.ritual;
    const turned = net.b !== ritual.biome;
    ritual.biome = net.b;
    if (net.b && net.now) runState.currentBiomeType = net.b;
    ritual.totems = net.t.map(([x, y, percent, state]) => ({
        x, y, radius: 150, progress: percent / 100 * TOTEM_FRAMES, max: TOTEM_FRAMES, state: STATES[state],
    }));
    [ritual.infected, ritual.needed] = net.i;
    if (turned && net.b) _announce(net.b);
}
