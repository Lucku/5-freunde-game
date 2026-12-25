// The Cloud Kingdom: plates of dark glass, six-sided, laid over a thunderstorm.
// Every now and then a bolt runs through their joints. Blocks are charged
// stones with a coil of copper. uMood.xy: how far the wind has carried things.

/** Six-sided cells. xy: which one, z: distance to its edge (0 … 0.5), w: angle. */
vec4 hexagons(vec2 q) {
    const vec2 S = vec2(1.0, 1.7320508);
    vec4 c = floor(vec4(q, q - vec2(0.5, 1.0)) / S.xyxy) + 0.5;
    vec4 d = vec4(q - c.xy * S, q - (c.zw + 0.5) * S);
    bool first = dot(d.xy, d.xy) < dot(d.zw, d.zw);
    vec2 r = first ? d.xy : d.zw, id = first ? c.xy : c.zw + 9.73, a = abs(r);
    return vec4(id, 0.5 - max(a.x, dot(a, S * 0.5)), atan(r.y, r.x));
}
#ifndef BLOCK

/** Clouds with lightning inside. */
vec4 storm(vec2 q) {
    vec2 wind = uMood.xy; float a = noise((q - wind * 1.2) / 900.0), b = noise((q.yx + a * 200.0 - wind.yx * 2.0) / 370.0), c = noise((q - wind * 3.0) / 150.0 + 0.3);
    float puff = a * 0.50 + b * 0.35 + c * 0.15;
    vec2 cell = floor(q / 640.0); float d = dice(cell), t = fract(uTime / (7.0 + 6.0 * d) + d * 7.0), flash = smoothstep(0.0, 0.006, t) * exp(-t * 34.0) * (0.6 + 0.4 * sin(t * 620.0));
    flash *= smoothstep(420.0, 60.0, length(q - (cell + 0.3 + 0.4 * dice2(cell + 3.0)) * 640.0));
    vec3 k = mix(vec3(0.022, 0.028, 0.060), vec3(0.170, 0.200, 0.320), smoothstep(0.36, 0.68, puff));
    return vec4(k + vec3(0.34, 0.42, 0.72) * flash * smoothstep(0.35, 0.65, puff), flash);
}

Surface beyond(float down) {
    float t = clamp(down / 24.0, 0.0, 1.0), wall = 1.0 - smoothstep(0.80, 1.0, t);
    vec4 sky = storm(below(0.45));
    float rib = abs(fract(along() / 46.0) - 0.5) * 2.0;
    vec3 edge = mix(vec3(0.150, 0.175, 0.250), vec3(0.045, 0.052, 0.090), t) * (0.75 + 0.4 * smoothstep(0.1, 0.2, rib));
    edge = mix(edge, vec3(0.500, 0.300, 0.150), smoothstep(0.16, 0.10, abs(t - 0.32)) * 0.75);                 // a rail of copper
    return Surface(mix(sky.rgb, edge, wall), edgeward() * wall * 0.8 + (rough.rg - 0.5) * 0.4 * (1.0 - wall), 0.6 * wall, 0.35 * sky.a * (1.0 - wall));
}

Surface ground() {
    const float SIZE = 132.0;
    vec4 cell = hexagons(world / SIZE); float edge = cell.z * SIZE, own = dice(cell.xy * 3.1 + 0.7), joint = smoothstep(3.0, 1.4, edge);
    float clear_ = step(0.72, own);                                                  // some plates let one see down
    vec3 glass = mix(vec3(0.072, 0.084, 0.142), vec3(0.128, 0.150, 0.228), fract(own * 7.7) * 0.6 + rough.a * 0.4);
    vec3 c = mix(glass + storm(below(0.30)).rgb * 0.20, storm(below(0.22)).rgb * 1.05 + 0.014, clear_ * 0.88);
    float in_ = smoothstep(2.4, 1.2, abs(edge - 13.0)) * step(own, 0.40);             // a second line inside some
    c += vec3(0.040, 0.050, 0.085) * in_;
    c += vec3(0.060, 0.074, 0.120) * smoothstep(3.0, 4.6, edge) * smoothstep(9.0, 5.0, edge);
    c *= 1.0 - 0.72 * joint;
    // The bolt: a wave that crosses the plates, along a ragged line.
    float turn = floor(uTime / 9.0), d = dice(vec2(turn, 2.0)) * 6.283; vec2 way = vec2(cos(d), sin(d)), q = world - uArena.zw;
    float run = fract(uTime / 9.0) * 9.0 * 760.0 - 1300.0, at_ = dot(q, way) - run, off = dot(q, way.yx * vec2(-1.0, 1.0)) + 260.0 * (noise(vec2(dot(q, way) / 900.0, d)) - 0.5) * 2.0;
    float bolt = exp(-max(at_, 0.0) / 26.0) * smoothstep(-620.0, 0.0, at_) * smoothstep(190.0, 40.0, abs(off + 120.0 * (dice(cell.xy) - 0.5)));
    float lit = max(bolt, min(flare, 1.0)), glow = joint * lit;
    c += vec3(0.62, 0.78, 1.25) * joint * lit * 0.95 + vec3(0.070, 0.100, 0.190) * exp(-edge / 9.0) * lit;
    float hum = smoothstep(0.60, 0.80, noise(world / 520.0 + uTime * 0.012));         // a faint charge always
    c += vec3(0.075, 0.100, 0.200) * joint * hum;
    // Wisps that the wind drives over the plates.
    float wisp = smoothstep(0.56, 0.80, noise((world - uMood.xy * 9.0) / 520.0) * 0.6 + noise((world.yx - uMood.yx * 12.0) / 210.0) * 0.4);
    c = mix(c, vec3(0.200, 0.225, 0.320), wisp * 0.26);
    float kerb = smoothstep(-18.0, -17.0, outside); c = mix(c, vec3(0.165, 0.185, 0.260) * (0.8 + 0.4 * fine.a), kerb * 0.8);
    vec2 slope = vec2(cos(cell.w), sin(cell.w)) * 0.0 + (vec2(own, fract(own * 5.3)) - 0.5) * 0.16 + (rough.rg - 0.5) * 0.10 * (1.0 - clear_);
    return Surface(c, slope + edgeward() * kerb * 0.2, 0.80, glow * 0.8);
}
#else

Surface top() { // slate, a coil around a crystal that hums
    float small = min(room.x, room.y), r = length(onTop), a = atan(onTop.y, onTop.x);
    vec2 facet = plates(p / 46.0 + seed);
    vec3 c = mix(vec3(0.140, 0.155, 0.215), vec3(0.265, 0.285, 0.365), facet.y * 0.55 + clouds(p / 30.0 + seed) * 0.45); c *= 1.0 - 0.45 * smoothstep(0.05, 0.015, facet.x);
    vec2 slope = (dice2(vec2(facet.y * 91.0, 3.0)) - 0.5) * 0.45 + away * rim * 0.6; float gloss = 0.45, glow = 0.0;
    float R = small * 0.66, w = small * 0.17, ring = abs(r - R), coil = smoothstep(w, w - 1.2, ring);
    c *= 1.0 - 0.5 * smoothstep(w + 7.0, w, ring);
    float wind = fract(a * 6.3662 + seed) - 0.5, d = (r - R) / w; // 40 windings
    c = mix(c, mix(vec3(0.190, 0.090, 0.042), vec3(0.620, 0.360, 0.180), smoothstep(0.5, 0.05, abs(wind)) * sqrt(max(1.0 - d * d, 0.0))), coil);
    slope = mix(slope, normalize(onTop + 1e-3) * d * 0.8 + vec2(-sin(a), cos(a)) * wind * 0.7, coil); gloss = mix(gloss, 0.75, coil);
    float core = smoothstep(R - w - 4.0, R - w - 5.4, r), hex = hexagons(onTop / (small * 0.52) + vec2(0.0)).z;
    float arc = smoothstep(0.050, 0.0, abs(value(vec2(a * 1.6, uTime * 1.3 + seed)) * 0.6 + value(vec2(a * 4.8 + 9.0, uTime * 2.1)) * 0.3 - r / (small * 0.52))) * core;
    c = mix(c, mix(vec3(0.035, 0.050, 0.110), vec3(0.180, 0.270, 0.520), exp(-r / (small * 0.22))), core);
    c += vec3(0.55, 0.72, 1.20) * (arc * 0.9 + 0.75 * core * smoothstep(small * 0.15, small * 0.05, r) * (0.8 + 0.2 * sin(uTime * 3.0 + seed)));
    glow = arc * 0.55 + core * smoothstep(small * 0.16, small * 0.05, r) * 0.7; gloss = mix(gloss, 0.95, core);
    c = mix(c, vec3(0.400, 0.430, 0.540), rim * 0.6);
    return Surface(c, slope, gloss, glow);
}

Surface wall() { // slabs with a groove of light
    float slab = fract(side / 38.0 + seed), own = dice(vec2(floor(side / 38.0 + seed), seed));
    vec3 c = mix(vec3(0.045, 0.052, 0.090), vec3(0.200, 0.218, 0.295), h * 0.72 + own * 0.25) * (0.6 + 0.4 * smoothstep(0.0, 0.07, slab) * smoothstep(1.0, 0.93, slab));
    float groove = smoothstep(0.09, 0.04, abs(h - 0.42)), charge = smoothstep(0.55, 0.95, value(vec2(side / 26.0 - uTime * 2.4, seed)));
    c = mix(c, mix(vec3(0.05, 0.07, 0.15), vec3(0.62, 0.80, 1.20), charge), groove * 0.9);
    c = mix(c, vec3(0.400, 0.425, 0.530), smoothstep(0.88, 1.0, h) * 0.6);
    return Surface(c, away * 0.8, 0.5, groove * charge * 0.7);
}
#endif
