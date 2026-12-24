// The cooldowns in the guide are the ones in the game: each hero uses its
// special, and the time until it is ready again is compared with the text.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { openArena } from './support/simArena.js';

const guide = readFileSync('Tutorial.js', 'utf8');

// Hero → heading of its special in the guide. Spirit's has no fixed cooldown,
// and Love has no page.
const SPECIALS = {
    fire: 'INFERNO', water: 'TIDAL WAVE', ice: 'DEEP FREEZE', plant: 'OVERGROWTH', metal: 'IRON WILL', black: 'VOID ERUPTION',
    earth: 'TECTONIC SHIELD', lightning: 'STORM', gravity: 'Black Hole', void: 'REALM SHIFT', air: 'TORNADO', chance: 'SLOTS',
    sound: 'CRESCENDO', poison: 'ALCHEMICAL MIX', time: 'Timeline Fracture', psycho: 'Mind Fracture', mirror: 'Mirror Shield',
    smoke: 'Blackout', light: 'Revelation', thorn: 'Crimson Garden', dream: 'Dreamscape',
};
const SETUP = {
    gravity: a => { a.host.gravityMass = 100; a.special().step(30); }, // the second press collapses the hole
    psycho:  a => { a.dummy(200, 0); },
    light:   a => { a.host.integrity = 100; },
    dream:   a => { a.host.lucidity = 100; },
};

function inGuide(name) {
    const at = [`Special: ${name}`, `Special — ${name}`, `>${name}<`].map(t => guide.indexOf(t)).find(i => i >= 0);
    const text = guide.slice(at, at + 1500).split(/<\/li>|<\/div>\s*\n\s*\n/)[0];
    const [, a, b] = text.match(/[Cc]ooldown: (\d+) ?s|(\d+)-second cooldown/) || [];
    return Number(a || b);
}

describe('special cooldowns in the guide', () => {
    it.each(Object.entries(SPECIALS))('%s: %s', (hero, name) => {
        const a = openArena({ heroes: [hero, 'fire'] });
        try {
            a.each = () => { a.host.hp = a.host.maxHp; };
            SETUP[hero]?.(a);
            a.special();
            let steps = 1;
            while (a.host.specialCooldown > 0 && steps < 3000) { a.step(1); steps++; }
            expect(steps / 60).toBeGreaterThan(1);
            expect(inGuide(name)).toBe(Math.round(steps / 60));
        } finally { a.close(); }
    });
});
