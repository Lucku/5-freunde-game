// The Dreamspace: one walks on still water with the stars in it; it ripples around
// the hero. Over the edge: the same night, without end. Kinds of block: 0 = a
// floating stone, some with a door, 1 = a moon that looks at you.
// uMood.xy: where the hero is.
#define RAGGED 0.0
const vec3 PALE = vec3(0.560, 0.500, 0.800);
#ifndef BLOCK

/** Stars, and lines between some of them. */
vec3 night(vec2 q, float size) {
    vec2 u = q / size, cell = floor(u), f = u - cell; vec3 c = vec3(0.0); vec2 mine = 0.2 + 0.6 * dice2(cell); float d = dice(cell + 3.0), far = length(f - mine) * size;
    c += mix(vec3(0.62, 0.66, 1.0), vec3(1.0, 0.86, 0.94), fract(d * 9.0)) * (smoothstep(2.6 * d + 0.7, 0.4, far) + 0.10 * exp(-far / 5.0) * d) * (0.65 + 0.35 * sin(uTime * (0.6 + d) + d * 60.0)) * step(0.35, d);
    return c;
}
vec3 constellation(vec2 q) {
    const float SIZE = 172.0; vec2 cell = floor(q / SIZE); float line = 0.0, star = 0.0;
    for (int i = 0; i < 4; i++) { vec2 a = cell + vec2(i == 1 ? -1 : 0, i == 3 ? -1 : 0), b = a + (i < 2 ? vec2(1, 0) : vec2(0, 1)); vec2 A = (a + 0.2 + 0.6 * dice2(a)) * SIZE, B = (b + 0.2 + 0.6 * dice2(b)) * SIZE, w = B - A; float on = step(0.60, dice(a * 1.3 + (i < 2 ? 7.0 : 13.0))), t = clamp(dot(q - A, w) / dot(w, w), 0.0, 1.0), l = length(w); float s = length(q - A - w * t); line = max(line, on * smoothstep(1.5, 0.5, s) * step(9.0, t * l) * step(9.0, (1.0 - t) * l)); star = max(star, on * smoothstep(3.4, 1.8, min(length(q - A), length(q - B)))); }
    return PALE * (line * 0.24 + star * 0.80);
}

Surface beyond(float down) {
    float t = clamp(down / 20.0, 0.0, 1.0); vec2 q = below(0.55); float a = noise(q / 1300.0 + 0.2), b = noise(q.yx / 520.0 + uTime * 0.002); vec3 c = mix(vec3(0.014, 0.012, 0.046), vec3(0.150, 0.095, 0.300), smoothstep(0.38, 0.70, a * 0.6 + b * 0.4)); c += night(q, 46.0) + night(below(0.40), 90.0) * 0.8;
    float fall = noise(vec2(along() / 34.0, down / 420.0 - uTime * 0.16)), veil = (1.0 - t) * smoothstep(0.35, 0.70, fall); c = mix(c, vec3(0.330, 0.300, 0.560), veil * 0.55); c = mix(c, PALE, smoothstep(3.0, 1.0, down) * 0.55); // the water runs over the edge
    return Surface(c, vec2(0.0), 0.4 * (1.0 - t), 0.0);
}

Surface ground() {
    // Ripples: from the hero, and rings of drops that fall here and there.
    vec2 from = world - uMood.xy; float r = length(from) + 0.01, near = exp(-r / 105.0), wave = sin(r / 7.5 - uTime * 6.0) * near; vec2 slope = from / r * wave * 0.50;
    vec2 cell = floor(world / 260.0), f = world - (cell + 0.25 + 0.5 * dice2(cell + floor(uTime / 7.0 + dice(cell)))) * 260.0; float t = fract(uTime / 7.0 + dice(cell)), d = length(f) + 0.01, ring = exp(-pow((d - t * 150.0) / 9.0, 2.0)) * (1.0 - t) * step(d, 65.0 + 85.0 * step(d, 65.0)); slope += f / d * ring * 0.5 * sin((d - t * 150.0) / 4.0) ;
    vec4 swell = texture(uNoise, world / 520.0 + uTime * vec2(0.006, 0.004)); slope += (swell.rg - 0.5) * 0.30; vec2 shift = slope * 26.0;
    float a = noise((below(0.30) + shift) / 1250.0 + 0.55), b = noise((below(0.30).yx - shift) / 460.0 + 0.2); vec3 c = mix(vec3(0.040, 0.040, 0.120), vec3(0.150, 0.140, 0.320), smoothstep(0.34, 0.70, a * 0.6 + b * 0.4)); c = mix(c, vec3(0.340, 0.190, 0.340), smoothstep(0.47, 0.68, noise((below(0.24) + shift) / 900.0 + 0.85)) * 0.75); // milky way
    c += night(below(0.24) + shift, 58.0) * 0.50 + constellation(below(0.12) + shift) * 0.85; c += vec3(0.140, 0.125, 0.220) * (max(wave, 0.0) * 0.75 + ring * 0.55) + vec3(0.034, 0.030, 0.062) * smoothstep(0.55, 0.72, swell.a);
    // Petals of light where many have walked: flat lilies, dark.
    vec2 lot = floor(world / 210.0), g = world - (lot + 0.25 + 0.5 * dice2(lot + 6.0)) * 210.0; float own = dice(lot + 2.0), R = 13.0 + 15.0 * fract(own * 11.0), w = atan(g.y, g.x) + own * 40.0, pad = smoothstep(0.8, -0.8, length(g) - R) * step(0.62, own) * step(0.25, abs(mod(w, 6.28318530718) - 3.14159)); c = mix(c, mix(vec3(0.074, 0.064, 0.160), vec3(0.165, 0.135, 0.290), length(g) / R) + 0.022 * step(0.86, abs(fract(w * 1.4324) - 0.5) * 2.0), pad * 0.92); c += vec3(0.110, 0.090, 0.190) * smoothstep(1.6, 0.6, abs(length(g) - R)) * step(0.62, own) * step(0.25, abs(mod(w, 6.28318530718) - 3.14159)); slope *= 1.0 - pad;
    c += vec3(0.16, 0.12, 0.30) * min(flare, 1.0); float kerb = smoothstep(-13.0, 0.0, outside); c = mix(c, vec3(0.300, 0.265, 0.500), kerb * kerb * 0.65);
    return Surface(c, slope * 0.55, mix(0.93, 0.5, pad), 0.0);
}
#else

Surface top() {
    if (vData.x > 0.5) { // the moon: round, in a dark hollow, with a face that turns to the middle of the view
        float small = min(room.x, room.y), R = small * 0.97, r = length(onTop), on = smoothstep(R, R - 1.4, r); vec2 q = onTop / R; vec3 c = mix(vec3(0.052, 0.040, 0.125), vec3(0.105, 0.082, 0.215), value(p / 9.0 + seed)); vec2 n = away * rim * 0.4;
        vec2 look = clamp((uMiddle - (vWorld - p)) / 520.0, -1.0, 1.0) * 0.13, u = q - look; float high = clouds(u * 3.2 + seed); vec3 moon = mix(vec3(0.330, 0.290, 0.480), vec3(0.690, 0.640, 0.790), high * 0.8 + 0.25 - 0.45 * dot(q, vec2(0.45, 0.60))); vec2 k = floor(u * 3.4 + 9.0), f = u * 3.4 + 9.0 - k - 0.3 - 0.4 * dice2(k + seed); float d = dice(k + seed), C = 0.12 + 0.20 * d; moon *= 1.0 - 0.28 * smoothstep(C, C - 0.05, length(f)) * step(0.5, d);
        float blink = smoothstep(0.02, 0.05, abs(fract(uTime / 5.3 + seed * 0.1) - 0.5)), eye = 0.0; vec2 e = vec2(abs(u.x) - 0.30, u.y + 0.10); float lid = abs(e.y + 0.9 * e.x * e.x) - 0.075 * blink - 0.008; eye = smoothstep(0.015, -0.015, max(lid, abs(e.x) - 0.15)); float mouth = smoothstep(0.024, 0.010, abs(u.y - 0.34 + 0.85 * u.x * u.x)) * step(abs(u.x), 0.24); moon = mix(moon, vec3(0.105, 0.075, 0.230), max(eye, mouth * 0.85)); moon = mix(moon, vec3(0.900, 0.880, 1.0), smoothstep(0.034, 0.020, length(e - vec2(0.02, -0.02))) * eye);
        c += vec3(0.130, 0.105, 0.250) * exp(-max(r - R, 0.0) / 9.0) * (1.0 - on); return Surface(mix(c, moon, on), mix(n, q * 0.75 * smoothstep(0.3, 1.0, length(q)) + (vec2(clouds(u * 5.0), clouds(u.yx * 5.0 + 3.0)) - 0.5) * 0.5, on), 0.2, on * 0.05);
    }
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), high = clouds(p / 44.0 + seed); vec3 c = mix(vec3(0.160, 0.130, 0.300), vec3(0.340, 0.292, 0.520), high * 0.8 + 0.2 * value(p / 5.0)); vec2 facet = plates(p / 52.0 + seed), n = (dice2(vec2(facet.y * 91.0, 3.0)) - 0.5) * 0.3 + away * rim * 0.6; c *= 1.0 - 0.35 * smoothstep(0.04, 0.012, facet.x); float gloss = 0.30, glow = 0.0; c = mix(c, vec3(0.520, 0.470, 0.700), rim * 0.55);
    if (small > 26.0) { // a door that lies in the stone; behind it is another sky
        vec2 q = onTop / small, W = vec2(0.36, 0.60); float d = q.y < -0.24 ? length(vec2(q.x, q.y + 0.24)) - W.x : max(abs(q.x) - W.x, q.y - W.y), in_ = smoothstep(0.015, -0.015, d), frame = smoothstep(0.075, 0.055, abs(d - 0.035)), ajar = 0.34 + 0.22 * sin(uTime * 0.35 + seed), leaf = step(q.x, W.x - 2.0 * W.x * ajar); vec3 sky = mix(vec3(0.110, 0.070, 0.270), vec3(0.780, 0.560, 0.720), smoothstep(0.55, -0.55, q.y) * (0.75 + 0.25 * clouds(p / 15.0 + vec2(uTime * 0.12, 0.0)))); vec2 s = floor(p / 8.0); sky += vec3(0.7) * step(0.90, dice(s + seed)) * smoothstep(1.5, 0.5, length(p - (s + 0.5) * 8.0)); vec3 door = mix(vec3(0.130, 0.095, 0.260), vec3(0.235, 0.180, 0.420), value(vec2(p.x / 2.5, p.y / 40.0))) * (1.0 - 0.35 * smoothstep(0.02, 0.008, abs(max(abs(q.x + ajar * W.x) - 0.13, abs(q.y - 0.18) - 0.24)))); door = mix(door, vec3(0.80, 0.66, 0.42), smoothstep(0.045, 0.030, length(q - vec2(W.x - 2.0 * W.x * ajar - 0.09, 0.14))));
        c = mix(c, mix(sky, door, leaf), in_); c = mix(c, vec3(0.500, 0.450, 0.680) * (0.8 + 0.3 * high), frame); n = mix(n, vec2(0.0), in_); glow = in_ * (1.0 - leaf) * 0.16; }
    return Surface(c, n, gloss, glow);
}

Surface wall() { // stone that thins out towards the water
    if (vData.x > 0.5) return Surface(mix(vec3(0.030, 0.024, 0.080), vec3(0.150, 0.120, 0.290), h), away * 0.5, 0.3, 0.0);
    float bite = clouds(vec2(side / 22.0 + seed, h * 1.8)); vec3 c = mix(vec3(0.050, 0.040, 0.120), vec3(0.265, 0.222, 0.430), h * 0.75 + bite * 0.25) * (0.7 + 0.5 * bite); c += vec3(0.200, 0.160, 0.400) * smoothstep(0.25, 0.0, h) * (0.6 + 0.4 * sin(uTime * 1.3 + side / 30.0)); c = mix(c, vec3(0.520, 0.470, 0.700), smoothstep(0.90, 1.0, h) * 0.5);
    return Surface(c, away * 0.75 + (bite - 0.5) * 0.6, 0.3, 0.0);
}
#endif
