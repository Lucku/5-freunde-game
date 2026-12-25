// The Halls of Time: sand that has drifted over a floor of brass clockwork. Now
// and then the clockwork stops for a second, and catches up. Over the edge: giant
// wheels in a violet haze. Blocks are clocks.
#define RAGGED 5.0
const vec3 BRASS = vec3(0.420, 0.290, 0.130), VIOLET = vec3(0.420, 0.270, 0.760);

/** The time of the clockwork: every 20 seconds it halts for one, then hurries. */
float clockwork() { float t = fract(uTime / 20.0) * 20.0; return uTime - (t < 1.2 ? t : 1.2 * max(1.0 - (t - 1.2) / 0.8, 0.0)); }
float wheel(vec2 q, float R, float teeth, float turn) { float a = atan(q.y, q.x) + turn; return length(q) - R - R * 0.05 - R * 0.055 * smoothstep(-0.4, 0.4, cos(a * teeth)); }
#ifndef BLOCK

/** A wheel with spokes. x: 1 = brass, y: distance to its nearest line. */
vec2 gear(vec2 q, float R, float teeth, float turn) {
    float r = length(q), a = atan(q.y, q.x) + turn, d = wheel(q, R, teeth, turn), spokes = abs(fract(a * 0.95493) - 0.5) * r / 0.95493, hollow = max(max(R * 0.30 - r, r - R * 0.78), 7.0 + R * 0.02 - spokes), on = max(d, -hollow);
    return vec2(smoothstep(0.8, -0.8, on), min(abs(on), abs(r - R * 0.88)));
}

Surface beyond(float down) {
    float t = clamp(down / 34.0, 0.0, 1.0), wall = 1.0 - smoothstep(0.86, 0.94, t), brick = along() / 58.0 + 0.5 * floor(t * 3.0), joint = min(abs(fract(brick) - 0.5) * -58.0 + 29.0, (0.5 - abs(fract(t * 3.0) - 0.5)) * 11.0);
    vec3 stone = mix(vec3(0.270, 0.205, 0.140), vec3(0.075, 0.055, 0.070), t) * (0.75 + 0.35 * dice(floor(vec2(brick, t * 3.0)))) * (1.0 - 0.45 * smoothstep(2.0, 0.6, joint));
    float now = clockwork(); vec3 c = mix(vec3(0.044, 0.026, 0.070), vec3(0.180, 0.110, 0.260), smoothstep(0.36, 0.70, noise(below(0.6) / 820.0 + uTime * 0.003)));
    for (float i = 0.0; i < 2.0; i++) { vec2 q = below(0.62 - 0.24 * i), cell = floor(q / 520.0 + i * 0.5); float odd = mod(cell.x + cell.y, 2.0) * 2.0 - 1.0; vec2 g = gear(q - (cell + 0.5 - i * 0.5) * 520.0, 236.0, 28.0, now * 0.09 * odd * (1.0 + i)); c = mix(c, mix(vec3(0.090, 0.055, 0.095), vec3(0.330, 0.215, 0.150), 0.25 + 0.55 * i) * (0.7 + 0.5 * smoothstep(5.0, 0.0, g.y)), g.x * (0.65 + 0.35 * i)); }
    c = mix(c, vec3(0.150, 0.095, 0.210), 0.30);
    float spill = smoothstep(0.60, 0.74, noise(vec2(along() / 120.0, 0.6))); stone = mix(stone, vec3(0.420, 0.320, 0.200) * (0.7 + 0.5 * noise(vec2(along() / 14.0, down / 260.0 - uTime * 0.22))), spill * 0.85); // sand runs over the edge
    return Surface(mix(c, stone, wall), wall * edgeward() * 0.6, 0.2 * wall, 0.0);
}

Surface ground() {
    float now = clockwork(), dune = noise(world / 940.0 + 0.23) * 0.62 + noise(world.yx / 390.0 + 0.6) * 0.30 + rough.a * 0.08, bare = smoothstep(0.525, 0.478, dune);
    vec2 lean = (texture(uNoise, world / 940.0 + 0.23).rg - 0.5) + (texture(uNoise, world.yx / 390.0 + 0.6).gr - 0.5) * 0.6;
    // Sand, in ripples.
    float wavy = noise(world / 520.0 + 0.8) * 9.0, ripple = sin((dot(world, vec2(0.86, 0.50)) / 21.0 + wavy) * 2.0 + rough.a * 2.0), height = 0.5 + 0.5 * ripple; vec3 sand = mix(vec3(0.222, 0.166, 0.104), vec3(0.362, 0.276, 0.176), dune * 0.55 + fine.a * 0.35 + 0.05) * (0.90 + 0.16 * height); vec2 slope = vec2(0.86, 0.50) * cos((dot(world, vec2(0.86, 0.50)) / 21.0 + wavy) * 2.0 + rough.a * 2.0) * -0.26 + lean * 0.8 + (fine.rg - 0.5) * 0.35;
    float gloss = 0.10, glow = 0.0;
    if (bare > 0.0) { // the clockwork: plates with wheels let into them
        const float LOT = 330.0; vec2 cell = floor(world / LOT), f = world - (cell + 0.5) * LOT; float own = dice(cell + 2.0), odd = mod(cell.x + cell.y, 2.0) * 2.0 - 1.0, edge = LOT * 0.5 - max(abs(f.x), abs(f.y)), R = 88.0 + 36.0 * own;
        vec3 plate = mix(vec3(0.128, 0.098, 0.076), vec3(0.212, 0.162, 0.112), rough.a * 0.6 + own * 0.4); vec2 g = gear(f, R, floor(R / 6.0), now * 0.16 * odd); vec2 s = f - vec2(1.0, own > 0.5 ? 1.0 : -1.0) * (R * 0.72 + 22.0); vec2 k = gear(s, 30.0, 12.0, -now * 0.16 * odd * R / 30.0);
        float pit = smoothstep(R * 1.17, R * 1.15, length(f)); plate = mix(plate, vec3(0.052, 0.036, 0.052), pit * 0.70); vec3 metal = mix(vec3(0.225, 0.152, 0.074), BRASS, rough.a * 0.5 + 0.5 * smoothstep(4.0, 0.5, g.y));
        plate = mix(plate, metal, g.x); plate *= 1.0 - 0.35 * smoothstep(7.0, 0.0, wheel(s, 30.0, 12.0, -now * 0.16 * odd * R / 30.0)); plate = mix(plate, BRASS * (0.75 + 0.5 * rough.a), k.x); plate *= 1.0 - 0.6 * smoothstep(2.6, 1.0, edge); plate = mix(plate, BRASS * 0.8, smoothstep(1.6, 0.8, abs(edge - 9.0)) * 0.6);
        slope = mix(slope, normalize(f + 1e-3) * smoothstep(3.0, 0.0, g.y) * g.x * 0.35 + (rough.rg - 0.5) * 0.10, bare); gloss = mix(gloss, 0.45 + 0.35 * max(g.x, k.x), bare); sand = mix(sand, plate, bare); sand *= 1.0 - 0.30 * smoothstep(0.95, 0.2, bare) * smoothstep(0.0, 0.15, bare);
    }
    // Tears in time: thin, violet, they pulse.
    float tear = abs(noise(world / 700.0 + (rough.rg - 0.5) * 0.07 + 0.45) - 0.5), there = smoothstep(0.55, 0.72, noise(world / 610.0 + 0.05)), beat = 0.55 + 0.45 * sin(now * 1.1 + rough.a * 9.0); float line = smoothstep(0.0050, 0.0015, tear) * there;
    sand *= 1.0 - 0.35 * smoothstep(0.016, 0.004, tear) * there; sand = mix(sand, VIOLET * (0.55 + 0.35 * beat), line); sand += vec3(0.055, 0.026, 0.105) * smoothstep(0.034, 0.0, tear) * there * beat + vec3(0.09, 0.05, 0.17) * min(flare, 1.0); glow = line * beat * 0.22;
    float kerb = smoothstep(-24.0, -23.0, outside), tick = abs(fract(along() / 24.0) - 0.5) * 24.0, high = step(mod(floor(along() / 24.0), 5.0), 0.5); // a scale runs along the edge
    vec3 rim_ = mix(vec3(0.185, 0.132, 0.080), BRASS, rough.a * 0.6); rim_ = mix(rim_, vec3(0.070, 0.045, 0.035), smoothstep(1.8, 0.9, tick) * step(-20.0 + 9.0 * (1.0 - high), outside) * step(outside, -5.0) * 0.8); sand = mix(sand, rim_, kerb * (1.0 - 0.75 * smoothstep(0.50, 0.62, dune)));
    return Surface(sand, slope, mix(gloss, 0.7, kerb * 0.6), glow);
}
#else

Surface top() { // the face of a clock
    float small = min(room.x, room.y), r = length(onTop), a = atan(onTop.x, -onTop.y), R = small * 0.86, now = clockwork() * (seed > 25.0 ? 1.0 : -1.0); // some run backwards
    vec3 c = mix(vec3(0.165, 0.112, 0.078), vec3(0.300, 0.212, 0.142), 0.5 * clouds(p / 30.0 + seed) + 0.5 * value(vec2(onTop.x / 50.0, onTop.y / 4.0))); vec2 n = away * rim * 0.6; float gloss = 0.35;
    float face = smoothstep(R, R - 1.2, r); vec3 paper = mix(vec3(0.400, 0.345, 0.260), vec3(0.520, 0.460, 0.355), clouds(p / 24.0 + seed)) * (1.0 - 0.35 * smoothstep(R * 0.6, R, r));
    float hour = abs(fract(a * 1.909859 + 0.5) - 0.5) / 1.909859 * r, minute = abs(fract(a * 9.549297 + 0.5) - 0.5) / 9.549297 * r, ink = max(smoothstep(2.6, 1.6, hour) * step(R * 0.70, r) * step(r, R * 0.90), smoothstep(1.2, 0.5, minute) * step(R * 0.83, r) * step(r, R * 0.90)); ink = max(ink, smoothstep(1.4, 0.6, abs(r - R * 0.62)) * 0.6);
    for (float i = 0.0; i < 2.0; i++) { float t = (now * (i > 0.5 ? 1.0 : 0.0833) * 0.35 + seed * (1.0 + i)); vec2 w = vec2(sin(t), -cos(t)); float l = dot(onTop, w), s = abs(dot(onTop, vec2(-w.y, w.x))), reach = R * (i > 0.5 ? 0.80 : 0.50); ink = max(ink, smoothstep(0.8, -0.8, s - (3.6 - i) * (1.0 - l / reach * 0.7)) * step(-R * 0.14, l) * step(l, reach)); }
    paper = mix(paper, vec3(0.105, 0.052, 0.120), ink); paper = mix(paper, BRASS * 1.3, smoothstep(R * 0.085, R * 0.07, r)); c = mix(c, paper, face); n *= 1.0 - face; gloss = mix(gloss, 0.85, face);
    float ring = smoothstep(4.6, 3.6, abs(r - R - 2.0)); c = mix(c, mix(BRASS * 0.7, vec3(0.680, 0.500, 0.250), 0.5 + 0.5 * dot(onTop / max(r, 1.0), vec2(-0.6, -0.8))), ring); n = mix(n, onTop / max(r, 1.0) * (r - R - 2.0) / 4.6, ring); gloss = mix(gloss, 0.9, ring); c += vec3(0.07, 0.05, 0.03) * rim;
    return Surface(c, n, gloss, 0.0);
}

Surface wall() { // panels, a pendulum in some
    float cell = side / 46.0 + 0.5, u = (fract(cell) - 0.5) * 46.0, own = dice(vec2(floor(cell), seed)), box = max(abs(u) - 14.0, abs(h - 0.50) * 24.0 - 8.5), in_ = smoothstep(0.8, -0.8, box); vec3 c = mix(vec3(0.062, 0.042, 0.034), vec3(0.255, 0.180, 0.120), h) * (0.8 + 0.3 * value(vec2(side / 3.0, h * 2.0)));
    float swing = 8.5 * sin(clockwork() * 2.4 + own * 6.0), bob = length(vec2(u - swing, (h - 0.42) * 24.0)); vec3 dark = vec3(0.026, 0.016, 0.030); dark = mix(dark, BRASS * 1.2, smoothstep(4.0, 3.0, bob) + 0.7 * smoothstep(1.2, 0.5, abs(u - swing * (0.86 - h) * 2.2)) * step(0.42, h)); c = mix(c, dark, in_); c = mix(c, BRASS * (0.6 + 0.6 * h), smoothstep(1.7, 0.9, abs(box)) + smoothstep(0.05, 0.03, abs(h - 0.92)));
    return Surface(c, away * 0.8 * (1.0 - in_), 0.4, 0.0);
}
#endif
