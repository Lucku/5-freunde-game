
// Noise for things that are drawn once and kept (the forge, the ground's plates).
float dice(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 dice2(vec2 p) { return vec2(dice(p), dice(p + 71.7)); }

float value(vec2 p) {
    vec2 i = floor(p), f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
}
float clouds(vec2 p) {
    float sum = 0.0, part = 0.5;
    for (int i = 0; i < 4; i++) { sum += value(p) * part; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; part *= 0.5; }
    return sum / 0.9375;
}

/** Soft bumps of something that has been blown here: snow, sand. Turned, so that no squares show. */
vec2 bumpy(vec2 p) { p = mat2(0.8, 0.6, -0.6, 0.8) * p; return vec2(clouds(p), clouds(p + 31.7)) - 0.5; }

/** Broken plates: distance to the nearest gap, and a random number of the plate. */
vec2 plates(vec2 p) {
    vec2 cell = floor(p), f = p - cell, nearest = vec2(0.0), toNearest = vec2(0.0);
    float best = 8.0, gap = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = vec2(x, y), r = c + 0.15 + 0.7 * dice2(cell + c) - f;
        float d = dot(r, r);
        if (d < best) { best = d; nearest = c; toNearest = r; }
    }
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        vec2 c = nearest + vec2(x, y), r = c + 0.15 + 0.7 * dice2(cell + c) - f, between = r - toNearest;
        if (dot(between, between) > 1e-4) gap = min(gap, dot(0.5 * (toNearest + r), normalize(between)));
    }
    return vec2(gap, dice(cell + nearest + 17.0));
}
