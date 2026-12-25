// The Smog: wet cobbles, gutters and puddles that show the lamps, manholes. A
// train passes somewhere, its light sweeps over the street. Over the edge: a
// canal in the fog. Blocks are houses of brick with chimneys and lit windows.
#define RAGGED 1.0
const vec3 LAMP = vec3(0.900, 0.600, 0.260);
#ifndef BLOCK

/** Cobbles in rows, each row laid on its own. xy: from the middle of the stone, z: distance to its joint, w: which one. */
vec4 cobbles(vec2 q) {
    const float ROW = 21.0; q.y += 5.0 * sin(q.x / 190.0); float row = floor(q.y / ROW), wide = 27.0 + 7.0 * dice(vec2(row, 2.0)), x = q.x / wide + dice(vec2(row, 5.0)) * 9.0, k = floor(x); vec2 f = vec2((x - k - 0.5) * wide, q.y - (row + 0.5) * ROW), e = vec2(wide, ROW) * 0.5 - 1.6 - abs(f);
    float r = 5.0, d = -(length(max(r - e, 0.0)) - r) ; return vec4(f, min(d, min(e.x, e.y) + r * 0.0), dice(vec2(k, row)));
}
/** The headlights of the train: a wide band that crosses the view. */
float train(vec2 q) { float t = fract(uTime / 19.0) * 19.0, x = dot(q - uArena.zw, vec2(0.86, 0.51)) - (t * 620.0 - 1500.0); return smoothstep(0.0, 130.0, x) * smoothstep(520.0, 200.0, x) * (0.72 + 0.28 * step(0.5, fract(x / 130.0))); }

Surface beyond(float down) {
    float t = clamp(down / 44.0, 0.0, 1.0), wall = step(down, 44.0), row = down / 11.0, x = along() / 25.0 + 0.5 * floor(row); vec2 f = abs(vec2(fract(x), fract(row)) - 0.5); float own = dice(vec2(floor(x), floor(row))), gap_ = max(smoothstep(0.44, 0.48, f.x), smoothstep(0.38, 0.45, f.y));
    vec3 brick = mix(vec3(0.175, 0.105, 0.075), vec3(0.265, 0.160, 0.110), own) * mix(1.0, 0.42, t) * (1.0 - 0.45 * gap_) * (0.75 + 0.5 * fine.a);
    vec2 q = below(0.30); float wave = noise(vec2(q.x / 330.0 + uTime * 0.010, q.y / 120.0)) * 0.6 + noise(q.yx / 90.0 + uTime * 0.02) * 0.4; vec3 c = mix(vec3(0.030, 0.034, 0.033), vec3(0.115, 0.118, 0.100), smoothstep(0.38, 0.70, wave)); // the canal
    float lamp = exp(-pow(abs(fract(along() / 260.0) - 0.5) * 260.0 / 17.0, 2.0)); c += LAMP * lamp * (0.10 + 0.40 * smoothstep(0.50, 0.66, wave)) * smoothstep(90.0, 44.0, down);
    float fog = noise(below(0.18) / 500.0 + uTime * vec2(0.008, 0.003)); c = mix(c, vec3(0.255, 0.235, 0.190), smoothstep(0.40, 0.72, fog) * 0.60);
    return Surface(mix(c, brick, wall), wall * edgeward() * 0.6 * (1.0 - gap_), mix(0.6, 0.25, wall), 0.0);
}

Surface ground() {
    vec4 s = cobbles(world); float big = noise(world / 720.0 + 0.2), wet = big * 0.65 + rough.a * 0.25 + fine.a * 0.10, dome = smoothstep(0.0, 6.0, s.z), light_ = train(world);
    vec3 c = mix(vec3(0.112, 0.102, 0.090), vec3(0.232, 0.212, 0.182), s.w * 0.45 + rough.a * 0.35 + fine.a * 0.20) * (0.62 + 0.42 * dome); c = mix(vec3(0.048, 0.044, 0.040), c, smoothstep(-0.2, 1.4, s.z)); vec2 slope = s.xy / vec2(15.0, 10.5) * (1.0 - 0.75 * dome) * 1.0 + (vec2(s.w, fract(s.w * 7.7)) - 0.5) * 0.24 + (fine.rg - 0.5) * 0.25; float gloss = 0.42 + 0.30 * smoothstep(0.40, 0.60, wet), glow = 0.0;
    // Paved strips cross the cobbles, with a gutter between them.
    const float LANE = 1180.0; float lane = floor(world.x / LANE), y = abs(world.x - (lane + 0.62) * LANE - 60.0 * sin(world.y / 900.0 + lane)); if (y < 58.0) { float v = world.y / 74.0, k = floor(v), own = dice(vec2(k, lane + (world.x > (lane + 0.62) * LANE ? 5.0 : 0.0))), e = min(min(58.0 - y, y - 8.0), (0.5 - abs(v - k - 0.5)) * 74.0); vec3 flag = mix(vec3(0.150, 0.140, 0.124), vec3(0.236, 0.222, 0.196), own * 0.6 + rough.a * 0.4) * (1.0 - 0.55 * smoothstep(2.6, 0.8, e)); flag = mix(flag, vec3(0.050, 0.048, 0.044), smoothstep(9.0, 7.0, y)); c = flag; slope = (vec2(own, fract(own * 5.0)) - 0.5) * 0.14 + (rough.rg - 0.5) * 0.18; wet += 0.10 * smoothstep(12.0, 5.0, y); }
    // Manholes.
    const float LOT = 620.0; vec2 lot = floor(world / LOT), f = world - (lot + 0.25 + 0.5 * dice2(lot + 3.0)) * LOT; float r = length(f); if (r < 40.0) { float iron = smoothstep(34.0, 33.0, r), grid = max(smoothstep(0.30, 0.40, abs(fract(f.x / 9.0) - 0.5)), smoothstep(0.30, 0.40, abs(fract(f.y / 9.0) - 0.5))); c *= 1.0 - 0.5 * smoothstep(40.0, 34.0, r); c = mix(c, mix(vec3(0.070, 0.070, 0.072), vec3(0.176, 0.172, 0.165), grid * step(r, 27.0) + step(28.5, r)) * (0.8 + 0.4 * fine.a), iron); slope = mix(slope, vec2(0.0), iron); gloss = mix(gloss, 0.7, iron); wet *= 1.0 - iron; }
    // Puddles: they show lamps that hang somewhere above, broken by drops.
    float puddle = smoothstep(0.575, 0.590, wet - 0.05 * smoothstep(1.0, 6.0, s.z)), lampAt = length((below(-0.10) + (rough.rg - 0.5) * 34.0 - (floor(below(-0.10) / 430.0) + 0.5) * 430.0)); c *= 1.0 - 0.30 * smoothstep(0.50, 0.575, wet); vec3 water = mix(vec3(0.050, 0.050, 0.048), vec3(0.120, 0.114, 0.098), noise(below(0.12) / 330.0 + uTime * 0.004)) + LAMP * 0.45 * exp(-lampAt / 42.0); c = mix(c, water, puddle * 0.92); slope = mix(slope, (fine.rg - 0.5) * 0.05, puddle); gloss = mix(gloss, 1.0, puddle);
    c += LAMP * light_ * (0.030 + 0.050 * dome * (1.0 - puddle) + 0.110 * puddle); c += vec3(0.09, 0.065, 0.035) * min(flare, 1.0) * (1.0 - dome);
    float kerb = smoothstep(-20.0, -19.0, outside), e = (0.5 - abs(fract(along() / 88.0) - 0.5)) * 88.0; c = mix(c, vec3(0.215, 0.202, 0.178) * (0.75 + 0.4 * rough.a) * (1.0 - 0.6 * smoothstep(2.4, 0.8, e)), kerb); slope = mix(slope, edgeward() * 0.35 * smoothstep(-6.0, 0.0, outside), kerb);
    return Surface(c, slope, mix(gloss, 0.45, kerb), 0.0);
}
#else

Surface top() { // a roof: slates, a ridge, chimneys, a skylight
    bool upright = room.x > room.y - 9.0; vec2 u = upright ? onTop : onTop.yx, R = upright ? room : room.yx, from = room - abs(onTop); float inwards = min(from.x, from.y), row = (R.y - abs(u.y)) / 12.0, k = floor(row), x = u.x / 19.0 + 0.5 * mod(k, 2.0) + 7.0 * step(0.0, u.y), own = dice(vec2(floor(x), k + seed)), f = fract(row), g = abs(fract(x) - 0.5);
    vec3 c = mix(vec3(0.098, 0.094, 0.096), vec3(0.205, 0.192, 0.182), own * 0.6 + 0.4 * value(p / 9.0)) * (0.72 + 0.35 * f) * (1.0 - 0.5 * smoothstep(0.43, 0.48, g)) * (1.0 - 0.5 * smoothstep(0.10, 0.0, f)); vec2 n = vec2(own - 0.5, 0.55 * sign(u.y)); n = upright ? n : n.yx; float gloss = 0.5, glow = 0.0;
    float ridge = smoothstep(4.5, 3.5, abs(u.y)); c = mix(c, vec3(0.240, 0.170, 0.125) * (0.8 + 0.3 * step(0.1, fract(u.x / 15.0))), ridge); c = mix(c, vec3(0.255, 0.165, 0.115) * (0.75 + 0.4 * value(p / 7.0)), smoothstep(8.0, 7.0, inwards)); n = mix(n, away * rim * 0.6, smoothstep(8.0, 7.0, inwards));
    if (R.y > 26.0) {
        vec2 at_ = vec2((seed > 25.0 ? 1.0 : -1.0) * R.x * 0.52, -R.y * 0.44), q = abs(u - at_) - vec2(15.0, 11.0); float d = max(q.x, q.y), body = smoothstep(0.7, -0.7, d); c *= 1.0 - 0.45 * smoothstep(9.0, 0.0, d) * (1.0 - body); vec3 brick = mix(vec3(0.230, 0.120, 0.080), vec3(0.345, 0.195, 0.130), value(p / 4.0)); for (float i = -1.0; i < 2.0; i += 2.0) brick = mix(brick, vec3(0.020, 0.016, 0.014), smoothstep(5.0, 4.0, length(u - at_ - vec2(i * 7.0, 0.0)))); c = mix(c, brick, body); n = mix(n, vec2(0.0), body);
        vec2 w = vec2(-at_.x, R.y * 0.48), s = abs(u - w) - vec2(20.0, 10.0); float pane = smoothstep(0.7, -0.7, max(s.x, s.y)), bars = max(smoothstep(1.6, 0.9, abs(abs(u.x - w.x) - 7.0)), smoothstep(2.5, 1.5, abs(max(s.x, s.y) + 1.0))), on = step(12.0, seed) * (0.92 + 0.08 * sin(uTime * 3.0 + seed)); c = mix(c, mix(vec3(0.060, 0.062, 0.066), LAMP * 0.85 * (0.75 + 0.4 * value(p / 11.0)), on), pane); c = mix(c, vec3(0.055, 0.048, 0.044), pane * min(bars, 1.0)); n = mix(n, vec2(0.0), pane); glow = pane * (1.0 - min(bars, 1.0)) * on * 0.22; gloss = mix(gloss, 0.9, pane);
    }
    return Surface(c, n, gloss, glow);
}

Surface wall() { // brick, lit windows
    float row = h * 4.0, x = side / 13.0 + 0.5 * floor(row); vec2 f = abs(vec2(fract(x), fract(row)) - 0.5); float own = dice(vec2(floor(x), floor(row) + seed)); vec3 c = mix(vec3(0.105, 0.060, 0.044), vec3(0.290, 0.165, 0.112), h * 0.6 + own * 0.35) * (1.0 - 0.4 * max(smoothstep(0.42, 0.48, f.x), smoothstep(0.36, 0.45, f.y)));
    float cell = side / 38.0 + 0.5, u = abs(fract(cell) - 0.5) * 38.0, k = dice(vec2(floor(cell), seed)), box = max(u - 8.0, abs(h - 0.52) * 22.0 - 6.5), pane = smoothstep(0.6, -0.6, box), on = step(0.62, k); c = mix(c, vec3(0.060, 0.052, 0.046), smoothstep(2.8, 2.0, box)); c = mix(c, mix(vec3(0.050, 0.052, 0.056), LAMP * (0.75 + 0.35 * h), on), pane * step(1.0, u)); c += LAMP * 0.08 * exp(-max(box, 0.0) / 5.0) * on; c = mix(c, vec3(0.235, 0.215, 0.185), smoothstep(0.90, 0.94, h));
    return Surface(c, away * 0.8 * (1.0 - pane), 0.4, pane * on * 0.30 * step(1.0, u));
}
#endif
