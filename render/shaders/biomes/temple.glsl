// The Temple of the Spirits: worn slabs, large mandalas of gold that light up
// ring by ring, incense. Over the edge: mountains in mist, and lanterns that rise.
// Blocks are shrines with a lotus and candles.
#define RAGGED 3.0
const vec3 GOLD = vec3(0.560, 0.385, 0.145);

/** A ring of petals, as a distance: negative inside. */
float petals(float r, float a, float count, float in_, float out_) { float u = abs(fract(a / 6.28318530718 * count) - 0.5) * 2.0; return r - mix(out_, in_, u * u); }
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 40.0, 0.0, 1.0), wall = 1.0 - smoothstep(0.88, 0.95, t), step_ = fract(t * 4.0);
    vec3 stone = mix(vec3(0.235, 0.165, 0.100), vec3(0.070, 0.045, 0.030), t) * (0.72 + 0.45 * smoothstep(0.0, 0.22, step_)) * (0.8 + 0.4 * fine.a);
    vec2 deep = below(0.55); float ridge = noise(deep / 1100.0), peak = noise(deep.yx / 420.0 + 0.3), high = ridge * 0.65 + peak * 0.35, mist = noise(below(0.35) / 640.0 + uTime * vec2(0.006, 0.002));
    vec3 c = mix(vec3(0.060, 0.040, 0.034), vec3(0.250, 0.155, 0.080), smoothstep(0.38, 0.66, high) * (0.6 + 0.8 * noise(deep / 90.0)));
    c = mix(c, vec3(0.330, 0.225, 0.125), smoothstep(0.42, 0.68, mist) * 0.75);
    for (float i = 0.0; i < 2.0; i++) { // lanterns
        vec2 q = below(0.30 + 0.15 * i) + vec2(14.0 * sin(uTime * 0.4 + i), uTime * (9.0 + 5.0 * i)), cell = floor(q / 150.0), f = q - (cell + 0.2 + 0.6 * dice2(cell + i * 7.0)) * 150.0; float on = step(0.45, dice(cell + 4.0 + i));
        c += on * (vec3(0.95, 0.52, 0.16) * smoothstep(6.0 - i, 3.0 - i, max(abs(f.x) * 1.25, abs(f.y))) + vec3(0.30, 0.135, 0.035) * exp(-length(f) / 13.0));
    }
    return Surface(mix(c, stone, wall), wall * edgeward() * mix(0.15, 0.8, smoothstep(0.75, 1.0, step_)), 0.15 * wall, 0.0);
}

Surface ground() {
    const vec2 SLAB = vec2(168.0, 84.0); float row = floor(world.y / SLAB.y), shift = mod(row, 2.0) * 0.5 + 0.12 * dice(vec2(row, 4.0)); vec2 q = world / SLAB + vec2(shift, 0.0), cell = floor(q), e = (0.5 - abs(q - cell - 0.5)) * SLAB; float joint = min(e.x, e.y) + (fine.a - 0.5) * 2.2, own = dice(cell + 8.0);
    vec3 c = mix(vec3(0.122, 0.084, 0.052), vec3(0.232, 0.166, 0.104), own * 0.40 + rough.a * 0.45 + fine.a * 0.20 - 0.04);
    c = mix(c, vec3(0.190, 0.160, 0.078), smoothstep(0.62, 0.80, noise(world / 520.0 + 0.4)) * 0.35);                                       // a breath of moss
    float chip = smoothstep(0.62, 0.78, m.a) * smoothstep(0.16, 0.05, m.g); c *= 1.0 - 0.45 * chip; c *= 1.0 - 0.58 * smoothstep(3.0, 1.0, joint); c += vec3(0.034, 0.026, 0.016) * smoothstep(2.6, 4.0, joint) * smoothstep(8.0, 4.5, joint);
    vec2 slope = (dice2(cell) - 0.5) * 0.18 + (rough.rg - 0.5) * 0.36 + (fine.rg - 0.5) * 0.30; float gloss = 0.34, glow = 0.0;
    // The mandala: rings and petals, sunk into the slabs.
    const float LOT = 1040.0; vec2 lot = floor(world / LOT), f = world - (lot + 0.5 + 0.10 * (dice2(lot + 2.0) - 0.5)) * LOT; float r = length(f), a = atan(f.y, f.x);
    if (r < 372.0) {
        float ring = floor(r / 62.0), dir = mod(ring, 2.0) < 0.5 ? 1.0 : -1.0, turn = a + dir * 0.13 * ring, line = smoothstep(2.4, 1.2, abs(r - 62.0 * floor(r / 62.0 + 0.5))) * step(20.0, r);
        float count = 6.0 + 6.0 * ring, in_ = ring * 62.0 + 9.0, petal = petals(r, turn, count, in_ + 6.0, in_ + 43.0); line = max(line, smoothstep(2.0, 0.9, abs(petal)) * step(in_, r));
        float bead = length(vec2((fract(turn / 6.28318530718 * count + 0.5) - 0.5) * 6.28318530718 * r / count, r - in_ - 32.0)); line = max(line, smoothstep(5.2, 4.0, bead) * step(1.0, ring)); line = max(line, smoothstep(2.0, 0.9, abs(r - 28.0)) + smoothstep(9.0, 8.0, r));
        float worn = smoothstep(0.30, 0.52, noise(world / 330.0 + 0.7) * 0.7 + fine.a * 0.3), t = fract(uTime / 17.0 + dice(lot)) * 17.0 - 2.0, wave = r / 62.0;
        float lit = smoothstep(wave - 0.4, wave + 0.3, t) * smoothstep(wave * 0.4 + 9.5, wave * 0.4 + 7.0, t); lit = max(lit, min(flare, 1.0)); line = min(line, 1.0);
        c *= 1.0 - 0.16 * smoothstep(372.0, 368.0, r); c = mix(c, GOLD * mix(0.66, 1.18, lit), line * mix(0.36 + 0.34 * worn, 0.88, lit)); c += vec3(0.085, 0.052, 0.014) * lit * smoothstep(372.0, 330.0, r);
        gloss = mix(gloss, 0.75, line * worn); glow = line * lit * 0.22;
    }
    float kerb = smoothstep(-27.0, -26.0, outside + 1.5 * fine.a), u = fract(along() / 32.0), v = (outside + 26.0) / 26.0; // a border of keys
    float key = max(max(step(abs(v - 0.80), 0.05), step(abs(u - 0.10), 0.05) * step(0.20, v) * step(v, 0.85)), max(step(abs(v - 0.22), 0.05) * step(0.10, u) * step(u, 0.70), step(abs(u - 0.70), 0.05) * step(0.22, v) * step(v, 0.60)));
    c = mix(c, mix(vec3(0.205, 0.140, 0.080) * (0.75 + 0.5 * rough.a), GOLD * 0.72, key * 0.75), kerb);
    return Surface(c, mix(slope, edgeward() * 0.3 * smoothstep(-5.0, 0.0, outside) + (fine.rg - 0.5) * 0.2, kerb), gloss, glow);
}
#else

float flame(vec2 q, float n) { return (0.80 + 0.20 * sin(uTime * (5.0 + n) + n * 9.0) * value(vec2(uTime * 3.0, n * 5.0))) * step(0.0, 1.0); }

Surface top() { // dark wood lacquer, a lotus of stone, candles in the corners
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), r = length(onTop), a = atan(onTop.y, onTop.x);
    vec3 c = mix(vec3(0.190, 0.098, 0.052), vec3(0.330, 0.190, 0.100), 0.5 * clouds(p / 34.0 + seed) + 0.5 * value(vec2(onTop.x / 60.0, onTop.y / 3.6))); vec2 n = away * rim * 0.6; float gloss = 0.5, glow = 0.0;
    float gold = smoothstep(2.6, 1.6, abs(inwards - 10.0)) + smoothstep(1.8, 0.9, abs(inwards - 16.0));
    float R = small * 0.66, disc = smoothstep(R, R - 1.4, r); c = mix(c, vec3(0.075, 0.046, 0.030), disc); gold += smoothstep(2.4, 1.4, abs(r - R));
    for (float i = 0.0; i < 3.0; i++) { // three rows of petals, the inner ones higher
        float count = 12.0 - 2.0 * i, reach = R * (0.92 - 0.27 * i), turn = a + i * 0.26 + seed, d = petals(r, turn, count, reach * 0.55, reach), on = smoothstep(0.8, -0.8, d), u = (fract(turn / 6.28318530718 * count) - 0.5) * 2.0;
        vec3 petal = mix(vec3(0.270, 0.130, 0.090), vec3(0.660, 0.420, 0.290), smoothstep(reach * 0.35, reach, r)) * (1.0 - 0.45 * u * u); c = mix(c, petal + vec3(0.14, 0.09, 0.04) * smoothstep(3.0, 0.8, abs(d + 1.5)), on);
        n = mix(n, vec2(cos(a), sin(a)) * 0.45 + vec2(-sin(a), cos(a)) * u * 0.6, on);
    }
    float heart_ = smoothstep(R * 0.24, R * 0.22, r); c = mix(c, GOLD * (0.9 + 0.5 * step(0.5, value(p / 2.6))), heart_);
    if (small > 34.0) { vec2 at_ = abs(onTop) - (room - 25.0); float k = dice(sign(onTop) + seed), d = length(at_), burns = flame(p, k), wax = smoothstep(8.5, 7.5, d); c += vec3(0.420, 0.200, 0.055) * exp(-d / 11.0) * burns; c = mix(c, vec3(0.700, 0.560, 0.380), wax); c = mix(c, vec3(1.0, 0.82, 0.42), smoothstep(4.4, 2.6, d) * burns); glow = smoothstep(4.6, 2.4, d) * burns * 0.9; }
    gold = min(gold, 1.0); c = mix(c, GOLD * 1.15, gold); c += vec3(0.06, 0.045, 0.025) * rim;
    return Surface(c, n, mix(gloss, 0.85, gold), glow);
}

Surface wall() { // niches, a small light in each
    float cell = side / 42.0 + 0.5, u = fract(cell) - 0.5, own = dice(vec2(floor(cell), seed)), arch = max(abs(u) * 42.0 - 11.0, (h - 0.72 + u * u * 1.6) * 34.0), niche = smoothstep(0.8, -0.8, max(arch, (0.16 - h) * 30.0));
    vec3 c = mix(vec3(0.090, 0.052, 0.032), vec3(0.300, 0.190, 0.110), h) * (0.8 + 0.35 * value(vec2(side / 9.0, h * 5.0 + seed)));
    float burns = step(0.25, own) * flame(vec2(0.0), own), d = length(vec2(u * 42.0, (h - 0.34) * 22.0)); vec3 in_ = vec3(0.030, 0.016, 0.012) + (vec3(0.55, 0.245, 0.060) * exp(-d / 6.0) + vec3(0.55, 0.42, 0.25) * smoothstep(3.0, 1.6, d)) * burns;
    c = mix(c, in_, niche); c = mix(c, GOLD * (0.5 + 0.6 * h), smoothstep(1.6, 0.8, abs(arch)) * step(0.16, h) * 0.8 + smoothstep(0.05, 0.03, abs(h - 0.88)) * (1.0 - niche));
    return Surface(c, away * 0.8 * (1.0 - niche), 0.4, niche * burns * smoothstep(3.4, 1.4, d) * 0.8);
}
#endif
