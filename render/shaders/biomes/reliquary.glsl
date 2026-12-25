// The Reliquary: ivory and brown marble laid as a chequerboard, lines of gold, the
// colours of tall windows on the floor. Over the edge: the nave below, with
// candles. Blocks are shrines of glass that hold a treasure.
#define RAGGED 0.0
const vec3 GOLD = vec3(0.640, 0.450, 0.170);
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 32.0, 0.0, 1.0), wall = step(down, 32.0), u = fract(along() / 44.0) - 0.5, arch = max(abs(u) * 44.0 - 14.0, 9.0 - down + u * u * 34.0); vec2 q = below(0.55), cell = floor(q / 96.0); vec3 c = mix(vec3(0.060, 0.040, 0.024), vec3(0.135, 0.096, 0.056), mod(cell.x + cell.y, 2.0)) * (0.7 + 0.5 * noise(q / 500.0));
    vec2 k = floor(below(0.48) / 62.0), f = below(0.48) - (k + 0.5) * 62.0; float on = step(0.52, dice(k + 3.0)) * step(0.30, abs(fract(k.y / 4.0) - 0.5)), burns = 0.80 + 0.20 * sin(uTime * 4.0 + dice(k) * 50.0); c += on * (vec3(0.420, 0.215, 0.060) * exp(-length(f) / 15.0) * burns + vec3(1.0, 0.80, 0.42) * smoothstep(3.4, 1.8, length(f)) * 0.9);
    vec3 stone = mix(vec3(0.360, 0.300, 0.215), vec3(0.120, 0.086, 0.052), t) * (0.85 + 0.3 * fine.a); stone = mix(stone, vec3(0.045, 0.028, 0.018), smoothstep(0.8, -0.8, arch) * 0.85); stone = mix(stone, GOLD, smoothstep(1.8, 0.9, abs(arch)) * 0.6 + smoothstep(1.8, 1.0, abs(down - 5.0)) * 0.8);
    return Surface(mix(c, stone, wall), wall * edgeward() * 0.7, 0.4 * wall, 0.0);
}

/** Light through a tall window of coloured glass, as it falls on the floor. */
vec4 windowLight(vec2 q) {
    const vec2 LOT = vec2(860.0, 1180.0); q = mat2(0.906, 0.423, -0.423, 0.906) * q; vec2 cell = floor(q / LOT), f = q - (cell + 0.5) * LOT; f.y += 40.0; float top_ = f.y < -150.0 ? length(vec2(f.x, f.y + 150.0)) - 104.0 : max(abs(f.x) - 104.0, f.y - 250.0), in_ = smoothstep(9.0, -9.0, top_); if (in_ <= 0.0) return vec4(0.0);
    vec2 pane = floor(f / vec2(52.0, 52.0)); float d = dice(pane + cell * 7.0), bars = max(smoothstep(7.0, 2.0, abs(f.x)), smoothstep(6.0, 2.0, (0.5 - abs(fract(f.y / 52.0) - 0.5)) * 52.0) * 0.7); vec3 tint = d < 0.34 ? vec3(1.0, 0.70, 0.30) : d < 0.60 ? vec3(0.95, 0.42, 0.24) * 0.9 : d < 0.82 ? vec3(0.40, 0.62, 0.86) : vec3(0.56, 0.80, 0.42);
    return vec4(tint, in_ * (1.0 - 0.75 * bars) * step(0.35, dice(cell + 21.0)));
}

Surface ground() {
    const float TILE = 112.0; vec2 cell = floor(world / TILE), f = world - (cell + 0.5) * TILE, a = abs(f); float edge = TILE * 0.5 - max(a.x, a.y), own = dice(cell + 2.0), odd = mod(cell.x + cell.y, 2.0); vec4 grain = texture(uNoise, world / 640.0 + own * 4.0); float vein = min(abs(grain.a - 0.5), abs(noise(world.yx / 380.0 + own * 6.0 + grain.rg * 0.10) - 0.48));
    vec3 pale = mix(vec3(0.240, 0.204, 0.150), vec3(0.332, 0.290, 0.220), grain.a * 0.6 + own * 0.4), dark = mix(vec3(0.142, 0.098, 0.062), vec3(0.226, 0.162, 0.104), grain.a * 0.6 + own * 0.4); vec3 c = mix(dark, pale, odd); c = mix(c, mix(vec3(0.280, 0.200, 0.120), vec3(0.220, 0.175, 0.120), odd), smoothstep(0.020, 0.0, vein) * 0.55); c *= 0.90 + 0.18 * rough.a;
    float line = smoothstep(2.2, 1.1, edge) * 0.0, corner = 15.0 - (abs(a.x - TILE * 0.5) + abs(a.y - TILE * 0.5)), gem = smoothstep(-0.6, 0.6, corner); c *= 1.0 - 0.45 * smoothstep(2.0, 0.8, edge) * (1.0 - gem); c = mix(c, mix(vec3(0.120, 0.045, 0.030), vec3(0.200, 0.080, 0.045), rough.a), gem); line = max(line, smoothstep(1.8, 0.9, abs(corner - 2.0)));
    // A rose of gold in every fifth field.
    vec2 lot = floor(world / (TILE * 5.0)), g = world - (lot + 0.5) * TILE * 5.0; float r = length(g), b = atan(g.y, g.x), R = TILE * 1.42; if (r < R + 4.0) { float ring = max(max(smoothstep(2.6, 1.4, abs(r - R)), smoothstep(1.8, 0.9, abs(r - R + 12.0))), smoothstep(1.8, 0.9, abs(r - R * 0.36))); float leaf = abs(fract(b * 2.546479) - 0.5) * 2.0, curve = R * 0.36 + (R * 0.52) * sqrt(max(1.0 - leaf * leaf, 0.0)), in_ = smoothstep(1.0, -1.0, r - curve); c = mix(c, dark * 0.92, smoothstep(1.0, -1.0, r - R)); c = mix(c, pale * 0.98, in_ * step(R * 0.36, r)); c = mix(c, vec3(0.250, 0.096, 0.050) * (0.7 + 0.6 * rough.a), smoothstep(0.8, -0.8, r - R * 0.36)); line = r < R ? max(ring, smoothstep(2.0, 1.0, abs(r - curve)) * step(R * 0.36, r)) : max(line, ring); float star = R * 0.30 * 0.80 / max(cos(mod(b, 0.7854) - 0.3927), 0.01) * mix(0.45, 1.1, abs(fract(b * 1.27324) - 0.5) * 2.0); line = max(line, smoothstep(0.8, -0.8, r - star)); }
    c = mix(c, GOLD * (0.55 + 0.50 * rough.a), min(line, 1.0) * 0.82);
    vec4 glass = windowLight(world); float breath = 0.85 + 0.15 * sin(uTime * 0.21 + world.x / 900.0); c += glass.rgb * glass.a * 0.060 * breath; c = mix(c, c * (0.6 + glass.rgb), glass.a * 0.30); c += vec3(0.16, 0.11, 0.04) * min(flare, 1.0) * line;
    float kerb = smoothstep(-22.0, -21.0, outside); c = mix(c, vec3(0.330, 0.278, 0.200) * (0.85 + 0.3 * rough.a), kerb); c = mix(c, GOLD, smoothstep(2.0, 1.0, abs(outside + 21.0)) * 0.9 + smoothstep(1.4, 0.6, abs(outside + 8.0)) * 0.5);
    return Surface(c, (dice2(cell) - 0.5) * 0.09 + (rough.rg - 0.5) * 0.05 + edgeward() * kerb * 0.2, mix(0.68, 0.9, min(line, 1.0)), 0.0);
}
#else

Surface top() { // glass in a frame of gold; on velvet, a sun of gold
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), r = length(onTop), a = atan(onTop.y, onTop.x), wide = 10.0 + small * 0.07; vec3 c = mix(vec3(0.120, 0.022, 0.024), vec3(0.265, 0.056, 0.050), clouds(p / 26.0 + seed) * 0.7 + 0.3 * value(p / 3.0)); vec2 n = vec2(0.0); float gloss = 0.95, glow = 0.0;
    float way = from.x < from.y ? onTop.y : onTop.x, u = (inwards / wide - 0.5) * 2.0, frame = smoothstep(wide + 0.7, wide - 0.7, inwards), bead = smoothstep(3.6, 2.6, length(vec2((fract(way / 12.0) - 0.5) * 12.0, inwards - wide * 0.5))); vec2 side_ = from.x < from.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)); c *= 1.0 - 0.45 * smoothstep(wide + 9.0, wide, inwards);
    float S = small * 0.50, kind = seed > 25.0 ? 16.0 : 12.0, ray = abs(fract(a / 6.28318530718 * kind + uTime * 0.004) - 0.5) * 2.0, reach = S * mix(0.58, 1.0, step(0.5, fract(floor(a / 6.28318530718 * kind + uTime * 0.004) * 0.5))) , spike = smoothstep(0.8, -0.8, (ray - (1.0 - r / reach) * 1.15) * r * 0.2) * step(r, reach); c *= 1.0 - 0.4 * smoothstep(S * 1.15, S * 0.5, length(onTop - vec2(3.0, 4.0))) * (1.0 - spike);
    vec3 gold = mix(vec3(0.340, 0.200, 0.055), vec3(0.820, 0.600, 0.250), 1.0 - ray); c = mix(c, gold, spike); n += vec2(-sin(a), cos(a)) * (fract(a / 6.28318530718 * kind + uTime * 0.004) - 0.5) * 1.2 * spike; float disc = smoothstep(S * 0.40, S * 0.38, r), stone = smoothstep(S * 0.27, S * 0.25, r), breath = 0.65 + 0.35 * sin(uTime * 1.2 + seed); c = mix(c, GOLD * 1.25, disc); n = mix(n, onTop / max(r, 1.0) * 0.4, disc); c = mix(c, mix(vec3(0.560, 0.330, 0.090), vec3(1.0, 0.86, 0.52), exp(-r / (S * 0.16)) * breath + 0.15), stone); glow = stone * breath * 0.35;
    float glint = fract(uTime / 9.0 + seed * 0.1) * 3.0 - 1.0; c += vec3(0.20, 0.17, 0.11) * smoothstep(0.09, 0.0, abs(dot(onTop / room, vec2(0.6, 0.4)) - glint)) * (1.0 - frame); // on the glass
    c = mix(c, mix(vec3(0.300, 0.190, 0.065), vec3(0.740, 0.540, 0.230), 0.5 + 0.30 * (1.0 - u * u) + 0.35 * bead), frame); n = mix(n, side_ * -u * 0.7, frame); 
    return Surface(c, n, mix(gloss, 0.9, frame), glow);
}

Surface wall() { // ivory with arches of gold
    float u = fract(side / 28.0 + 0.5) - 0.5, arch = max(abs(u) * 28.0 - 9.0, (h - 0.74 + u * u * 1.8) * 24.0), in_ = smoothstep(0.8, -0.8, max(arch, (0.18 - h) * 24.0)); vec3 c = mix(vec3(0.165, 0.128, 0.084), vec3(0.420, 0.355, 0.260), h) * (0.88 + 0.2 * value(vec2(side / 8.0, h * 4.0 + seed))); c = mix(c, mix(vec3(0.090, 0.050, 0.030), vec3(0.200, 0.120, 0.070), h), in_); c = mix(c, GOLD * (0.6 + 0.6 * h), smoothstep(1.7, 0.8, abs(arch)) * step(0.18, h) * 0.9 + smoothstep(0.06, 0.03, abs(h - 0.90)) + smoothstep(0.05, 0.02, abs(h - 0.12)));
    return Surface(c, away * 0.8 * (1.0 - in_), 0.55, 0.0);
}
#endif
