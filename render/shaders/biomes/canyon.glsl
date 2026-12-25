// The Canyon: ledges of clay, worn by the wind, and an old mine railway. The
// edge falls down in coloured layers to a river. Blocks are sandstone, held by
// timber.
vec3 layer(float n) { // colour of a layer of rock, by its number
    float d = dice(vec2(floor(n), 5.0)), e = dice(vec2(floor(n), 9.0));
    return mix(mix(vec3(0.285, 0.172, 0.110), vec3(0.410, 0.270, 0.160), d), vec3(0.490, 0.385, 0.265), e * e * 0.7);
}
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 60.0, 0.0, 1.0), wavy = noise(vec2(along() / 300.0, 0.13)), wall = 1.0 - smoothstep(0.86, 0.96, t + (wavy - 0.5) * 0.35);
    float n = t * 7.0 + wavy * 2.4 + noise(vec2(along() / 70.0, 0.4)) * 0.5, step_ = fract(n);
    vec3 rock = layer(n + 20.0) * mix(1.0, 0.36, t) * (0.72 + 0.4 * smoothstep(0.0, 0.25, step_)) * (0.8 + 0.4 * fine.a);
    // Far below: more ledges in the haze, and the river.
    vec2 deep = below(0.45), far = below(0.62);
    float high = noise(deep / 900.0) * 0.7 + noise(deep / 330.0) * 0.3;
    vec3 floor_ = layer(high * 15.0 + 40.0) * (0.34 + 0.16 * smoothstep(0.0, 0.2, fract(high * 15.0)));
    float river = smoothstep(0.055, 0.035, abs(noise(far / 1500.0 + 0.2) - 0.49 + 0.02 * noise(far / 300.0)));
    floor_ = mix(floor_, vec3(0.060, 0.220, 0.230) + vec3(0.10, 0.16, 0.14) * smoothstep(0.62, 0.8, noise(vec2(far.x / 90.0 + uTime * 0.05, far.y / 200.0))), river);
    floor_ = mix(floor_, vec3(0.330, 0.215, 0.130), 0.22);                       // haze
    return Surface(mix(floor_, rock, wall), wall * (edgeward() * (0.75 - 0.9 * smoothstep(0.8, 1.0, step_)) + (rough.rg - 0.5) * 0.7), 0.05 + 0.7 * river * (1.0 - wall), 0.0);
}

Surface ground() {
    vec4 wide = texture(uNoise, world / 1500.0 + 0.17), some = texture(uNoise, world / 470.0);
    float high = wide.a * 0.70 + some.a * 0.30 + (rough.a - 0.5) * 0.05, n = high * 17.0, step_ = fract(n);
    vec2 downhill = normalize((wide.rg - 0.5) * 0.7 + (some.rg - 0.5) + 1e-4);
    vec3 clay = mix(vec3(0.228, 0.152, 0.100), vec3(0.376, 0.264, 0.170), rough.a * 0.45 + some.a * 0.55 - 0.02);
    clay = mix(clay, layer(n) * 0.86, 0.42);
    float ledge = smoothstep(0.86, 0.97, step_) * smoothstep(0.35, 0.55, noise(world / 380.0 + 0.6));         // some layers end in a small step
    clay *= 1.0 - 0.46 * ledge; clay += vec3(0.050, 0.036, 0.020) * smoothstep(0.80, 0.86, step_) * (1.0 - ledge);
    vec2 slope = (rough.rg - 0.5) * 0.45 + (fine.rg - 0.5) * 0.40 + downhill * ledge * 0.55;
    // Dried mud where water stood once.
    float dry = smoothstep(0.62, 0.74, m.a), crack = smoothstep(0.20, 0.06, m.g) * dry;
    clay = mix(clay, vec3(0.400, 0.285, 0.180) * (0.8 + 0.35 * rough.a), dry * 0.45); clay *= 1.0 - 0.55 * crack;
    slope -= crackRise(1.5) * smoothstep(0.5, 0.0, m.g) * dry * 1.6;
    // The railway: two rails on sleepers, half buried.
    const float LINE = 1240.0;
    float row = floor(world.y / LINE), bend = 80.0 * sin(world.x / 610.0 + row * 2.0) + 22.0 * sin(world.x / 230.0), y = world.y - (row + 0.44) * LINE - bend;
    if (abs(y) < 44.0) {
        float buried = smoothstep(0.42, 0.60, noise(world / 260.0 + 0.8)), sleeper = fract(world.x / 31.0), which = dice(vec2(floor(world.x / 31.0), row));
        float wood = smoothstep(0.24, 0.28, sleeper) * smoothstep(0.72, 0.68, sleeper) * smoothstep(34.0, 32.0, abs(y) + which * 5.0) * step(0.12, which) * (1.0 - buried);
        clay = mix(clay, vec3(0.185, 0.120, 0.072) * (0.65 + 0.7 * noise(vec2(world.x / 40.0, world.y / 330.0))), wood * 0.9);
        slope = mix(slope, vec2((smoothstep(0.62, 0.72, sleeper) - smoothstep(0.34, 0.24, sleeper)) * 0.7, 0.0), wood * 0.8);
        float rail = abs(abs(y) - 21.0), iron = smoothstep(3.4, 2.6, rail) * (1.0 - 0.75 * buried);
        clay *= 1.0 - 0.35 * smoothstep(8.0, 3.0, rail) * (1.0 - buried);
        clay = mix(clay, vec3(0.260, 0.190, 0.150) + vec3(0.18, 0.17, 0.16) * smoothstep(1.4, 0.5, rail), iron);
    }
    float kerb = smoothstep(-15.0, 0.0, outside);
    clay = mix(clay, clay * 1.22, kerb); slope += edgeward() * kerb * 0.45;
    clay += vec3(0.16, 0.09, 0.03) * min(flare, 1.0) * (0.3 + 0.7 * smoothstep(0.35, 0.05, m.g));
    return Surface(clay, slope, 0.06, 0.0);
}
#else

vec3 timber(float across, float along_, float which) { return mix(vec3(0.150, 0.092, 0.052), vec3(0.315, 0.205, 0.118), 0.35 * value(vec2(across / 2.2, along_ / 60.0 + which)) + 0.65 * value(vec2(across / 5.0, along_ / 26.0 + which * 3.0))); }

Surface top() { // worn into rings, with beams along two sides
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y);
    float high = clouds(p / 90.0 + seed) * 0.75 + 0.55 * smoothstep(0.0, small, inwards), n = high * 8.0, step_ = fract(n);
    vec3 c = layer(n + floor(seed)) * (1.10 + 0.22 * high) * (0.85 + 0.30 * value(p / 7.0)); c *= 1.0 - 0.38 * smoothstep(0.86, 0.97, step_);
    vec2 out_ = normalize(onTop / (room + 1.0) + 1e-3), slope = out_ * smoothstep(0.80, 0.95, step_) * 0.55 + (vec2(clouds(p / 21.0), clouds(p.yx / 21.0 + 7.0)) - 0.5) * 0.7 + away * rim * 0.5;
    c = mix(c, vec3(0.560, 0.415, 0.270), rim * 0.55);
    if (small > 30.0) { // beams, one across
        vec2 q = room.x > room.y ? onTop.yx : onTop, r = room.x > room.y ? room.yx : room;
        float side_ = r.x - 9.0 - abs(q.x), beam = smoothstep(7.5, 6.6, abs(side_)), cross_ = smoothstep(7.5, 6.6, abs(q.y - r.y * 0.28 * sin(seed)));
        vec3 wood = timber(side_ + 20.0, q.y, sign(q.x)); vec2 n2 = vec2(-sign(q.x) * side_ / 7.0, 0.0);
        if (cross_ > beam) { float u = q.y - r.y * 0.28 * sin(seed); wood = timber(u + 40.0, q.x, 7.0); n2 = vec2(0.0, u / 7.0); }
        float on = max(beam, cross_), dark = max(smoothstep(12.0, 7.0, abs(side_)), smoothstep(12.0, 7.0, abs(q.y - r.y * 0.28 * sin(seed))));
        c *= 1.0 - 0.45 * dark; c = mix(c, wood, on); slope = mix(slope, (room.x > room.y ? n2.yx : n2) * 0.7, on);
        float peg = smoothstep(3.0, 2.2, length(vec2(side_, abs(abs(q.y - r.y * 0.28 * sin(seed))))));
        c = mix(c, vec3(0.34, 0.30, 0.27), peg);
    }
    return Surface(c, slope, 0.08, 0.0);
}

Surface wall() { // the same layers, cut through
    float n = h * 4.5 + clouds(vec2(side / 60.0, seed)) * 1.6, step_ = fract(n);
    vec3 c = layer(n + floor(seed)) * (0.42 + 0.42 * h) * (0.75 + 0.35 * smoothstep(0.0, 0.3, step_)) * (0.8 + 0.4 * value(vec2(side / 5.0, h * 6.0)));
    float post = abs(fract(side / 74.0 + 0.5) - 0.5) * 74.0, beam = smoothstep(6.0, 5.2, post);
    c *= 1.0 - 0.4 * smoothstep(10.0, 5.0, post); c = mix(c, timber(post, h * 30.0, floor(side / 74.0)) * (0.55 + 0.5 * h), beam);
    c = mix(c, vec3(0.500, 0.365, 0.235), smoothstep(0.88, 1.0, h) * 0.55 * (1.0 - beam));
    return Surface(c, away * (0.8 - 0.5 * smoothstep(0.8, 1.0, step_)), 0.06, 0.0);
}
#endif
