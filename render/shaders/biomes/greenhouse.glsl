// The Thorn Garden: an old greenhouse. Cracked tiles, broken from below by
// crimson roots, soil in the gaps. Over the edge: iron frames, and a red glow far
// below. Kinds of block: 0 = a planter, 1 = a hedge of thorns.
#define RAGGED 4.0
const vec3 ROOT = vec3(0.245, 0.096, 0.094);
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 30.0, 0.0, 1.0), wall = step(down, 30.0); vec2 q = below(0.50); float pulse = 0.7 + 0.3 * sin(uTime * 0.8), deep = noise(q / 700.0 + uTime * 0.002) * 0.6 + noise(q.yx / 240.0) * 0.4; vec3 c = mix(vec3(0.026, 0.016, 0.018), vec3(0.120, 0.044, 0.046), smoothstep(0.40, 0.70, deep) * pulse);
    float root = smoothstep(0.030, 0.010, abs(noise(below(0.38) / 520.0 + 0.3) - 0.5)); c = mix(c, vec3(0.105, 0.050, 0.046), root); vec2 bar = abs(fract(below(0.25) / vec2(118.0, 164.0)) - 0.5); float iron = max(smoothstep(0.455, 0.465, bar.x), smoothstep(0.465, 0.475, bar.y)); c = mix(c, vec3(0.062, 0.072, 0.066), iron); // frames without glass
    vec3 brick = mix(vec3(0.190, 0.185, 0.160), vec3(0.060, 0.050, 0.046), t) * (0.7 + 0.5 * dice(floor(vec2(along() / 36.0 + 0.5 * floor(down / 10.0), down / 10.0)))); float vine = smoothstep(0.050, 0.020, abs(noise(vec2(along() / 130.0, down / 210.0)) - 0.5)); brick = mix(brick, ROOT * (0.9 - 0.4 * t), vine);
    return Surface(mix(c, brick, wall), wall * (edgeward() * 0.6 + (fine.rg - 0.5) * 0.6), 0.2, 0.0);
}

Surface ground() {
    const float TILE = 74.0; vec2 q = world + (rough.rg - 0.5) * 5.0, cell = floor(q / TILE), f = q - (cell + 0.5) * TILE; float edge = TILE * 0.5 - max(abs(f.x), abs(f.y)), own = dice(cell + 4.0), odd = mod(cell.x + cell.y, 2.0), wild = noise(world / 760.0 + 0.35) * 0.7 + rough.a * 0.3;
    vec3 c = mix(vec3(0.118, 0.138, 0.118), vec3(0.205, 0.226, 0.192), own * 0.45 + rough.a * 0.35 + 0.16 * odd); c *= 0.88 + 0.22 * fine.a; float glaze = smoothstep(1.4, 0.6, abs(length(f) - 24.0)) + smoothstep(1.2, 0.5, abs(abs(f.x) - abs(f.y)) * 0.7) * step(length(f), 24.0); c = mix(c, vec3(0.098, 0.150, 0.128), min(glaze, 1.0) * 0.45 * step(0.35, own)); // a faded pattern
    float crack = smoothstep(0.26, 0.06, m.g) * smoothstep(0.42, 0.56, wild), gone = step(0.80 - 0.45 * smoothstep(0.52, 0.66, wild), own); c *= 1.0 - 0.60 * crack; vec2 slope = (dice2(cell) - 0.5) * (0.12 + 0.30 * smoothstep(0.45, 0.62, wild)) + (fine.rg - 0.5) * 0.25 - crackRise(1.5) * crack * 0.8; float gloss = 0.40;
    // Where tiles are missing: soil, and what grows there.
    float soil = max(gone * smoothstep(-0.5, 2.0, edge + (fine.a - 0.5) * 7.0), smoothstep(3.0, 1.2, edge)); vec3 earth = mix(vec3(0.054, 0.047, 0.037), vec3(0.132, 0.114, 0.080), fine.a * 0.7 + rough.a * 0.3); earth = mix(earth, vec3(0.105, 0.150, 0.058), smoothstep(0.52, 0.66, noise(world / 96.0)) * 0.75 * gone); c = mix(c, earth, soil); slope = mix(slope, (fine.rg - 0.5) * 1.1, soil); gloss = mix(gloss, 0.08, soil); c += vec3(0.034, 0.038, 0.030) * smoothstep(3.0, 4.5, edge) * smoothstep(8.0, 5.0, edge) * (1.0 - soil);
    // Roots: thick ones that branch, with thorns, lifted off the ground.
    vec2 A = world / 980.0 + 0.12, C = world.yx / 700.0 + 0.55; float a = noise(A), b = noise(C), steepA = length(vec2(noise(A + vec2(0.012, 0.0)), noise(A + vec2(0.0, 0.012))) - a) / 11.8, steepB = length(vec2(noise(C + vec2(0.012, 0.0)), noise(C + vec2(0.0, 0.012))) - b) / 8.4, there = smoothstep(0.40, 0.56, wild), thick = abs(a - 0.5) / max(steepA, 0.0004) + (fine.a - 0.5) * 2.5, thin = abs(b - 0.5) / max(steepB, 0.0006) + (fine.a - 0.5) * 1.5, R1 = 8.0 * there + 1.0, R2 = 4.8 * there, on1 = smoothstep(R1, R1 - 1.6, thick) * there, on2 = smoothstep(R2, R2 - 1.4, thin) * there, thorn = step(0.80, dice(floor(world / 13.0))) * smoothstep(5.5, 1.0, length(world - (floor(world / 13.0) + 0.5) * 13.0)) * max(smoothstep(R1 + 9.0, R1, thick), smoothstep(R2 + 7.0, R2, thin)) * there;
    c *= 1.0 - 0.45 * max(smoothstep(R1 + 8.0, R1, thick), smoothstep(R2 + 5.0, R2, thin)) * there; float pulse = 0.5 + 0.5 * sin(uTime * 0.9 - (world.x + world.y) / 210.0); vec3 bark = mix(vec3(0.082, 0.034, 0.038), ROOT, 0.35 + 0.65 * max(1.0 - thick / R1, 1.0 - thin / max(R2, 0.1))) * (0.72 + 0.55 * fine.a) * (0.92 + 0.22 * pulse); c = mix(c, vec3(0.250, 0.110, 0.085), thorn); c = mix(c, bark, max(on1, on2)); slope = mix(slope, (texture(uNoise, world / 980.0 + 0.12).rg - 0.5) * sign(a - 0.5) * -2.2 * smoothstep(0.0, R1, thick) + (fine.rg - 0.5) * 0.4, max(on1, on2)); gloss = mix(gloss, 0.35, max(on1, on2)); c += vec3(0.14, 0.022, 0.026) * min(flare, 1.0) * max(max(on1, on2), crack);
    float kerb = smoothstep(-20.0, -19.0, outside), e = (0.5 - abs(fract(along() / 64.0) - 0.5)) * 64.0; c = mix(c, vec3(0.182, 0.190, 0.165) * (0.75 + 0.45 * rough.a) * (1.0 - 0.55 * smoothstep(2.2, 0.8, e)), kerb * (1.0 - max(on1, on2)));
    return Surface(c, slope + edgeward() * kerb * 0.2, gloss, 0.0);
}
#else

/** Stems that cross each other, with thorns. xy: slope, z: how high (0 = nothing here), w: along the stem. */
vec4 stems(vec2 q, float n) {
    vec4 best = vec4(0.0);
    for (float i = 0.0; i < 5.0; i++) { float a = i * 1.257 + n, bend = 0.55 * sin(dot(q, vec2(cos(a), sin(a))) * 1.3 + i * 2.0 + n); vec2 w = vec2(cos(a), sin(a)); float l = dot(q, w), s = dot(q, vec2(-w.y, w.x)) + bend, k = floor(s / 1.55 + 0.5), u = s - k * 1.55, wide = 0.25 + 0.10 * dice(vec2(k, i)), on = 1.0 - abs(u) / wide, high = on > 0.0 ? 0.35 + 0.12 * i + 0.25 * sqrt(on) : 0.0; float tooth = abs(fract(l * 1.6 + k * 0.37) - 0.5), spike = step(tooth * 2.4 + (abs(u) - wide) * 1.9, 0.42) * step(0.0, abs(u) - wide) * step(abs(u), wide + 0.24); high = max(high, spike * (0.34 + 0.12 * i)); if (high > best.z) best = vec4(vec2(-w.y, w.x) * u / wide * 0.8, high, l); }
    return best;
}

Surface top() {
    if (vData.x > 0.5) { // the hedge
        vec4 s = stems(p / 17.0, seed); float leaf = clouds(p / 8.0 + seed); vec3 c = mix(vec3(0.030, 0.042, 0.022), vec3(0.100, 0.142, 0.060), leaf); vec2 n = bumpy(p / 6.0) * 1.2; if (s.z > 0.0) { c = mix(vec3(0.074, 0.036, 0.032), vec3(0.285, 0.150, 0.118), s.z) * (0.8 + 0.4 * value(vec2(s.w * 3.0, seed))); n = s.xy; }
        vec2 cell = floor(p / 31.0), f = p - (cell + 0.3 + 0.4 * dice2(cell + seed)) * 31.0; float d = dice(cell + seed), R = 6.0 + 5.0 * d, r = length(f), b = atan(f.y, f.x), rose = smoothstep(R, R - 1.4, r + 1.2 * sin(b * 5.0)) * step(0.70, d), fold = sin((r / R * 2.2 + b / 6.2832) * 6.2832); c = mix(c, mix(vec3(0.200, 0.024, 0.040), vec3(0.500, 0.085, 0.115), 0.5 + 0.4 * fold), rose); n = mix(n, f / R * 0.8, rose); c = mix(c, c * 1.5 + 0.02, rim * 0.5);
        return Surface(c, n + away * rim * 0.4, 0.3, 0.0);
    }
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), frame = smoothstep(11.0, 10.0, inwards), leaf = clouds(p / 12.0 + seed); vec3 c = mix(vec3(0.052, 0.036, 0.028), vec3(0.130, 0.092, 0.064), value(p / 5.0)); vec2 n = bumpy(p / 6.0); c *= 1.0 - 0.5 * smoothstep(20.0, 10.0, inwards);
    float green = smoothstep(0.38, 0.52, leaf); c = mix(c, mix(vec3(0.055, 0.082, 0.034), vec3(0.200, 0.262, 0.098), clouds(p / 5.0)), green); vec4 s = stems(p / 25.0 + 3.0, seed + 2.0); if (s.z > 0.55) { c = mix(vec3(0.080, 0.040, 0.034), vec3(0.270, 0.150, 0.115), s.z); n = s.xy; }
    vec2 cell = floor(p / 39.0), f = p - (cell + 0.3 + 0.4 * dice2(cell + seed)) * 39.0; float d = dice(cell + seed), R = 9.0 + 6.0 * d, r = length(f), b = atan(f.y, f.x), rose = smoothstep(R, R - 1.4, r + 1.6 * sin(b * 5.0 + d * 9.0)) * step(0.48, d), fold = sin((r / R * 2.6 + b / 6.2832) * 6.2832); c *= 1.0 - 0.4 * smoothstep(R + 7.0, R, r) * step(0.48, d) * (1.0 - rose); c = mix(c, mix(vec3(0.210, 0.024, 0.042), vec3(0.520, 0.095, 0.125), 0.5 + 0.35 * fold + 0.2 * (1.0 - r / R)), rose); n = mix(n, f / R * 0.8 + 0.3 * fold * f / max(r, 1.0), rose);
    c = mix(c, mix(vec3(0.150, 0.158, 0.138), vec3(0.290, 0.300, 0.262), value(p / 7.0 + seed)) * (1.0 - 0.4 * smoothstep(0.06, 0.02, plates(p / 33.0).x)), frame); n = mix(n, away * rim * 0.6, frame);
    return Surface(c, n, mix(0.25, 0.2, frame), 0.0);
}

Surface wall() {
    if (vData.x > 0.5) { vec4 s = stems(vec2(side, h * 26.0) / 15.0, seed); vec3 c = mix(vec3(0.016, 0.018, 0.011), vec3(0.060, 0.076, 0.034), h); if (s.z > 0.0) c = mix(vec3(0.036, 0.018, 0.017), vec3(0.235, 0.120, 0.096), s.z * (0.35 + 0.65 * h)); return Surface(c, away * 0.5 + s.xy * 0.6, 0.25, 0.0); }
    float row = h * 3.0, x = side / 27.0 + 0.5 * floor(row); vec2 f = abs(vec2(fract(x), fract(row)) - 0.5); float own = dice(vec2(floor(x), floor(row) + seed)); vec3 c = mix(vec3(0.070, 0.072, 0.064), vec3(0.245, 0.252, 0.220), h * 0.7 + own * 0.25) * (1.0 - 0.45 * max(smoothstep(0.45, 0.49, f.x), smoothstep(0.38, 0.46, f.y))); float vine = smoothstep(0.11, 0.05, abs(value(vec2(side / 19.0 + seed, h * 2.2)) - 0.5)) * step(0.35, value(vec2(side / 60.0, seed))); c = mix(c, ROOT * (0.5 + 0.7 * h), vine);
    return Surface(c, away * 0.75, 0.15, 0.0);
}
#endif
