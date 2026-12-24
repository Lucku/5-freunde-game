import { expect } from 'vitest';

/**
 * Does the outcome differ the way `want` says? 'more' | 'less' | { times } |
 * { plus } (`within`: how exact, 3 % unless given), or a list of them.
 */
export function check(want, now, before) {
    if (Array.isArray(want)) want.forEach((w, i) => check(w, now[i], before[i]));
    else if (Array.isArray(now)) now.forEach((n, i) => check(want, n, before[i]));
    else if (want === 'more') expect(now).toBeGreaterThan(before);
    else if (want === 'less') expect(now).toBeLessThan(before);
    else {
        const target = 'times' in want ? before * want.times : before + want.plus;
        const slack = Math.max(0.01, Math.abs('times' in want ? before : want.plus) * (want.within || 0.03));
        expect(before).not.toBe(target);
        expect(Math.abs(now - target), `${now} instead of ${target} (without the rune ${before})`).toBeLessThanOrEqual(slack);
    }
}
