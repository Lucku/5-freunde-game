// The Forest: moss and fallen leaves over the roots of very old trees, and an
// edge from which one looks down on the crowns below. Blocks are giant stumps.
#ifndef BLOCK

/** Leaves, one per cell and layer: colour, and how much of it covers the ground. */
vec4 leaves(vec2 q, float size, float share) {
    vec2 cell = floor(q / size), f = q / size - cell;
    share *= 0.10 + 0.50 * smoothstep(0.44, 0.66, noise((cell + 0.5) * size / 430.0 + 0.2));
    vec2 d = dice2(cell + size);
    f -= 0.32 + 0.36 * d;
    float a = dice(cell + 41.0) * 6.283, own = dice(cell + 87.0);
    f = vec2(f.x * cos(a) + f.y * sin(a), f.y * cos(a) - f.x * sin(a));
    float half_ = 0.115 * (1.0 - 9.0 * f.x * f.x), on = smoothstep(0.02, -0.02, abs(f.y) - half_) * step(own, share);
    vec3 tint = own < share * 0.45 ? vec3(0.34, 0.20, 0.075) : own < share * 0.8 ? vec3(0.40, 0.30, 0.10) : vec3(0.24, 0.30, 0.09);
    return vec4(tint * (0.72 + 0.5 * step(0.0, f.y)) * (0.8 + 0.4 * d.x) * (1.0 - 0.4 * smoothstep(0.02, 0.0, abs(f.y))), on);
}

Surface beyond(float down) {
    float t = clamp(down / 46.0, 0.0, 1.0), strand = noise(vec2(along() / 120.0, 0.37)) + 0.5 * noise(vec2(along() / 26.0, 0.71 + t * 0.03));
    float wall = 1.0 - smoothstep(0.55, 1.0, t + (strand - 0.75) * 0.8);
    // Crowns far below, lit from one side, in the haze.
    vec2 deep = below(0.45) * 0.95 / 92.0, crown = plates(deep), leaf = texture(uNoise, deep * 0.9).rg - 0.5;
    float sway = noise(deep / 9.0 + uTime * 0.02);
    vec3 green = mix(vec3(0.012, 0.045, 0.030), vec3(0.060, 0.150, 0.070), smoothstep(0.02, 0.42, crown.x) * (0.45 + 0.55 * crown.y));
    green = mix(green, vec3(0.055, 0.115, 0.095), 0.30 + 0.35 * sway);
    vec3 soil = mix(vec3(0.17, 0.115, 0.065), vec3(0.030, 0.035, 0.022), t) * (0.45 + 0.8 * strand);
    return Surface(mix(green, soil, wall), mix(leaf * 0.9, edgeward() * 0.6 + (texture(uNoise, vec2(along() / 70.0, 0.2)).rg - 0.5) * 1.3, wall), 0.1, 0.0);
}

Surface ground() {
    // Roots: wide strands that dive into the ground and come up again.
    float thick = mix(-5.0, 9.0, smoothstep(0.42, 0.68, noise(world / 520.0 + 0.6))) + (fine.a - 0.5) * 3.0;
    float root = smoothstep(thick + 0.8, thick - 1.2, gap) * step(0.5, thick), beside = exp(-max(gap - thick, 0.0) / 6.0) * smoothstep(0.0, 3.0, thick);
    float moss = smoothstep(0.40, 0.58, m.a * 0.55 + rough.a * 0.38 + fine.a * 0.16);
    vec3 soil = mix(vec3(0.090, 0.075, 0.045), vec3(0.185, 0.145, 0.085), 0.55 * rough.a + 0.55 * fine.a - 0.10);
    vec3 green = mix(vec3(0.060, 0.145, 0.040), vec3(0.190, 0.330, 0.095), clamp(0.55 * fine.a + 0.70 * rough.a - 0.14, 0.0, 1.0));
    vec4 tuft = texture(uNoise, mat2(0.8, 0.6, -0.6, 0.8) * world / 47.0) * 0.5 + texture(uNoise, mat2(0.28, 0.96, -0.96, 0.28) * world / 33.0) * 0.5; float blade = tuft.a;
    green *= 0.74 + 0.52 * blade;
    vec3 c = mix(soil, green, moss);
    vec4 one = leaves(world, 21.0, 1.0), two = leaves(world + 57.0, 27.0, 0.8);
    c = mix(c, two.rgb * 0.75, two.a * 0.75); c = mix(c, one.rgb, one.a * 0.85);
    c *= 1.0 - 0.45 * beside * (1.0 - root);
    float bark = noise(vec2(gap / 30.0, dot(world, vec2(0.7, 0.7)) / 300.0)) + 0.35 * blade;
    vec3 wood = mix(vec3(0.115, 0.075, 0.042), vec3(0.300, 0.215, 0.125), clamp(1.0 - gap / max(thick, 1.0), 0.0, 1.0) * 0.6 + 0.5 * bark - 0.25);
    c = mix(c, mix(wood, green, smoothstep(0.52, 0.66, rough.a) * 0.75), root);
    float kerb = smoothstep(-24.0, 0.0, outside);
    c = mix(c, green * 0.9, kerb * 0.5);
    c = mix(c, vec3(0.62, 0.78, 0.30), min(flare, 1.0) * 0.22 * (0.4 + moss));

    vec2 off = plateRise(2.0); // away from the middle of the root
    vec2 n = (fine.rg - 0.5) * 0.9 + (rough.rg - 0.5) * 0.6 + (tuft.rg - 0.5) * 0.9 * moss;
    n = mix(n, off * clamp(gap / max(thick, 1.0), 0.0, 1.0) * 0.8 + (fine.rg - 0.5) * 0.8, root) + edgeward() * kerb * 0.3;
    n += (one.a + two.a * 0.6) * (vec2(dice(floor(world / 21.0)), dice(floor(world / 21.0) + 9.0)) - 0.5) * 0.5 * (1.0 - root);
    return Surface(c, n, 0.10 + 0.14 * (1.0 - moss), 0.0);
}
#else

Surface top() { // sawn long ago: rings, cracks, moss that comes back
    vec2 bend = (vec2(value(onTop / 34.0 + seed), value(onTop.yx / 34.0 + seed + 9.0)) - 0.5) * 11.0;
    vec2 q = abs(onTop + bend), from = room - q;              // the rings follow the shape of the stump
    float inwards = min(from.x, from.y), corner = length(max(vec2(30.0) - from, 0.0));
    inwards = min(inwards, 30.0 - corner);
    float ring = inwards / 6.2 + value(vec2(inwards / 9.0, seed)) * 1.5, year = fract(ring), own = dice(vec2(floor(ring), seed));
    vec3 c = mix(vec3(0.330, 0.215, 0.115), vec3(0.560, 0.405, 0.235), 0.25 + 0.40 * own + 0.35 * clouds(p / 41.0 + seed));
    c *= 1.0 - 0.34 * smoothstep(0.24, 0.0, year);
    float crack = smoothstep(0.030, 0.0, abs(value(vec2(atan(onTop.y, onTop.x) * 1.7 + seed, length(onTop) / 190.0)) - 0.5) - 0.004) * smoothstep(8.0, 40.0, inwards);
    c *= 1.0 - 0.55 * crack;
    float bark = smoothstep(9.0, 6.5, inwards + (value(p / 6.0) - 0.5) * 4.0);
    c = mix(c, vec3(0.165, 0.105, 0.058) * (0.6 + 0.8 * value(p / 5.0)), bark);
    float moss = smoothstep(0.52, 0.64, clouds(onTop / 47.0 + seed * 2.0) + rim * 0.10);
    c = mix(c, mix(vec3(0.075, 0.170, 0.045), vec3(0.225, 0.370, 0.110), value(p / 7.0) * 0.6 + 0.4 * value(p / 3.0)), moss);
    vec2 n = away * (rim * 0.5 + 0.18 * (year - 0.5) * (1.0 - bark)) + (vec2(value(p / 5.0), value(p.yx / 5.0 + 3.0)) - 0.5) * mix(0.35, 1.1, max(moss, bark));
    return Surface(c, n, 0.15, 0.0);
}

Surface wall() { // bark in deep furrows, moss from below
    float furrow = (side + seed * 9.0) / 9.5 + value(vec2(side / 17.0, h * 1.5 + seed)) * 1.1;
    float own = dice(vec2(floor(furrow), seed)), bend = fract(furrow) - 0.5;
    vec3 c = mix(vec3(0.070, 0.042, 0.024), vec3(0.235, 0.150, 0.082), own * 0.45 + h * 0.55) * (0.45 + 0.55 * smoothstep(0.5, 0.22, abs(bend)));
    c = mix(c, vec3(0.085, 0.200, 0.055), smoothstep(0.62, 0.15, h + (value(vec2(side / 11.0, seed + 3.0)) - 0.5) * 0.9) * 0.7);
    c = mix(c, vec3(0.42, 0.30, 0.18), smoothstep(0.88, 1.0, h) * 0.5);
    return Surface(c, away * 0.70 + abs(away.yx) * bend * 1.2, 0.12, 0.0);
}
#endif
