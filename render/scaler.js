// scaler.js — picks the render resolution while the game runs.
//
// The only signal that covers everything (canvas drawing, our GPU passes, the
// rest of the computer) is whether frames arrive as fast as the display wants
// them. Too slow for a second → one step down, and further until it is fluent:
// with a fixed refresh rate a single step often shows no gain at all. If even
// the lowest step did not help, resolution was not the problem (script time, a
// slower monitor): go back and leave it for a while. Fluent for long enough →
// try one step up, and wait longer each time such a try fails.

export const SCALE_STEPS = [0.75, 1, 1.25, 1.5, 2];

const WINDOW_MS = 1000;     // judge this much play time at once
const SETTLE_MS = 500;      // after a change: buffers are rebuilt, ignore it
const TOO_SLOW = 1.2;       // median frame time against the display's
const MUST_GAIN = 0.95;     // the way down has to win at least 5 %
const FIRST_RETRY_MS = 10_000, LONGEST_RETRY_MS = 160_000;
const GIVE_UP_MS = 60_000;

const median = list => [...list].sort((a, b) => a - b)[list.length >> 1];

/** @param {number} max highest scale to use; also the start value */
export function createScaler(max) {
    const steps = SCALE_STEPS.filter(s => s <= max + 1e-6);
    if (!steps.length) steps.push(max);
    let i = steps.length - 1;
    let frames = [], time = 0, settle = SETTLE_MS;
    let normal = Infinity;    // the display's frame time, best seen
    let search = null;        // going down: { from, ms } where it began
    let calm = 0, retry = FIRST_RETRY_MS, trying = false, givenUp = 0;

    const change = to => { i = to; calm = 0; settle = SETTLE_MS; return true; };

    return {
        get scale() { return steps[i]; },
        /**
         * Feed the time since the last display refresh. `playing` = the game was
         * drawn; menus only teach us the display's rate. True when the scale changed.
         */
        frame(ms, playing = true) {
            if (!(ms > 0) || ms > 250) return false; // a stall says nothing about resolution
            if (settle > 0) { settle -= ms; return false; }
            frames.push(ms); time += ms;
            if (time < WINDOW_MS) return false;
            const now = median(frames), span = time;
            frames = []; time = 0;
            normal = Math.min(normal, now);
            if (!playing) return false;

            givenUp -= span;
            if (now > normal * TOO_SLOW) {
                calm = 0;
                if (givenUp > 0) return false;
                if (trying) retry = Math.min(retry * 2, LONGEST_RETRY_MS);
                trying = false;
                search ||= { from: i, ms: now };
                if (i > 0) return change(i - 1);
                const { from, ms: before } = search;
                search = null;
                if (from === 0 || now < before * MUST_GAIN) return false;
                givenUp = GIVE_UP_MS;
                return change(from);
            }
            search = null;
            calm += span;
            if (calm > 5 * WINDOW_MS) trying = false; // the step up holds
            if (calm < retry || i === steps.length - 1) return false;
            trying = true;
            return change(i + 1);
        },
    };
}
