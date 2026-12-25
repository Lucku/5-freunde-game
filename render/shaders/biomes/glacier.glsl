// The Tundra: packed snow on old ice. Where the wind has swept it one looks into
// the depth. Aurora moves over it; below the edge the dark sea with its floes.
const vec3 SNOW_SHADE = vec3(0.180, 0.270, 0.385), SNOW = vec3(0.325, 0.425, 0.530);
#ifndef BLOCK

/** A hair-thin line where noise crosses its middle. */
float hair(vec2 q, float wide) { return smoothstep(wide, 0.0, abs(noise(q) - 0.5)); }

vec3 aurora() {
    float bend = noise(world / 1900.0 + uTime * vec2(0.004, 0.002)), x = dot(world, vec2(0.0009, 0.0004)) + bend * 1.6 - uTime * 0.020;
    float band = pow(0.5 + 0.5 * sin(x * 6.283), 5.0), rays = 0.6 + 0.8 * noise(vec2(x * 3.0, 0.4) + world / 5000.0);
    return mix(vec3(0.05, 0.62, 0.36), vec3(0.34, 0.22, 0.80), 0.5 + 0.5 * sin(x * 3.1 + 1.0)) * band * rays;
}

Surface beyond(float down) {
    float t = clamp(down / 40.0, 0.0, 1.0);
    float pillar = noise(vec2(along() / 160.0, 0.37)) + 0.5 * noise(vec2(along() / 37.0, 0.71));
    float wall = 1.0 - smoothstep(0.60, 0.98, t + (pillar - 0.75) * 0.6);
    vec2 sea = below(0.45) * 0.9 + uTime * vec2(2.0, 1.2);
    float swell = noise(sea / 260.0 + uTime * 0.01), field = noise(sea / 420.0 + 0.3), piece = noise(sea.yx / 95.0);
    float floe = smoothstep(0.50, 0.53, field * 0.6 + piece * 0.42);
    vec3 deep = mix(vec3(0.018, 0.055, 0.095), vec3(0.035, 0.115, 0.170), swell);
    deep = mix(deep, mix(vec3(0.20, 0.30, 0.40), vec3(0.32, 0.43, 0.53), piece), floe) + aurora() * 0.06;
    vec3 ice = mix(vec3(0.42, 0.62, 0.76), vec3(0.06, 0.20, 0.32), t) * (0.45 + 0.75 * pillar);
    return Surface(mix(deep, ice, wall), mix((texture(uNoise, sea / 190.0).rg - 0.5) * 0.4 * (1.0 - floe), edgeward() * 0.6 + (texture(uNoise, vec2(along() / 90.0, 0.2)).rg - 0.5) * 1.1, wall), mix(0.7, 0.6, wall), 0.0);
}

Surface ground() {
    // How much snow lies here: wide drifts, thin at the cracks.
    float wide = noise(world / 940.0 + 0.17), snow = smoothstep(0.40, 0.56, wide * 0.72 + rough.a * 0.22 + fine.a * 0.08 + smoothstep(-60.0, 0.0, outside) * 0.25);
    // Wind has combed it: ripples across one direction.
    vec2 wind = vec2(0.92, 0.39), side_ = vec2(-wind.y, wind.x);
    vec4 comb = texture(uNoise, vec2(dot(world, wind) / 420.0, dot(world, side_) / 105.0));
    vec3 white = mix(SNOW_SHADE, SNOW, clamp(0.10 + 0.75 * comb.a + 0.30 * (fine.a - 0.5), 0.0, 1.0));

    // The ice below: a crack on the surface, more of them farther down.
    vec2 deep = below(0.10), deeper = below(0.22);
    vec4 md = texture(uPlates, (deep - uMap.xy) * uMap.z);
    vec3 ice = mix(vec3(0.060, 0.175, 0.275), vec3(0.170, 0.365, 0.490), m.b * 0.25 + 0.75 * noise(deeper / 520.0));
    ice += vec3(0.10, 0.17, 0.20) * exp(-md.r * 30.0 / 7.0) * 0.55 + vec3(0.05, 0.09, 0.11) * hair(deeper / 330.0, 0.05);
    float crack = smoothstep(1.9, 0.5, gap), fan = exp(-gap / 11.0) * step(0.45, m.b);
    ice = mix(ice, vec3(0.50, 0.68, 0.80), crack * 0.70 + fan * 0.16);
    ice += vec3(0.05, 0.08, 0.09) * smoothstep(0.50, 0.70, fine.a * 0.35 + 0.65 * texture(uNoise, mat2(0.8, 0.6, -0.6, 0.8) * world / 143.0).a); // frost in patches
    vec3 c = mix(ice, white, snow);
    float shore = snow * (1.0 - snow) * 4.0;
    c = mix(c, vec3(0.36, 0.49, 0.61), shore * 0.35);                     // thin snow at its rim
    float glint = step(0.9965, dice(floor(world / 2.4))) * snow;
    c += vec3(0.30) * glint * (0.5 + 0.5 * sin(uTime * 2.0 + dot(world, vec2(0.7, 0.3))));
    c += aurora() * mix(0.12, 0.17, snow);
    c = mix(c, vec3(0.72, 0.90, 1.0), min(flare, 1.0) * (crack * (1.0 - snow) * 0.55 + 0.12));

    vec2 n = (comb.rg - 0.5) * vec2(0.55, 0.95) + (fine.rg - 0.5) * 0.28 + (rough.rg - 0.5) * 0.55;
    n = n * snow + (1.0 - snow) * (-plateRise(2.0) * smoothstep(6.0, 1.0, gap) * 0.45 + (rough.rg - 0.5) * 0.16);
    float kerb = smoothstep(-20.0, -4.0, outside);
    n += edgeward() * kerb * 0.35;
    return Surface(c, n, mix(0.92, 0.12, snow), 0.0);
}
#else

Surface top() { // clear ice with a cap of snow
    vec2 q = onTop / 58.0 + seed;
    vec2 facet = plates(q + (value(q * 1.7) - 0.5) * 0.3), inner = plates(q * 0.55 + (p + vBox.xy - uMiddle) * 0.0006 + 9.0);
    vec2 tilt = dice2(vec2(facet.y * 91.0, 3.0)) - 0.5;
    float line = smoothstep(0.030, 0.006, facet.x), veil = smoothstep(0.22, 0.0, facet.x) * step(0.5, facet.y);
    vec3 c = mix(vec3(0.17, 0.40, 0.56), vec3(0.42, 0.68, 0.82), facet.y * 0.55 + inner.y * 0.45);
    c += vec3(0.10, 0.14, 0.15) * veil;
    c = mix(c, vec3(0.80, 0.92, 0.98), line * 0.55 + rim * 0.45);
    float cap = smoothstep(0.50, 0.60, value(onTop / 46.0 + seed * 3.0) * 0.65 + clouds(onTop / 23.0 + seed) * 0.35 + rim * 0.06);
    c = mix(c, mix(SNOW_SHADE, SNOW, 0.35 + 0.65 * clouds(mat2(0.6, 0.8, -0.8, 0.6) * p / 34.0)) * 1.04, cap);
    return Surface(c, mix(tilt * 0.45 + away * rim * 0.5, bumpy(p / 27.0) * 0.8 + away * rim * 0.4, cap), mix(0.95, 0.15, cap), 0.0);
}

Surface wall() { // light goes through it, most of it near the top
    float column = (side + seed * 9.0) / 13.0 + value(vec2(side / 31.0, seed)) * 0.8;
    float own = dice(vec2(floor(column), seed)), bend = fract(column) - 0.5;
    vec3 c = mix(vec3(0.035, 0.150, 0.260), vec3(0.34, 0.62, 0.78), h * h * 0.8 + own * 0.22) * (0.72 + 0.28 * smoothstep(0.5, 0.30, abs(bend)));
    c = mix(c, vec3(0.82, 0.94, 1.0), smoothstep(0.84, 1.0, h) * 0.6);
    return Surface(c, away * 0.75 + abs(away.yx) * bend * 0.85, 0.8, 0.0);
}
#endif
