// The Poison Bog: dark mud with roots, puddles that do no harm, fungi that shine.
// The bright pools are toxic (SLUDGE). Over the edge: the swamp below, in fumes.
// Blocks are old stones, overgrown and dripping.
#define RAGGED 13.0
const vec3 TOXIC = vec3(0.560, 0.920, 0.130);
#ifndef BLOCK

float pools(vec2 w) { // distance to the nearest pool, negative inside
    float d = 1e3;
    for (int i = 0; i < 16; i++) { if (float(i) >= uPoolCount) break; vec2 q = abs(w - uPools[i].xy) - uPools[i].zw + 34.0; d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 34.0); }
    return d;
}

/** Thick bubbling sludge. xyz: colour, w: how bright. */
vec4 sludge(vec2 q, float shore) {
    vec2 slow = uTime * vec2(5.0, -3.0); float a = noise((q + slow) / 340.0), b = noise((q.yx - slow * 1.6) / 140.0 + a * 0.35), swirl = a * 0.55 + b * 0.45;
    vec3 c = mix(vec3(0.120, 0.225, 0.020), vec3(0.370, 0.590, 0.060), smoothstep(0.34, 0.68, swirl)); float bright = smoothstep(0.55, 0.75, swirl);
    vec2 cell = floor(q / 38.0), f = q - (cell + 0.25 + 0.5 * dice2(cell)) * 38.0; float d = dice(cell + 3.0), t = fract(uTime * (0.16 + 0.16 * d) + d * 9.0), R = 11.0 * t * (0.5 + 0.5 * d), r = length(f), there = step(0.45, d) * step(r, 20.0);
    c += TOXIC * smoothstep(1.6, 0.4, abs(r - R)) * there * smoothstep(1.0, 0.85, t) * 0.50; c = mix(c, vec3(0.620, 0.860, 0.240), smoothstep(R, 0.0, r) * there * 0.35 * step(t, 0.92));
    c = mix(c, vec3(0.690, 0.840, 0.330), smoothstep(-9.0, -1.0, shore) * 0.55);                                                      // foam at the edge
    return vec4(c, 0.10 + 0.22 * bright);
}

Surface beyond(float down) {
    float t = clamp(down / 46.0, 0.0, 1.0), wavy = noise(vec2(along() / 170.0, 0.2)), wall = 1.0 - smoothstep(0.58, 0.90, t + (wavy - 0.5) * 0.7);
    vec3 mud = mix(vec3(0.150, 0.128, 0.062), vec3(0.040, 0.044, 0.022), t) * (0.6 + 0.8 * noise(vec2(along() / 34.0, t * 0.6))); float root = smoothstep(0.045, 0.015, abs(noise(vec2(along() / 88.0, t * 0.22)) - 0.5)); mud = mix(mud, vec3(0.230, 0.180, 0.095) * (1.0 - 0.6 * t), root);
    vec2 deep = below(0.45); float a = noise(deep / 760.0 + uTime * 0.002), fume = noise(below(0.28) / 420.0 + uTime * vec2(0.008, -0.005)); vec3 c = mix(vec3(0.036, 0.052, 0.018), vec3(0.130, 0.185, 0.040), smoothstep(0.36, 0.66, a)); c = mix(c, vec3(0.215, 0.285, 0.070), smoothstep(0.45, 0.72, fume) * 0.7);
    return Surface(mix(c, mud, wall), wall * (edgeward() * 0.6 + (rough.rg - 0.5) * 0.9), 0.35 * wall, 0.0);
}

Surface ground() {
    float shore = pools(world) + (rough.a - 0.35) * 10.0, in_pool = smoothstep(1.2, -1.2, shore), big = noise(world / 780.0 + 0.4), some = noise(world.yx / 330.0 + 0.15), soft = noise(mat2(0.6, 0.8, -0.8, 0.6) * world / 97.0); fine = mix(fine, texture(uNoise, mat2(0.6, -0.8, 0.8, 0.6) * world / 113.0), 0.6);
    vec3 c = mix(vec3(0.112, 0.090, 0.050), vec3(0.240, 0.200, 0.112), rough.a * 0.55 + soft * 0.40 - 0.02); c = mix(c, mix(vec3(0.096, 0.106, 0.036), vec3(0.212, 0.222, 0.074), soft * 0.8 + 0.1), smoothstep(0.44, 0.58, some * 0.72 + soft * 0.28) * 0.85); // mud, and what grows on it
    vec2 slope = (rough.rg - 0.5) * 0.95 + (fine.rg - 0.5) * 0.65; float gloss = 0.30 + 0.25 * smoothstep(0.5, 0.35, rough.a), glow = 0.0;
    float root = abs(noise(world / 610.0 + (rough.rg - 0.5) * 0.05 + 0.7) - 0.5), is_root = smoothstep(0.017, 0.010, root) * smoothstep(0.38, 0.55, noise(world / 440.0 + 0.9)); c *= 1.0 - 0.30 * smoothstep(0.030, 0.012, root) * (1.0 - is_root) * smoothstep(0.38, 0.55, noise(world / 440.0 + 0.9)); c = mix(c, mix(vec3(0.120, 0.088, 0.046), vec3(0.265, 0.205, 0.115), smoothstep(0.012, 0.0, root)) * (0.7 + 0.6 * fine.a), is_root);
    // Puddles: dark and still, no harm in them.
    float wet = big * 0.70 + rough.a * 0.20 + fine.a * 0.10, puddle = smoothstep(0.565, 0.580, wet) * smoothstep(20.0, 46.0, shore); c *= 1.0 - 0.40 * smoothstep(0.520, 0.565, wet) * (1.0 - puddle);
    vec3 water = mix(vec3(0.040, 0.052, 0.024), vec3(0.078, 0.100, 0.044), noise(below(0.08) / 210.0)) ; water = mix(water, vec3(0.125, 0.165, 0.050), smoothstep(0.56, 0.60, noise(mat2(0.6, 0.8, -0.8, 0.6) * world / 150.0)) * 0.35); c = mix(c, water, puddle); slope = mix(slope, vec2(0.0), puddle); gloss = mix(gloss, 0.95, puddle);
    // Fungi in groups; they brighten and fade.
    vec2 cell = floor(world / 62.0), f = world - (cell + 0.2 + 0.6 * dice2(cell)) * 62.0; float d = dice(cell + 5.0), R = 3.0 + 4.5 * fract(d * 17.0), r = length(f), there = step(0.80, d) * (1.0 - puddle) * smoothstep(20.0, 40.0, shore), cap = smoothstep(R, R - 1.2, r) * there, breath = 0.55 + 0.45 * sin(uTime * 0.7 + d * 50.0);
    c += vec3(0.060, 0.100, 0.022) * exp(-r / 9.0) * there * breath; c = mix(c, mix(vec3(0.200, 0.255, 0.105), vec3(0.440, 0.560, 0.190), (1.0 - r / R) * (0.4 + 0.6 * breath)), cap); slope = mix(slope, f / R * 0.7, cap);
    // The shore of a pool: dead and pale, with light from the pool on it.
    c = mix(c, vec3(0.128, 0.120, 0.066) * (0.7 + 0.6 * fine.a), smoothstep(26.0, 6.0, shore) * 0.75); c += vec3(0.100, 0.165, 0.020) * exp(-max(shore, 0.0) / 14.0) + vec3(0.075, 0.120, 0.015) * min(flare, 1.0);
    vec4 lake = sludge(world, shore); float kerb = smoothstep(-22.0, 0.0, outside); c *= 1.0 - 0.18 * kerb; slope += edgeward() * kerb * 0.4;
    return Surface(mix(c, lake.rgb, in_pool), slope * (1.0 - in_pool), mix(gloss, 0.8, in_pool), in_pool * lake.a);
}
#else

Surface top() { // stone under moss, a hollow with a little toxic water
    float small = min(room.x, room.y), r = length(onTop / vec2(1.0 + 0.35 * step(room.y, room.x), 1.0 + 0.35 * step(room.x, room.y))) + (clouds(p / 17.0 + seed) - 0.5) * 13.0, moss = clouds(p / 32.0 + seed * 2.0); vec2 stone = plates(p / 41.0 + seed);
    vec3 c = mix(vec3(0.130, 0.128, 0.092), vec3(0.265, 0.258, 0.190), stone.y * 0.5 + value(p / 6.0) * 0.5) * (1.0 - 0.5 * smoothstep(0.07, 0.02, stone.x)); float green = smoothstep(0.40, 0.56, moss); vec2 n = (dice2(vec2(stone.y * 91.0, 3.0)) - 0.5) * 0.5 + away * rim * 0.6;
    c = mix(c, mix(vec3(0.105, 0.150, 0.038), vec3(0.285, 0.380, 0.095), clouds(p / 7.0)), green * 0.9); n = mix(n, bumpy(p / 7.0) * 1.3 + away * rim * 0.4, green);
    float R = small * 0.44, in_ = smoothstep(R, R - 1.6, r), swirl = clouds(onTop / 19.0 + vec2(uTime * 0.12, seed)); c *= 1.0 - 0.55 * smoothstep(R + 9.0, R, r) * (1.0 - in_); vec3 brew = mix(vec3(0.100, 0.170, 0.022), vec3(0.320, 0.480, 0.075), smoothstep(0.3, 0.7, swirl)); c = mix(c, brew, in_); n *= 1.0 - in_;
    return Surface(c, n, mix(0.15, 0.85, in_), in_ * 0.16 * smoothstep(0.45, 0.7, swirl));
}

Surface wall() { // moss hangs down, and slime runs
    vec2 brick = vec2(side / 34.0 + seed + 0.5 * floor(h * 2.4), h * 2.4), f = abs(fract(brick) - 0.5); float own = dice(floor(brick) + seed), gap_ = max(smoothstep(0.44, 0.49, f.x), smoothstep(0.40, 0.48, f.y));
    vec3 c = mix(vec3(0.058, 0.060, 0.038), vec3(0.205, 0.200, 0.142), h * 0.7 + own * 0.25) * (1.0 - 0.5 * gap_); float hang = value(vec2(side / 9.0 + seed, 1.0)) * 0.65 + 0.12, moss = smoothstep(1.0 - hang, 1.06 - hang, h);
    c = mix(c, mix(vec3(0.070, 0.105, 0.028), vec3(0.235, 0.320, 0.082), h), moss); float k = side / 15.0 + seed, d = dice(vec2(floor(k), 4.0)), t = fract(uTime * (0.10 + 0.12 * d) + d * 7.0), run = smoothstep(0.17, 0.10, abs(fract(k) - 0.5)) * step(0.66, d), drop = run * smoothstep(1.0 - t - 0.06, 1.0 - t, h); // slime
    c = mix(c, mix(vec3(0.180, 0.310, 0.030), vec3(0.480, 0.740, 0.110), smoothstep(0.15, 0.0, abs(h - 1.0 + t))), drop * smoothstep(1.0, 0.8, t));
    return Surface(c, away * 0.7 + abs(away.yx) * (own - 0.5) * 0.5, mix(0.2, 0.8, drop), drop * 0.10);
}
#endif
