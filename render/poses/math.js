// Small helpers for poses.
export const { sin, cos, abs, min, max, hypot, atan2, PI, floor } = Math;
export const clamp = (v, lo = 0, hi = 1) => min(hi, max(lo, v));
export const mix = (a, b, t) => a + (b - a) * t;
/** Share of the way in `dt` steps, when one step goes `rate` of it. */
export const near = (rate, dt) => 1 - (1 - rate) ** dt;
/** The shorter way round from one angle to another. */
export const turned = (from, to) => atan2(sin(to - from), cos(to - from));
/** Both sides of a body: 1 and -1. */
export const SIDES = [1, -1];
