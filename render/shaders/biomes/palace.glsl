// The Sky Palace: eight-sided plates of marble with small ones of lapis between
// them, lines of gold, and the shadows of clouds that pass overhead. Some plates
// are glass. Over the edge: a sea of clouds. Blocks are plinths with fluted walls.
#define RAGGED 0.0
const vec3 GOLD = vec3(0.600, 0.430, 0.180);
#ifndef BLOCK

/** Eight-sided tiles. x: distance to the joint, y: 1 = one of the small ones between them, zw: which one. */
vec4 octagons(vec2 q, float size) {
    vec2 cell = floor(q / size), a = abs(q - (cell + 0.5) * size); float cut = (a.x + a.y) * 0.70711, reach = size * 0.5;
    float big = min(reach - max(a.x, a.y), reach * 1.14 - cut);
    return big > 0.0 ? vec4(big, 0.0, cell) : vec4(min(cut - reach * 1.14, 1e3), 1.0, floor(q / size + 0.5));
}

vec3 sky(vec2 q) {
    vec2 wind = uTime * vec2(9.0, 2.5); float a = noise((q + wind) / 1150.0), b = noise((q.yx - wind.yx * 1.7) / 430.0 + a * 0.12), c = noise((q + wind * 1.4) / 170.0);
    float puff = smoothstep(0.42, 0.60, a * 0.62 + b * 0.30 + c * 0.08);
    vec3 land = mix(vec3(0.050, 0.145, 0.285), vec3(0.110, 0.240, 0.250), smoothstep(0.47, 0.56, noise(q / 2300.0 + 0.2)));
    return mix(land, mix(vec3(0.250, 0.355, 0.520), vec3(0.520, 0.575, 0.655), smoothstep(0.30, 0.68, b * 0.65 + c * 0.35)), puff);
}

Surface beyond(float down) {
    float t = clamp(down / 26.0, 0.0, 1.0), wall = step(down, 26.0), rib = abs(fract(along() / 34.0) - 0.5) * 2.0;
    vec3 stone = mix(vec3(0.390, 0.400, 0.420), vec3(0.130, 0.170, 0.250), t) * (0.80 + 0.25 * smoothstep(0.15, 0.40, rib));
    stone = mix(stone, GOLD * (1.0 - 0.4 * t), smoothstep(0.14, 0.09, abs(t - 0.20)));
    vec3 c = sky(below(0.45)); c = mix(c, vec3(0.330, 0.430, 0.570), 0.22 + 0.25 * smoothstep(0.55, 0.75, noise((world + uTime * 22.0) / 380.0)));
    return Surface(mix(c, stone, wall), wall * (edgeward() * 0.7 + abs(edgeward().yx) * (rib - 0.5) * 0.4), 0.4 * wall, 0.0);
}

Surface ground() {
    const float SIZE = 262.0;
    vec4 tile = octagons(world, SIZE); float own = dice(tile.zw + 3.0), joint = tile.x; vec2 f = world - (tile.zw + 0.5 - 0.5 * tile.y) * SIZE; float r = length(f), a = atan(f.y, f.x);
    vec4 cloudy = texture(uNoise, world / 900.0 + own * 3.0);                         // each plate cut from another place
    float vein = min(abs(cloudy.a - 0.5), abs(noise(world.yx / 510.0 + own * 5.0 + cloudy.rg * 0.10) - 0.47));
    vec3 c = mix(vec3(0.240, 0.271, 0.322), vec3(0.358, 0.371, 0.392), own * 0.35 + rough.a * 0.30 + cloudy.a * 0.35);
    c = mix(c, vec3(0.185, 0.218, 0.285), smoothstep(0.018, 0.0, vein) * 0.42);
    float gloss = 0.55, line = smoothstep(2.0, 1.0, abs(joint - 13.0)) * step(0.30, own);
    if (tile.y > 0.5) { // lapis, with a star
        c = mix(vec3(0.048, 0.105, 0.225), vec3(0.090, 0.180, 0.340), fine.a) + vec3(0.30, 0.22, 0.08) * step(0.80, fine.a) * 0.4;
        float star = 15.0 * 0.92388 / cos(mod(a, 0.7854) - 0.3927) * mix(0.62, 1.25, abs(fract(a * 1.27324) - 0.5) * 2.0); line = smoothstep(1.0, -1.0, r - star * 0.85) + smoothstep(1.8, 0.9, abs(joint - 5.5));
    } else if (own > 0.80) { // glass, held by gold
        float bars = min(min(abs(f.x), abs(f.y)), min(abs(f.x + f.y), abs(f.x - f.y)) * 0.70711), glass = smoothstep(17.0, 18.5, joint) * smoothstep(43.0, 45.0, r);
        c = mix(c, sky(below(0.28)) * 0.86 + 0.015, glass); line = max(line, max(smoothstep(1.8, 0.9, abs(joint - 17.0)), smoothstep(2.0, 1.0, abs(r - 44.0)) + smoothstep(2.2, 1.2, bars) * glass)); gloss = mix(gloss, 0.9, glass);
    } else if (own > 0.55) { // a compass in the middle
        float point = mod(a, 0.7854) - 0.3927, long_ = step(0.5, fract(floor(a / 0.7854) * 0.5 + 0.25)), ray = (0.30 - abs(point) * 1.0) * 160.0;
        line = max(line, max(smoothstep(1.6, 0.7, abs(r - 62.0)), smoothstep(1.4, 0.6, abs(r - 55.0)))); line = max(line, smoothstep(0.0, 1.2, (1.0 - r / mix(48.0, 34.0, long_)) * 7.0 - abs(sin(point)) * r * 0.75 + 1.0) * 0.75 * step(6.0, r));
    }
    line = min(line, 1.0); c = mix(c, GOLD * (0.62 + 0.55 * rough.a), line * 0.80);
    c *= 1.0 - 0.50 * smoothstep(2.2, 0.9, joint);
    // Clouds between the sun and the floor.
    float shade = smoothstep(0.46, 0.60, noise((world + uTime * vec2(16.0, 5.0)) / 1500.0) * 0.75 + rough.a * 0.10 + 0.14 * noise((world + uTime * vec2(18.0, 5.0)) / 420.0));
    c *= mix(vec3(1.0), vec3(0.72, 0.78, 0.90), shade);
    float kerb = smoothstep(-24.0, -23.0, outside), knob = smoothstep(7.5, 6.5, length(vec2((fract(along() / 34.0) - 0.5) * 34.0, outside + 12.0)));
    c = mix(c, vec3(0.375, 0.390, 0.415) * (0.85 + 0.25 * rough.a), kerb); c = mix(c, GOLD, max(smoothstep(2.4, 1.4, abs(outside + 23.0)), knob * 0.8)); c += vec3(0.14, 0.13, 0.08) * min(flare, 1.0) * line;
    vec2 slope = (dice2(tile.zw + tile.y * 9.0) - 0.5) * 0.10 + (rough.rg - 0.5) * 0.06 + edgeward() * kerb * smoothstep(-6.0, 0.0, outside) * 0.5 + (f / max(r, 1.0)) * 0.0;
    return Surface(c, slope, mix(gloss, 0.85, line), 0.0);
}
#else

Surface top() { // marble, a frame of gold, a wind rose of lapis
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), r = length(onTop), a = atan(onTop.y, onTop.x);
    float grain = clouds(p / 70.0 + seed), vein = abs(clouds(p.yx / 52.0 + seed * 2.0) - 0.5);
    vec3 c = mix(vec3(0.340, 0.365, 0.405), vec3(0.510, 0.515, 0.520), grain); c = mix(c, vec3(0.235, 0.270, 0.340), smoothstep(0.035, 0.0, vein) * 0.55);
    float line = smoothstep(2.6, 1.6, abs(inwards - 12.0)), R = small * 0.62, in_ = smoothstep(R, R - 1.2, r); vec2 n = away * rim * 0.6; float gloss = 0.6;
    if (small > 28.0) {
        vec3 blue = mix(vec3(0.055, 0.120, 0.255), vec3(0.110, 0.215, 0.390), value(p / 8.0)); c = mix(c, blue, in_);
        float turn = a + uTime * 0.05 * (seed > 25.0 ? 1.0 : -1.0), star = 0.0;
        for (float i = 0.0; i < 2.0; i++) { float u = abs(mod(turn + i * 0.7854, 1.5708) - 0.7854), ray = R * (0.92 - 0.26 * i) * 0.20 / max(sin(u) + 0.20 * cos(u), 0.01); star = max(star, smoothstep(0.8, -0.8, r - ray) * (0.75 + 0.25 * step(0.7854, mod(turn + i * 0.7854, 1.5708)))); }
        c = mix(c, GOLD * 1.15 * star + 0.02, step(0.01, star) * 0.95); line = max(line, smoothstep(2.6, 1.6, abs(r - R))); gloss = 0.8;
    }
    c = mix(c, GOLD * (0.85 + 0.5 * value(p / 9.0)), line); c *= 1.0 - 0.25 * smoothstep(5.0, 2.0, abs(inwards - 12.0)) * (1.0 - line);
    c += 0.05 * rim;
    return Surface(c, n, mix(gloss, 0.9, line), 0.0);
}

Surface wall() { // flutes between a foot and a cap
    float flute = fract(side / 17.0 + 0.5) - 0.5, body = smoothstep(0.16, 0.20, h) * smoothstep(0.86, 0.82, h), round_ = flute * 2.0;
    vec3 c = mix(vec3(0.165, 0.200, 0.270), vec3(0.440, 0.450, 0.470), h * 0.85 + 0.1); c *= mix(1.0, 0.62 + 0.42 * (1.0 - round_ * round_), body);
    c = mix(c, GOLD * (0.6 + 0.6 * h), smoothstep(0.045, 0.025, abs(h - 0.84)) + smoothstep(0.045, 0.025, abs(h - 0.18)));
    return Surface(c, away * 0.8 + abs(away.yx) * round_ * 0.6 * body, 0.55, 0.0);
}
#endif
