// level.js — picks the lighting level by measuring: it starts at `high` and
// goes down while the GPU needs longer per frame than the budget allows. It
// never goes back up during a session, so the picture does not keep changing.

const ORDER = ['high', 'medium', 'low'];
const BUDGET_MS = 10;  // plan, section 7: 95 % of the frames
const WINDOW = 120;    // measurements per decision
const SETTLE = 30;     // ignored after a change

export function createLevelPicker() {
    let at = 0, over = 0, n = -SETTLE;
    return {
        get level() { return ORDER[at]; },
        /** One new GPU time in milliseconds. */
        measure(ms) {
            if (++n > 0 && ms > BUDGET_MS) over++;
            if (n < WINDOW) return;
            const slow = over > WINDOW * 0.05;
            over = 0; n = 0;
            if (slow && at < ORDER.length - 1) { at++; n = -SETTLE; }
        },
    };
}
