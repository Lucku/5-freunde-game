// The Garden of Hearts: plates of rose marble, inlays in the shape of hearts, and
// petals. Now and then the petals gather to one large heart. Over the edge: pink
// clouds. Blocks are cut like rubies.
#define RAGGED 0.0
const vec3 GOLD = vec3(0.480, 0.390, 0.360);

float heartShape(vec2 q) { // of about ±1. Negative inside
    q.y = -q.y + 0.28; q.x = abs(q.x);
    if (q.y + q.x > 1.0) return length(q - vec2(0.25, 0.75)) - 0.35355;
    vec2 a = q - vec2(0.0, 1.0), b = q - 0.5 * max(q.x + q.y, 0.0);
    return sqrt(min(dot(a, a), dot(b, b))) * sign(q.x - q.y);
}
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 24.0, 0.0, 1.0), wall = step(down, 24.0), rib = abs(fract(along() / 30.0) - 0.5) * 2.0;
    vec2 wind = uTime * vec2(8.0, 2.0); float a = noise((below(0.45) + wind) / 900.0), b = noise((below(0.45).yx - wind) / 330.0 + a * 0.1); vec3 c = mix(vec3(0.190, 0.062, 0.140), vec3(0.560, 0.300, 0.380), smoothstep(0.34, 0.68, a * 0.62 + b * 0.38));
    vec3 stone = mix(vec3(0.400, 0.235, 0.270), vec3(0.150, 0.062, 0.100), t) * (0.80 + 0.25 * smoothstep(0.1, 0.4, rib)); stone = mix(stone, GOLD, smoothstep(0.12, 0.07, abs(t - 0.22)));
    return Surface(mix(c, stone, wall), wall * edgeward() * 0.7, 0.5 * wall, 0.0);
}

/** Petals that lie on the ground. Colour, and how much of it is there. */
vec4 fallen(vec2 q, float size, float much) {
    vec2 cell = floor(q / size), f = q - (cell + 0.2 + 0.6 * dice2(cell)) * size; float d = dice(cell + 6.0), a = d * 40.0; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; float w = 5.2 + 2.5 * fract(d * 9.0), on = smoothstep(0.6, -0.6, length(vec2(f.x, f.y * 1.75)) - w + 2.0 * max(f.x / w, 0.0)) * step(1.0 - much, fract(d * 23.0));
    return vec4(mix(vec3(0.400, 0.095, 0.165), vec3(0.620, 0.265, 0.340), 0.5 + 0.5 * f.x / w), on);
}

Surface ground() {
    const float SIZE = 214.0; vec2 q = mat2(0.70711, 0.70711, -0.70711, 0.70711) * world / SIZE, cell = floor(q), f = q - cell - 0.5; float edge = (0.5 - max(abs(f.x), abs(f.y))) * SIZE, own = dice(cell + 4.0); vec2 mid = mat2(0.70711, -0.70711, 0.70711, 0.70711) * f * SIZE; // from the middle of the plate, upright
    vec4 grain = texture(uNoise, world / 760.0 + own * 2.0); float vein = min(abs(grain.a - 0.5), abs(noise(world.yx / 420.0 + own * 5.0 + grain.rg * 0.08) - 0.46));
    vec3 c = mix(vec3(0.222, 0.108, 0.142), vec3(0.362, 0.198, 0.236), own * 0.30 + rough.a * 0.32 + grain.a * 0.38); c = mix(c, vec3(0.440, 0.295, 0.315), smoothstep(0.018, 0.0, vein) * 0.55); c *= 1.0 - 0.50 * smoothstep(2.4, 0.9, edge);
    float gloss = 0.60, line = smoothstep(1.8, 0.9, abs(edge - 10.0)) * 0.7;
    if (own > 0.56) { float s = heartShape(mid / 46.0) * 46.0, in_ = smoothstep(1.0, -1.0, s), beat = pow(max(sin(uTime * 1.7 - length(world - uArena.zw) / 420.0), 0.0), 6.0); c = mix(c, mix(vec3(0.250, 0.048, 0.090), vec3(0.420, 0.100, 0.150), rough.a * 0.6 + 0.3 * beat), in_ * 0.85); line = max(line, smoothstep(2.0, 1.0, abs(s))); line = max(line, smoothstep(1.4, 0.6, abs(s - 7.0)) * 0.6); }
    c = mix(c, GOLD * (0.62 + 0.45 * rough.a), min(line, 1.0) * 0.75); vec2 slope = (dice2(cell) - 0.5) * 0.10 + (rough.rg - 0.5) * 0.07; gloss = mix(gloss, 0.85, line);
    // The petals: more of them in drifts, and every 24 seconds in one large heart around the middle of the view.
    float much = 0.06 + 0.42 * smoothstep(0.52, 0.68, noise(world / 640.0 + 0.35)) + 0.30 * smoothstep(-70.0, -8.0, outside), t = fract(uTime / 24.0) * 24.0 - 14.0, form = smoothstep(0.0, 2.0, t) * smoothstep(8.5, 6.5, t); vec2 z = vec2(floor(uArena.z / 700.0 + 0.5), floor(uArena.w / 700.0 + 0.5)) * 700.0; // it does not move with the player
    float big = heartShape((world - z) / 250.0) * 250.0; much = mix(much, smoothstep(26.0, 6.0, abs(big)) * 0.95 + 0.03, form * smoothstep(420.0, 300.0, length(world - z)));
    vec4 one = fallen(world, 19.0, much), two = fallen(world + 11.0, 25.0, much * 0.9); float shade = max(fallen(world - vec2(2.2, 2.8), 19.0, much).a * (1.0 - one.a), 0.0);
    c *= 1.0 - 0.30 * shade; c = mix(c, one.rgb, one.a * 0.92); c = mix(c, two.rgb * 1.05, two.a * 0.92); gloss *= 1.0 - max(one.a, two.a) * 0.8; c += vec3(0.16, 0.05, 0.08) * min(flare, 1.0);
    float kerb = smoothstep(-15.0, -14.0, outside); c = mix(c, vec3(0.375, 0.225, 0.250) * (0.85 + 0.3 * rough.a), kerb * (1.0 - max(one.a, two.a))); c = mix(c, GOLD * 0.9, smoothstep(1.9, 1.0, abs(outside + 15.0)));
    return Surface(c, slope + edgeward() * kerb * 0.25, gloss, 0.0);
}
#else

Surface top() { // facets around a table, light inside
    vec2 u = onTop / room, from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), beat = 0.6 + 0.4 * pow(max(sin(uTime * 1.7 + seed), 0.0), 4.0);
    float frame = smoothstep(9.0, 8.0, inwards), table = smoothstep(small * 0.46, small * 0.46 + 1.5, inwards); vec2 facet = plates(p / 34.0 + seed), way = from.x < from.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)); float cut = abs(fract((from.x < from.y ? onTop.y : onTop.x) / 34.0) - 0.5) * 2.0;
    vec3 c = mix(vec3(0.170, 0.022, 0.058), vec3(0.440, 0.080, 0.150), facet.y * 0.55 + 0.25 * cut + 0.20 * clouds(p / 25.0)); vec2 n = way * (0.75 - 0.35 * cut) + (dice2(vec2(facet.y * 91.0, 3.0)) - 0.5) * 0.5; c = mix(c, c + vec3(0.150, 0.045, 0.070), smoothstep(0.08, 0.0, cut)); 
    vec3 deep = mix(vec3(0.220, 0.030, 0.076), vec3(0.560, 0.150, 0.230), clouds(p / 40.0 + vec2(uTime * 0.05, seed)) * 0.7 + 0.3 * facet.y); c = mix(c, deep, table); n = mix(n, (dice2(vec2(facet.y * 71.0, 4.0)) - 0.5) * 0.25, table); c += vec3(0.20, 0.10, 0.12) * smoothstep(1.8, 0.6, abs(inwards - small * 0.46));
    float s = heartShape(onTop / (small * 0.36)) * small * 0.36, in_ = smoothstep(0.8, -0.8, s) * step(26.0, small); c = mix(c, vec3(0.920, 0.420, 0.480) * (0.55 + 0.45 * beat), in_ * 0.75); c = mix(c, GOLD * 1.2, max(frame * 0.9, smoothstep(1.8, 0.9, abs(s)) * step(26.0, small))); n = mix(n, away * rim * 0.6, frame);
    return Surface(c, n, 0.95, in_ * 0.28 * beat);
}

Surface wall() { // tall facets
    float k = side / 23.0 + seed, u = fract(k) - 0.5, own = dice(vec2(floor(k), seed)); vec3 c = mix(vec3(0.090, 0.008, 0.034), vec3(0.480, 0.070, 0.145), h * 0.65 + own * 0.30) * (1.0 + 0.35 * sign(u)); c += vec3(0.16, 0.05, 0.07) * smoothstep(0.06, 0.0, abs(u));
    c = mix(c, GOLD * (0.7 + 0.5 * h), smoothstep(0.86, 0.90, h)); c += vec3(0.30, 0.05, 0.09) * smoothstep(0.25, 0.0, h);
    return Surface(c, away * 0.7 + abs(away.yx) * sign(u) * 0.55, 0.9, 0.08 * smoothstep(0.25, 0.0, h));
}
#endif
