// The Mindscape: a sheet of old paper with veins of ink. Blots spread and dry,
// stains of teal and magenta, and now and then a strip of it slips. The fracture
// (FRACTURE) in its middle is only the place where most ink runs. Blocks are
// drawings that cannot exist.
#define RAGGED 9.0
const vec3 INK = vec3(0.052, 0.040, 0.082), TEAL = vec3(0.040, 0.300, 0.290), MAGENTA = vec3(0.360, 0.070, 0.240);
#ifndef BLOCK

float inPools(vec2 p) {
    float d = -1e3;
    for (int i = 0; i < 16; i++) { if (float(i) >= uPoolCount) break; vec2 q = uPools[i].zw - abs(p - uPools[i].xy); d = max(d, min(q.x, q.y)); }
    return d;
}
/** Lines that wind around each other, as in a fingerprint. 0 = on a line. */
float maze(vec2 q, float size) { float a = noise(q / size), b = noise(q.yx / size * 0.63 + 0.37); return abs(fract((a * 0.6 + b * 0.4) * 11.0) - 0.5) * 2.0; }

Surface beyond(float down) {
    float t = clamp(down / 12.0, 0.0, 1.0), wall = step(down, 12.0); vec2 q = below(0.45);
    float lines = maze(q + uTime * vec2(3.0, 2.0), 1500.0); vec3 c = mix(vec3(0.036, 0.024, 0.066), vec3(0.090, 0.066, 0.135), smoothstep(0.35, 0.65, lines)); c = mix(c, mix(TEAL, MAGENTA, step(0.5, noise(q / 1100.0))) * 0.75, smoothstep(0.56, 0.72, noise(q / 620.0 + 0.4 - uTime * 0.003)) * 0.55);
    // Eyes that open below, look, and close.
    vec2 cell = floor(q / 210.0), f = q - (cell + 0.5) * 210.0; float d = dice(cell + 2.0), open_ = smoothstep(0.0, 0.10, fract(uTime / 13.0 + d)) * smoothstep(0.62, 0.52, fract(uTime / 13.0 + d)), lid = abs(f.y) - (1.0 - pow(abs(f.x) / 46.0, 2.0)) * 24.0 * open_, eye = smoothstep(1.2, -1.2, lid) * step(abs(f.x), 46.0) * step(0.62, d); vec2 look = vec2(9.0 * sin(uTime * 0.5 + d * 30.0), 0.0);
    c = mix(c, mix(vec3(0.360, 0.320, 0.300), INK, smoothstep(14.0, 12.5, length(f - look))), eye * 0.85); c = mix(c, TEAL * 1.6, eye * smoothstep(14.0, 13.0, length(f - look)) * smoothstep(6.0, 7.0, length(f - look)));
    vec3 paper = mix(vec3(0.330, 0.290, 0.240), vec3(0.120, 0.090, 0.095), t) * (0.8 + 0.4 * step(0.5, fract(down / 3.0))); // many sheets
    return Surface(mix(c, paper, wall), wall * edgeward() * 0.5, 0.0, 0.0);
}

Surface ground() {
    // A strip slips sideways for a moment.
    float turn = floor(uTime / 7.0), late = fract(uTime / 7.0) * 7.0, strip = floor(world.y / 46.0), slip = step(0.86, dice(vec2(strip, turn))) * smoothstep(3.0, 3.25, late) * smoothstep(4.3, 4.0, late); vec2 q = world + vec2(34.0 * slip * sign(dice(vec2(strip, 8.0)) - 0.5), 0.0);
    float fract_ = smoothstep(-120.0, 260.0, inPools(world)), fold = min(abs(fract(q.x / 520.0) - 0.5), abs(fract(q.y / 520.0) - 0.5)) * 520.0; vec4 wide = texture(uNoise, q / 610.0);
    vec3 c = mix(vec3(0.248, 0.218, 0.190), vec3(0.362, 0.328, 0.284), wide.a * 0.45 + rough.a * 0.30 + fine.a * 0.22); c *= 1.0 - 0.14 * smoothstep(0.70, 0.30, wide.a);
    float fibre = noise(vec2(dot(q, vec2(0.8, 0.6)) / 190.0, dot(q, vec2(-0.6, 0.8)) / 24.0)); c *= 0.95 + 0.10 * fibre;
    c = mix(c, mix(vec3(0.105, 0.225, 0.220), TEAL, 0.35), smoothstep(0.56, 0.72, noise(q / 860.0 + 0.62)) * 0.60); c = mix(c, mix(vec3(0.290, 0.140, 0.225), MAGENTA, 0.25), smoothstep(0.57, 0.73, noise(q.yx / 790.0 + 0.11)) * 0.55); // stains
    // Veins of ink, thicker where the mind is torn; they pulse slowly.
    float vein = maze(q, 1900.0), where_ = smoothstep(0.40, 0.62, noise(q / 730.0 + 0.27) + 0.22 * fract_), wide_ = (0.030 + 0.060 * where_) * (1.0 + 0.35 * sin(uTime * 0.9 + wide.a * 14.0)); c = mix(c, INK, smoothstep(wide_ + 0.030, wide_, vein) * where_ * 0.80);
    // Blots grow, and dry to a rim.
    vec2 lot = floor(q / 300.0), f = q - (lot + 0.25 + 0.5 * dice2(lot)) * 300.0; float d = dice(lot + 9.0), t = fract(uTime / 26.0 + d * 5.0), R = (26.0 + 62.0 * fract(d * 13.0)) * smoothstep(0.0, 0.35, t) + min(flare, 1.0) * 30.0, a = atan(f.y, f.x), r = length(f) + 17.0 * (noise(vec2(a / 6.28318530718 * 2.0, d)) - 0.5) * 2.0 + 7.0 * (fine.a - 0.5), dry = smoothstep(0.55, 0.95, t), there = step(0.50 - 0.25 * fract_, d);
    float blot = smoothstep(1.4, -1.4, r - R) * there; c = mix(c, mix(INK, vec3(0.215, 0.180, 0.205), dry), blot * (1.0 - 0.55 * dry)); c = mix(c, INK * 1.3, smoothstep(3.0, 1.0, abs(r - R + 2.0)) * there * 0.55 * step(4.0, R));
    c *= 1.0 - 0.22 * smoothstep(2.4, 0.6, fold); c += 0.030 * smoothstep(5.0, 2.4, fold) * smoothstep(1.8, 3.0, fold); c = mix(c, c * vec3(0.72, 1.10, 1.10), slip);
    float torn = smoothstep(-16.0, 0.0, outside - RAGGED * rough.a); c = mix(c, vec3(0.395, 0.360, 0.315), torn * 0.5);
    return Surface(c, (rough.rg - 0.5) * 0.22 + (fine.rg - 0.5) * 0.22 + vec2(sign(fract(q.x / 520.0) - 0.5), 0.0) * smoothstep(9.0, 1.0, fold) * 0.10, 0.06 + 0.5 * blot * (1.0 - dry), 0.0);
}
#else

Surface top() { // squares in squares, each turned a little: a stair into nowhere
    vec2 q = onTop / room; float small = min(room.x, room.y), k = 0.0, t = uTime * 0.12 * (seed > 25.0 ? 1.0 : -1.0); vec3 c = vec3(0.330, 0.295, 0.250); float ink = 0.0;
    vec2 u = q; float size = 1.0;
    for (float i = 0.0; i < 6.0; i++) { float a = 0.16 * sin(t + i * 0.7 + seed); mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a)); u = turn * u; float e = (size - max(abs(u.x), abs(u.y))) * small, in_ = smoothstep(-0.6, 0.6, e); vec3 tone = mod(i, 2.0) < 0.5 ? vec3(0.360, 0.325, 0.275) : mix(mix(vec3(0.090, 0.235, 0.230), vec3(0.265, 0.105, 0.200), step(25.0, mod(seed * 3.0, 50.0))), INK * 1.8, i / 6.0); c = mix(c, tone * (1.0 - 0.09 * i), in_); ink = mix(ink, 0.0, in_); ink = max(ink, smoothstep(2.4, 1.2, abs(e - 1.0))); size *= 0.79; }
    c *= 0.88 + 0.24 * value(p / 5.0); float hatch = smoothstep(0.35, 0.15, abs(fract((onTop.x + onTop.y) / 6.0) - 0.5)) * step(0.55, clouds(p / 30.0 + seed)); c = mix(c, INK, max(ink * 0.9, hatch * 0.22)); c = mix(c, vec3(0.430, 0.395, 0.340), rim * 0.5);
    return Surface(c, away * rim * 0.5, 0.10, 0.0);
}

Surface wall() { // hatched, darker to the foot
    float a = smoothstep(0.30, 0.12, abs(fract(side / 5.0 + h * 1.4) - 0.5)), b = smoothstep(0.30, 0.12, abs(fract(side / 5.0 - h * 1.4) - 0.5)), step_ = floor(h * 3.0); vec3 c = mix(vec3(0.165, 0.140, 0.125), vec3(0.330, 0.295, 0.250), h); c = mix(c, INK, a * smoothstep(1.0, 0.55, h) * 0.65); c = mix(c, INK, b * smoothstep(0.55, 0.15, h) * 0.65); c = mix(c, INK, smoothstep(0.09, 0.04, abs(fract(h * 3.0) - 0.5) * 0.2 + 0.03) * 0.0 + smoothstep(0.05, 0.02, abs(h - 0.95)) * 0.8);
    return Surface(c, away * 0.7, 0.05, 0.0);
}
#endif
