// The Abyss: polished black stone with faint runes, nothing around it. Now and
// then eyes open in the dark, look, and close. Blocks are monoliths.
#ifndef BLOCK
const float NOBODY = 9.0;

/** Strokes of a rune in a square of ±1: distance to the nearest. `d`: which one. */
float stroke(vec2 q, vec2 a, vec2 b) { vec2 e = b - a, f = q - a; return length(f - e * clamp(dot(f, e) / dot(e, e), 0.0, 1.0)); }
float rune(vec2 q, float d) {
    float x = fract(d * 7.31) * 0.9 - 0.45, y = fract(d * 13.7) * 0.8 - 0.4, z = fract(d * 29.3);
    float s = stroke(q, vec2(0.0, -0.9), vec2(0.0, 0.9));
    s = min(s, stroke(q, vec2(0.0, y), vec2(z < 0.5 ? 0.6 : -0.6, y - 0.5)));
    s = min(s, stroke(q, vec2(z < 0.3 ? -0.55 : 0.0, x), vec2(0.6, x + 0.45)));
    return z > 0.65 ? min(s, abs(length(q - vec2(0.0, y * 0.5)) - 0.42)) : s;
}

/** Eyes, one pair at a place at a time. Light, and where the pupil is dark. */
vec3 eyes(vec2 q, float size, float rare) {
    vec2 cell = floor(q / size), f = q - (cell + 0.5) * size;
    float d = dice(cell + 0.5), turn = uTime / 13.0 + d * 9.0, t = fract(turn);
    if (dice(cell + floor(turn) * 0.37 + 3.0) > rare) return vec3(0.0);
    float open = smoothstep(0.0, 0.05, t) * smoothstep(0.42, 0.36, t) * (1.0 - smoothstep(0.020, 0.0, abs(t - 0.22)));
    f += (dice2(cell + 7.0) - 0.5) * size * 0.4;
    float r = size * 0.050; f.x = abs(f.x) - r * 1.75;
    vec2 e = vec2(f.x + f.y * 0.25, f.y) / r;
    float lid = 0.62 * open * (1.0 - e.x * e.x) - abs(e.y), in_ = smoothstep(-0.10, 0.10, lid) * step(0.02, open);
    vec2 look = 0.30 * vec2(sin(uTime * 0.7 + d * 6.0), 0.0);
    float slit = smoothstep(0.10, 0.20, length((e - look) * vec2(1.7, 0.55)));
    return vec3(0.62, 0.42, 1.0) * in_ * (0.25 + 0.75 * slit) + vec3(0.12, 0.05, 0.25) * exp(-length(e) * 1.3) * open;
}

vec3 heavens(vec2 q) { // what the stone mirrors, and what is out there
    float a = noise(q / 1500.0 + 0.2), b = noise(q.yx / 610.0 + uTime * 0.002);
    vec3 c = mix(vec3(0.012, 0.010, 0.030), vec3(0.110, 0.050, 0.200), smoothstep(0.42, 0.78, a * 0.65 + b * 0.35));
    c += vec3(0.02, 0.06, 0.12) * smoothstep(0.55, 0.8, noise(q / 830.0 + 0.7));
    vec2 star = floor(q / 26.0); float d = dice(star);
    return c + vec3(0.62, 0.60, 0.80) * step(0.94, d) * smoothstep(1.7, 0.4, length(q - (star + 0.2 + 0.6 * dice2(star + 5.0)) * 26.0)) * (0.55 + 0.45 * sin(uTime * (0.6 + d) + d * 90.0));
}

Surface beyond(float down) {
    float t = clamp(down / 38.0, 0.0, 1.0), pillar = noise(vec2(along() / 170.0, 0.37)) + 0.5 * noise(vec2(along() / 48.0, 0.71));
    float wall = 1.0 - smoothstep(0.45, 0.85, t + (pillar - 0.75) * 0.8);
    vec2 deep = below(0.55) * 1.1;
    vec3 stare = eyes(deep, 260.0, 0.45), dark = heavens(deep) + stare;
    vec3 rock = mix(vec3(0.150, 0.130, 0.205), vec3(0.020, 0.014, 0.035), t) * (0.45 + 0.7 * pillar);
    return Surface(mix(dark, rock, wall), (edgeward() * 0.7 + (rough.rg - 0.5) * 0.8) * wall, 0.4 * wall, 0.5 * (1.0 - wall) * min(stare.b, 1.0));
}

Surface ground() {
    float joint = smoothstep(2.0, 0.7, gap);
    vec3 c = mix(vec3(0.046, 0.043, 0.056), vec3(0.092, 0.085, 0.112), m.b * 0.55 + rough.a * 0.45 - 0.05);
    float vein = smoothstep(0.020, 0.0, abs(noise(world / 540.0 + (rough.rg - 0.5) * 0.10) - 0.5));
    c += vec3(0.034, 0.030, 0.048) * vein;
    c += heavens(below(0.30)) * 0.42;                                               // polished: the sky stands in it
    c += eyes(below(0.18), 430.0, 0.30) * 0.34;
    c += vec3(0.040, 0.034, 0.060) * smoothstep(2.0, 3.4, gap) * smoothstep(8.0, 3.6, gap);
    c *= 1.0 - 0.75 * joint;
    // Light in some of the joints, and a rune here and there.
    float breath = 0.55 + 0.45 * sin(uTime * 0.8 + m.a * 11.0), alive = smoothstep(0.62, 0.86, m.a) * breath + min(flare, 1.0);
    c += vec3(0.34, 0.16, 0.62) * (joint * 0.60 + 0.10 * exp(-gap / 7.0)) * alive;
    vec2 cell = floor(world / 270.0), q = world - (cell + 0.5 + (dice2(cell + 2.0) - 0.5) * 0.45) * 270.0;
    float d = dice(cell + 19.0), s = NOBODY;
    if (d > 0.45 && max(abs(q.x), abs(q.y)) < 44.0) s = rune(q / 34.0, d) * 34.0;
    float cut = smoothstep(2.3, 0.9, s), lit = 0.30 + 0.70 * max(smoothstep(0.75, 1.0, sin(uTime * 0.35 + d * 40.0)), min(flare, 1.0));
    c = mix(c, vec3(0.36, 0.24, 0.62) * lit, cut * 0.70);
    c += vec3(0.10, 0.05, 0.20) * exp(-max(s, 0.0) / 6.0) * step(s, 8.9) * lit * 0.6;
    float kerb = smoothstep(-16.0, 0.0, outside);
    c += vec3(0.05, 0.04, 0.08) * kerb;
    vec2 n = -plateRise(2.0) * smoothstep(7.0, 1.5, gap) * 0.55 + (rough.rg - 0.5) * 0.22 + (fine.rg - 0.5) * 0.08 + (vec2(m.b, fract(m.b * 7.7)) - 0.5) * 0.14 + edgeward() * kerb * 0.4;
    return Surface(c, n, 0.82, max(cut * lit * 0.35, joint * min(alive, 1.0) * 0.3));
}
#else

Surface top() { // black glass, a ring of light sunk into it
    vec2 q = onTop / 70.0 + seed, facet = plates(q);
    vec3 c = mix(vec3(0.052, 0.044, 0.078), vec3(0.118, 0.100, 0.165), facet.y * 0.6 + clouds(p / 40.0 + seed) * 0.4);
    c = mix(c, vec3(0.200, 0.170, 0.290), smoothstep(0.03, 0.008, facet.x) * 0.5);
    float small = min(room.x, room.y), breath = 0.62 + 0.38 * sin(uTime * 0.9 + seed);
    vec2 u = abs(onTop) - (room - small * 0.42); float ring = abs(length(max(u, 0.0)) + min(max(u.x, u.y), 0.0) - small * 0.10);
    float notch = smoothstep(0.30, 0.36, abs(fract(atan(onTop.y, onTop.x) * 1.9099 + 0.25) - 0.5)), lit = smoothstep(2.2, 0.9, ring) * notch;
    c = mix(c, vec3(0.50, 0.30, 0.86), lit * breath);
    c += vec3(0.13, 0.06, 0.26) * exp(-ring / 7.0) * breath * 0.6;
    c = mix(c, vec3(0.34, 0.29, 0.46), rim * 0.6);
    return Surface(c, (dice2(vec2(facet.y * 91.0, 3.0)) - 0.5) * 0.30 + away * rim * 0.55, 0.95, lit * breath * 0.6);
}

Surface wall() { // smooth, with a seam of light in the middle of each side
    float own = dice(vec2(floor((side + 200.0) / 50.0), seed)), breath = 0.62 + 0.38 * sin(uTime * 0.9 + seed);
    vec3 c = mix(vec3(0.026, 0.020, 0.042), vec3(0.105, 0.088, 0.150), h * 0.75 + own * 0.2);
    float seam = smoothstep(2.0, 0.9, abs(abs(side) - 9.0)) * smoothstep(0.08, 0.2, h) * smoothstep(0.9, 0.75, h);
    c = mix(c, vec3(0.52, 0.30, 0.90), seam * breath);
    c = mix(c, vec3(0.32, 0.27, 0.44), smoothstep(0.86, 1.0, h) * 0.6);
    return Surface(c, away * 0.8, 0.85, seam * breath * 0.6);
}
#endif
