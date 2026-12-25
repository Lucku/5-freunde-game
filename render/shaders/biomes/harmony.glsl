// The Harmonic Plains: long plates like the keys of a piano. On every beat a wave
// of light runs over them. Over the edge: strings that swing. Blocks are
// loudspeakers. uMood.z: 1 on the beat, falling to 0.
#define RAGGED 0.0
const vec3 AQUA = vec3(0.420, 0.820, 0.940);
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 20.0, 0.0, 1.0), wall = step(down, 20.0);
    vec3 c = mix(vec3(0.050, 0.075, 0.110), vec3(0.115, 0.165, 0.225), noise(below(0.5) / 700.0 + uTime * 0.004));
    for (float i = 0.0; i < 5.0; i++) { // strings, parallel to the edge
        float swing = (2.0 + 7.0 * uMood.z) * sin(along() * (0.010 + 0.004 * i) + i * 2.0) * sin(uTime * (7.0 + 2.0 * i)), y = down - 30.0 - i * 11.0 - swing; c = mix(c, mix(vec3(0.250, 0.340, 0.420), AQUA, 0.25 + 0.55 * uMood.z), smoothstep(1.7, 0.6, abs(y)) * 0.85);
    }
    float felt = smoothstep(0.62, 0.68, t); vec3 wood = mix(vec3(0.265, 0.300, 0.345), vec3(0.075, 0.092, 0.120), t); wood = mix(wood, vec3(0.240, 0.060, 0.080), felt);
    return Surface(mix(c, wood, wall), wall * edgeward() * 0.7, 0.5 * wall * (1.0 - felt), 0.0);
}

Surface ground() {
    const float KEY = 86.0, ROW = 560.0; float row = floor(world.y / ROW), x = world.x / KEY + row * 3.0, y = world.y - row * ROW, k = floor(x), note = mod(k, 7.0); // white keys
    float u = (x - k) * KEY, own = dice(vec2(k, row)), edge = min(min(u, KEY - u), min(y, ROW - y));
    // The black ones lie over the joints, except after the third and the seventh.
    float j = floor(x + 0.5), after = mod(j, 7.0), has = step(0.5, after) * step(0.5, abs(after - 3.0)), bx = 23.0 - abs(x - j) * KEY, black = min(bx, ROW * 0.60 - y) * has + (has - 1.0) * 50.0, on = smoothstep(-0.8, 0.8, black);
    float id = mix(k, j + 0.5, step(0.0, black)), high = dice(vec2(id, row + 9.0));
    vec3 c = mix(vec3(0.262, 0.302, 0.346), vec3(0.352, 0.390, 0.426), own * 0.45 + rough.a * 0.45); c *= 1.0 - 0.52 * smoothstep(2.6, 1.0, edge); c += 0.030 * smoothstep(2.4, 3.6, edge) * smoothstep(8.0, 4.0, edge);
    c *= 1.0 - 0.32 * smoothstep(10.0, 0.0, max(-black, 0.0)) * has * step(black, 0.0) * step(-12.0, black);
    vec3 dark = mix(vec3(0.135, 0.162, 0.200), vec3(0.185, 0.215, 0.255), high * 0.6 + rough.a * 0.4) + vec3(0.050, 0.055, 0.060) * smoothstep(1.0, 3.0, black) * smoothstep(7.0, 3.0, black); c = mix(c, dark, on);
    // The wave: from the middle of the view outwards, one key after the other.
    float far = length(vec2((id + 0.5 - row * 3.0) * KEY, world.y) - uArena.zw), beat = uMood.z, front = (1.0 - beat) * 1050.0, hit = exp(-abs(far - front) / 105.0) * beat * smoothstep(0.0, 0.15, 1.0 - beat);
    float idle = smoothstep(0.72, 0.90, noise(vec2(id * 0.043 + uTime * 0.045, row * 0.31 + uTime * 0.02))), lit = max(max(hit * (0.35 + 0.65 * high), idle * 0.35), min(flare, 1.0) * 0.9);
    c = mix(c, mix(vec3(0.300, 0.520, 0.600), vec3(0.180, 0.440, 0.560), on), lit * 0.60);
    float rail = smoothstep(17.0, 16.0, min(y, ROW - y)); vec3 bar = vec3(0.185, 0.215, 0.255) * (0.85 + 0.3 * rough.a); float dot_ = smoothstep(3.4, 2.4, length(vec2((fract(world.x / 43.0) - 0.5) * 43.0, min(y, ROW - y) - 7.0)));
    c = mix(c, bar, rail); c = mix(c, mix(vec3(0.27, 0.36, 0.42), AQUA, max(beat * 0.6, idle * 0.5)), rail * dot_); // a rail between the rows
    float kerb = smoothstep(-16.0, -15.0, outside); c = mix(c, vec3(0.215, 0.250, 0.295) * (0.85 + 0.3 * rough.a), kerb); c = mix(c, AQUA * (0.30 + 0.45 * beat), smoothstep(1.8, 0.9, abs(outside + 8.0)) * 0.7);
    vec2 slope = vec2((own - 0.5) * 0.10, 0.0) + vec2((smoothstep(KEY - 6.0, KEY, u) - smoothstep(6.0, 0.0, u)) * 0.45, 0.0) * (1.0 - on) + vec2(sign(x - j), 0.0) * smoothstep(6.0, 0.0, bx) * 0.7 * on + (rough.rg - 0.5) * 0.05;
    return Surface(c, slope * (1.0 - rail), 0.55, lit * 0.06);
}
#else

Surface top() { // cones that move with the beat
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), beat = uMood.z, idle = 0.5 + 0.5 * sin(uTime * 2.4 + seed);
    vec3 c = mix(vec3(0.125, 0.150, 0.185), vec3(0.215, 0.245, 0.285), clouds(p / 26.0 + seed)) * (0.88 + 0.12 * step(0.35, fract((onTop.x + onTop.y) / 5.0)) * step(0.35, fract((onTop.x - onTop.y) / 5.0))); vec2 n = away * rim * 0.6; float gloss = 0.35, glow = 0.0;
    vec2 u = room.x >= room.y ? onTop : onTop.yx, R = room.x >= room.y ? room : room.yx; float count = max(1.0, floor(R.x / R.y + 0.25)), pitch = R.x * 2.0 / count, k = floor((u.x + R.x) / pitch); vec2 f = vec2(u.x + R.x - (k + 0.5) * pitch, u.y);
    float r = length(f), A = small * 0.74, in_ = smoothstep(A, A - 1.2, r), push = max(beat, 0.25 * idle), cone = smoothstep(A * 0.88, A * 0.30, r); vec2 d = f / max(r, 1.0); d = room.x >= room.y ? d : d.yx;
    vec3 inside = mix(vec3(0.045, 0.056, 0.074), vec3(0.150, 0.178, 0.215), smoothstep(A * 0.2, A * 0.86, r)); inside *= 0.86 + 0.14 * sin(r * 1.1); inside = mix(inside, vec3(0.100, 0.122, 0.152), smoothstep(A * 0.86, A * 0.88, r)); // the soft ring that holds it
    float cap = smoothstep(A * 0.33, A * 0.31, r - A * 0.03 * push); inside = mix(inside, mix(vec3(0.200, 0.240, 0.290), vec3(0.420, 0.600, 0.680), push) * (1.15 - 0.6 * r / (A * 0.33)), cap);
    float wave = smoothstep(2.6, 0.8, abs(r - A * (0.34 + 0.52 * (1.0 - beat)))) * beat; inside += AQUA * wave * 0.55; c = mix(c, inside, in_); n = mix(n, mix(d * -0.8 * (1.0 - cap), d * 0.9, cap), in_); gloss = mix(gloss, 0.5, in_);
    float rim_ = smoothstep(2.8, 1.6, abs(r - A)); c = mix(c, mix(vec3(0.360, 0.410, 0.460), AQUA, 0.15 + 0.6 * push), rim_); glow = (wave * 0.35 + rim_ * push * 0.25) * step(r, A + 3.0);
    float screw = smoothstep(3.4, 2.4, length(abs(onTop) - (room - 9.0))); c = mix(c, vec3(0.42, 0.45, 0.48), screw); c += 0.05 * rim;
    return Surface(c, n, gloss, glow);
}

Surface wall() { // an equaliser
    float bar = side / 11.0, k = floor(bar), u = abs(fract(bar) - 0.5), level = 0.22 + 0.58 * value(vec2(k * 0.7 + seed, uTime * 2.2)) * (0.55 + 0.45 * sin(k * 1.3 + seed)) + 0.35 * uMood.z * dice(vec2(k, seed)), cell = step(0.22, fract(h * 9.0)) * step(u, 0.36);
    float on = step(floor(h * 9.0) / 9.0, level) * step(h, 0.90); vec3 c = mix(vec3(0.045, 0.056, 0.075), vec3(0.155, 0.180, 0.215), h); vec3 lamp = mix(vec3(0.120, 0.420, 0.620), vec3(0.560, 0.880, 0.920), h);
    c = mix(c, mix(vec3(0.060, 0.090, 0.120), lamp, on), cell * step(h, 0.90)); c = mix(c, vec3(0.340, 0.385, 0.430), smoothstep(0.90, 0.96, h));
    return Surface(c, away * 0.75, 0.5, cell * on * 0.40);
}
#endif
