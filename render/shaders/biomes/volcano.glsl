// The Volcano: plates of cooled basalt over moving magma, pools of lava, and a
// cliff with the sea of magma far below. Blocks of obsidian.
#ifndef BLOCK
//#include lava

float pools(vec2 w) { // distance to the nearest pool, negative inside
    float d = 1e3;
    for (int i = 0; i < 16; i++) {
        if (float(i) >= uPoolCount) break;
        vec2 q = abs(w - uPools[i].xy) - uPools[i].zw + 30.0;
        d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 30.0);
    }
    return d;
}

Surface beyond(float down) {
    float t = clamp(down / 44.0, 0.0, 1.0);
    float pillar = noise(vec2(along() / 210.0, 0.37)) + 0.5 * noise(vec2(along() / 60.0, 0.71));
    float wall = 1.0 - smoothstep(0.62, 0.95, t + (pillar - 0.75) * 0.55);
    float h = lava(below(0.48) * 0.8) * 0.75;
    vec3 rock = mix(vec3(0.13, 0.10, 0.11), vec3(0.30, 0.10, 0.05), t * t) * (0.55 + 0.75 * pillar) * (1.0 - 0.45 * t);
    return Surface(mix(hot(h) * 0.40, rock, wall), // far below: darker than any lava up here
        (edgeward() * 0.7 + (rough.rg - 0.5) * 0.8) * wall, 0.1, 0.22 * h * (1.0 - wall));
}

Surface ground() {
    float shore = pools(world) + (rough.a - 0.35) * 9.0;           // never larger than what burns
    float heat = smoothstep(0.42, 0.95, m.a) * 0.9;
    heat = max(heat, smoothstep(170.0, 0.0, shore) * 0.75);
    heat = min(heat * (0.88 + 0.12 * sin(uTime * 1.3 + m.a * 17.0)) + flare, 1.4);
    float wide = mix(-1.2, 3.8, min(heat, 1.0)) + flare * 3.0 + (fine.a - 0.5) * 2.4;
    float open = smoothstep(wide + 1.3, wide - 0.9, gap), joint = smoothstep(2.6, 0.7, gap);
    float in_pool = smoothstep(1.2, -1.2, shore);
    float crack = smoothstep(1.3, 0.25, m.g * 12.0) * smoothstep(0.45, 0.65, rough.a);
    float kerb = smoothstep(-13.0, -11.0, outside);

    vec3 rock = mix(vec3(0.150, 0.128, 0.142), vec3(0.268, 0.222, 0.220), m.b * 0.55 + rough.a * 0.60 - 0.10);
    rock *= 0.80 + 0.42 * fine.a;
    rock = mix(rock, rock * vec3(1.30, 0.80, 0.66), smoothstep(0.35, 1.0, m.a) * 0.55); // scorched where it is hot
    rock += smoothstep(1.5, 4.0, gap - max(wide, 0.0)) * smoothstep(9.0, 4.0, gap - max(wide, 0.0)) * vec3(0.05, 0.043, 0.043); // worn rims
    rock *= 1.0 - 0.62 * joint * (1.0 - open);
    rock *= 1.0 - 0.45 * crack;
    float row = along() / 46.0 + 0.7 * noise(vec2(floor(along() / 46.0) * 0.137, 0.21)), stone = noise(vec2(floor(row) * 0.171, 0.63)); // stones of different length
    rock = mix(rock, vec3(0.27, 0.225, 0.22) * (0.55 + 0.45 * fine.a + 0.5 * stone) * (1.0 - 0.7 * smoothstep(2.2, 0.6, (0.5 - abs(fract(row) - 0.5)) * 46.0)), kerb * 0.9);
    rock = mix(rock, vec3(0.085, 0.06, 0.065), smoothstep(13.0, 0.0, shore) * 0.8);                 // the crust of a pool
    float spill = exp(-max(gap - wide, 0.0) / 6.0) * heat * (1.0 - kerb) + exp(-max(shore, 0.0) / 13.0);
    rock += vec3(0.30, 0.075, 0.015) * min(spill, 1.2);
    float h = lava(world);
    vec3 c = mix(rock, hot(0.25 + 0.5 * h * min(heat, 1.0) + 0.5 * flare), open * (1.0 - kerb));
    vec4 lake = pool(world, smoothstep(-20.0, -3.0, shore) * smoothstep(0.5, -3.0, shore));

    vec2 n = -plateRise(2.5) * smoothstep(9.0, 2.0, gap - max(wide, 0.0)) * 0.75 - crackRise(1.5) * crack * 0.9;
    n += (rough.rg - 0.5) * 0.65 + (fine.rg - 0.5) * 0.55 + (vec2(m.b, fract(m.b * 7.7)) - 0.5) * 0.16; // no plate lies level
    n = mix(n, (rough.rg - 0.5) * 0.3 + edgeward() * smoothstep(-5.0, 0.0, outside) * 0.8, kerb);
    float shines = open * (1.0 - kerb) * min(heat, 1.3) * 0.42;
    n *= 1.0 - max(in_pool, shines);
    return Surface(mix(c, lake.rgb, in_pool), n, mix(0.16 + 0.30 * m.b * rough.a, 0.0, in_pool), max(shines, in_pool * lake.a));
}
#else

Surface top() { // broken glass
    vec2 q = onTop / 52.0 + seed;
    vec2 facet = plates(q + (value(q * 2.1) - 0.5) * 0.35), chip = plates(q * 2.9 + 7.0);
    vec2 tilt = dice2(vec2(facet.y * 91.0, 3.0)) - 0.5;
    float line = smoothstep(0.045, 0.012, facet.x);
    vec3 c = mix(vec3(0.085, 0.066, 0.108), vec3(0.205, 0.160, 0.235), facet.y * 0.7 + chip.y * 0.3);
    c = mix(c, vec3(0.36, 0.30, 0.40), max(line * 0.45, rim * 0.55 * (0.5 + 0.5 * value(p * 0.12 + seed))));
    // Some of the seams still glow.
    float alive = smoothstep(0.52, 0.72, value(q * 0.9 + 21.0)), beat = 0.72 + 0.28 * sin(uTime * 1.6 + seed);
    float seam = smoothstep(0.055, 0.010, facet.x) * alive * (1.0 - rim);
    c = mix(c, mix(vec3(0.85, 0.22, 0.05), vec3(1.0, 0.66, 0.24), smoothstep(0.03, 0.0, facet.x)), seam);
    c += vec3(0.26, 0.055, 0.02) * smoothstep(0.26, 0.0, facet.x) * alive * beat;
    return Surface(c, tilt * 0.85 + (dice2(vec2(chip.y * 57.0, 5.0)) - 0.5) * 0.28 + away * rim * 0.55, 0.95, seam * 0.75 * beat);
}

Surface wall() { // columns, lit from below
    float column = (side + seed * 9.0) / 17.0;
    column += (value(vec2(floor(column), seed)) - 0.5) * 0.4;
    float own = dice(vec2(floor(column), seed)), bend = fract(column) - 0.5;
    vec3 c = mix(vec3(0.060, 0.046, 0.066), vec3(0.150, 0.115, 0.145), own * 0.6 + h * 0.5) * (0.55 + 0.45 * smoothstep(0.5, 0.36, abs(bend)));
    c += vec3(0.34, 0.085, 0.02) * exp(-h * 4.2) * (0.5 + 0.5 * own);
    c = mix(c, vec3(0.34, 0.28, 0.36), smoothstep(0.86, 1.0, h) * 0.6);
    return Surface(c, away * 0.80 + abs(away.yx) * bend * 0.75, 0.45, 0.0);
}
#endif
