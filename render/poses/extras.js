// extras.js — what comes on top of any body: the crest of an elite, and what a
// status does to it. Elites differ by shape, see render/parts/crests.js.

import { CREST_PARTS as CREST, STATUS_PARTS as MARK } from '../parts/crests.js';
import { STATUS } from '../../core/systems/statusEffects.js';
import { PI, cos, sin } from './math.js';

const AURA = 200; // how far a Commander or Mender reaches (Enemy.update)

const CRESTS = {
    AURA_SPEED: {
        under(s, put, fx) { put(CREST.crown, 0, 0, 0, 1, 1, 12); fx.aura(s, AURA, '#ffcf50'); },
        over(s, put, fx) { const wave = sin(s.time * 0.12); put(CREST.pennant, -0.85, 0, wave * 0.10, 0.95 + 0.05 * wave, 1 + 0.06 * wave, 56); fx.glow(s, 0.2, 0, 1.3, '#ffcf50', 0.22); },
    },
    AURA_HEAL: {
        under(s, put, fx) { put(CREST.wreath, 0, 0, 0, 1, 1, 12); fx.aura(s, AURA, '#50f090'); },
        over(s, put, fx) { const beat = 0.5 + 0.5 * sin(s.time * 0.105); put(CREST.cross, -0.62, 0, 0, 1 + beat * 0.06, 1 + beat * 0.06, 58); fx.glow(s, -0.62, 0, 0.6 + beat * 0.3, '#50f090', 0.5 + beat * 0.9); },
    },
    EXPLODER: {
        under(s, put, fx) { const beat = 0.5 + 0.5 * sin(s.time * 0.17); put(CREST.shards, 0, 0, 0, 1 + beat * 0.04, 1 + beat * 0.04, 26); fx.glow(s, 0, 0, 1.7, '#ff5a20', 0.35 + beat * 0.6); },
        over(s, put, fx) { fx.sparkle(s, cos(s.time) * 1.2, sin(s.time) * 1.2, 0.16, '#ff8a30'); },
    },
    TANK: {
        under(s, put) { put(CREST.plates, 0, 0, s.time * 0.006, 1, 1, 34); },
        over() {},
    },
};
export const crestOf = e => (e.isElite && CRESTS[e.eliteType?.id]) || null;

/** Under the body. */
export function sufferUnder(s, bits, put) {
    if (bits & STATUS.slowed) put(MARK.frost, 0, 0, s.seed, 1, 1, 7);
}

/** Over the body. `frozen`, `poison` (0 to 100): as told by the game. */
export function sufferOver(s, bits, frozen, poison, put, fx) {
    const charmed = bits & STATUS.charmed;
    if (frozen && !charmed) { s.solid(s.alpha * 0.8); put(MARK.ice, 0, 0, s.seed, 1, 1, 40); s.solid(1); }
    if (charmed) for (let i = 0; i < 3; i++) {
        const a = s.time * 0.03 + i * 2 * PI / 3, beat = 1 + 0.15 * sin(s.time * 0.2 + i);
        put(MARK.heart, cos(a) * 0.95, sin(a) * 0.95, -s.face - PI / 2, beat, beat, 60);
    }
    if (bits & STATUS.stunned) for (let i = 0; i < 3; i++) { const a = s.time * 0.09 + i * 2 * PI / 3; put(MARK.star, cos(a) * 0.80, sin(a) * 0.80, s.time * 0.1, 1, 1, 66); }
    if (bits & STATUS.burning) fx.burning(s);
    if (poison > 0) fx.poisoned(s, poison / 100);
    if (bits & STATUS.revealed) fx.brackets(s, '#ffd24a');
    else if (bits & STATUS.weakened) fx.brackets(s, '#b070ff');
}
