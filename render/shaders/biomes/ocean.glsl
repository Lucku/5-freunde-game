// The Ocean: a sandbank under shallow water, light plays over it, a drowned
// pavement shows here and there. Something large swims below. Blocks of reef.
#ifndef BLOCK

/** The net of light that waves throw on the ground. */
float caustics(vec2 q) {
    q = (q + (texture(uNoise, q / 1100.0).rg - 0.5) * 300.0) / 58.0;
    vec2 i = q; float sum = 1.0;
    for (int n = 1; n <= 4; n++) {
        float t = (uTime * 0.5 + 23.0) * (1.0 - 3.5 / float(n));
        i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
        float a = sin(i.x + t), b = cos(i.y + t);
        sum += 0.8 * abs(a * b) / sqrt(a * a + b * b + 1e-4);
    }
    return min(pow(abs(1.17 - pow(sum / 4.0, 1.4)), 8.0), 1.0);
}

/** A ray, seen from above. 1 = under it. */
float ray() {
    if (uGuest.w <= 0.0) return 0.0;
    vec2 q = world - uGuest.xy;
    q = vec2(dot(q, vec2(cos(uGuest.z), sin(uGuest.z))), dot(q, vec2(-sin(uGuest.z), cos(uGuest.z)))) / 185.0;
    if (max(abs(q.x), abs(q.y)) > 1.6) return 0.0;
    float beat = 0.16 * sin(uTime * 1.7), y = abs(q.y) * (1.0 + beat * abs(q.y));
    float wing = (1.0 - y) * 0.52 - abs(q.x + 0.42 * y * y + 0.04 - 0.10 * (1.0 - y)), body = 0.17 - length(vec2(q.x * 0.36, q.y));
    float tail = 0.035 * smoothstep(-1.45, -0.4, q.x) - abs(q.y + 0.06 * sin(q.x * 5.0 + uTime * 2.0)) - max(q.x, 0.0) - max(-1.45 - q.x, 0.0);
    return smoothstep(-0.07, 0.07, max(max(wing, body), tail)) * uGuest.w;
}

Surface beyond(float down) {
    float t = clamp(down / 40.0, 0.0, 1.0), pillar = noise(vec2(along() / 190.0, 0.37)) + 0.5 * noise(vec2(along() / 55.0, 0.71));
    float wall = 1.0 - smoothstep(0.50, 1.0, t + (pillar - 0.75) * 0.5);
    vec2 deep = below(0.5) * 0.9;
    float glow = noise(deep / 900.0 + uTime * 0.004), shaft = noise(vec2(dot(deep, vec2(0.0011, -0.0016)), 0.3 + uTime * 0.006));
    vec3 sea = mix(vec3(0.004, 0.030, 0.070), vec3(0.012, 0.100, 0.165), glow) + vec3(0.02, 0.09, 0.11) * smoothstep(0.52, 0.8, shaft);
    vec3 rock = mix(vec3(0.21, 0.32, 0.33), vec3(0.025, 0.085, 0.13), t) * (0.5 + 0.7 * pillar);
    return Surface(mix(sea, rock, wall), (edgeward() * 0.7 + (rough.rg - 0.5) * 0.8) * wall, 0.3, 0.0);
}

Surface ground() {
    // Sand in ripples that bend around whatever lies there.
    float bend = noise(world / 620.0) * 5.2 + rough.a * 1.6;
    float phase = dot(world, vec2(0.115, 0.215)) * 0.78 + bend * 6.0, r = sin(phase), crest = smoothstep(0.15, 0.95, r);
    vec2 across = normalize(vec2(0.115, 0.215) + (texture(uNoise, world / 620.0).rg - 0.5) * 0.25);
    float faint = 0.35 + 0.65 * smoothstep(0.36, 0.62, noise(world.yx / 760.0));
    vec3 sand = mix(vec3(0.150, 0.268, 0.300), vec3(0.285, 0.425, 0.430), 0.18 + 0.36 * rough.a + 0.24 * fine.a + 0.16 * crest * faint);

    // Drowned pavement where the sand is thin.
    float bare = smoothstep(0.60, 0.74, m.a + (rough.a - 0.5) * 0.5), seam = smoothstep(3.6, 1.2, gap);
    vec3 stone = mix(vec3(0.085, 0.185, 0.225), vec3(0.165, 0.300, 0.325), m.b * 0.6 + fine.a * 0.5 - 0.05);
    stone = mix(stone, vec3(0.10, 0.27, 0.22), smoothstep(0.5, 0.75, rough.a) * 0.5);                                  // weed on it
    stone = mix(stone, sand * 0.72, seam * 0.8);
    vec3 c = mix(sand, stone, bare);
    c *= mix(vec3(0.74, 0.88, 1.0), vec3(1.0), smoothstep(0.30, 0.62, noise(world / 1350.0 + 0.4)));                    // deeper here, shallower there
    float net = caustics(world);
    c += vec3(0.075, 0.150, 0.145) * net;
    c = mix(c, c * vec3(0.30, 0.42, 0.55), ray() * 0.85);
    c = mix(c, vec3(0.55, 0.85, 0.90), min(flare, 1.0) * 0.30);
    float kerb = smoothstep(-26.0, 0.0, outside);
    c *= 1.0 - 0.25 * kerb;

    vec2 n = across * cos(phase) * 0.34 * faint * (1.0 - bare) + (fine.rg - 0.5) * 0.30 + (rough.rg - 0.5) * 0.45;
    n += bare * (-plateRise(2.5) * smoothstep(8.0, 2.0, gap) * 0.6 + (vec2(m.b, fract(m.b * 7.7)) - 0.5) * 0.12) + edgeward() * kerb * 0.4;
    n += (texture(uNoise, world / 300.0 + uTime * vec2(0.02, 0.015)).rg - 0.5) * 0.30;                                 // the water above it
    return Surface(c, n, 0.35 + 0.35 * bare, 0.0);
}
#else

/** Brain coral: a maze of ridges. */
float maze(vec2 q) { return 0.5 + 0.5 * sin(12.0 * (value(q) + 0.5 * value(q * 2.1 + 3.0))); }

Surface top() {
    vec2 q = onTop / 60.0 + seed;
    vec2 slab = plates(q);
    vec3 c = mix(vec3(0.095, 0.195, 0.240), vec3(0.205, 0.330, 0.365), slab.y * 0.5 + clouds(p / 27.0 + seed) * 0.6 - 0.05);
    c *= 1.0 - 0.5 * smoothstep(0.05, 0.01, slab.x);
    vec2 n = (dice2(vec2(slab.y * 91.0, 3.0)) - 0.5) * 0.35 + (vec2(value(p / 9.0), value(p.yx / 9.0 + 7.0)) - 0.5) * 0.7 + away * rim * 0.5;
    // Coral grows on it, each colony in its own colour.
    vec2 cell = plates(onTop / 25.0 + (vec2(value(p / 15.0 + seed), value(p.yx / 15.0 + seed + 4.0)) - 0.5) * 0.5 + seed * 2.0 + 13.0);
    float grows = smoothstep(0.07, 0.13, cell.x) * step(0.40, cell.y * 0.6 + 0.6 * clouds(onTop / 60.0 + seed) - 0.12), kind = fract(cell.y * 13.7);
    vec3 tint = kind < 0.3 ? vec3(0.50, 0.25, 0.36) : kind < 0.55 ? vec3(0.50, 0.42, 0.28) : kind < 0.8 ? vec3(0.33, 0.28, 0.48) : vec3(0.22, 0.44, 0.39);
    float ridge = maze(p / 21.0 + cell.y * 40.0), dome = smoothstep(0.05, 0.36, cell.x);
    c = mix(c, tint * (0.42 + 0.62 * ridge) * (0.70 + 0.42 * dome), grows);
    n = mix(n, (vec2(maze((p + vec2(1.5, 0.0)) / 21.0 + cell.y * 40.0), maze((p + vec2(0.0, 1.5)) / 21.0 + cell.y * 40.0)) - ridge) * -1.6, grows * 0.8);
    c += vec3(0.10, 0.16, 0.16) * rim * 0.6;
    return Surface(c, n, 0.4, 0.0);
}

Surface wall() { // layers of stone, weed at the foot
    float layer = h * 3.2 + value(vec2(side / 23.0, seed)) * 1.1, own = dice(vec2(floor(layer), seed)), step_ = fract(layer);
    vec3 c = mix(vec3(0.050, 0.120, 0.165), vec3(0.150, 0.270, 0.310), h * 0.55 + own * 0.45) * (0.62 + 0.38 * smoothstep(0.0, 0.25, step_));
    c = mix(c, vec3(0.09, 0.27, 0.20), smoothstep(0.55, 0.0, h + value(vec2(side / 5.0, seed)) * 0.5 - 0.25) * 0.75);
    c = mix(c, vec3(0.34, 0.50, 0.52), smoothstep(0.86, 1.0, h) * 0.5);
    return Surface(c, away * 0.75 + abs(away.yx) * (value(vec2(side / 7.0, layer)) - 0.5) * 0.9, 0.35, 0.0);
}
#endif
