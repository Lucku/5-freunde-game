// Zones of the DLC biomes, and what their rules put on the floor.
// Values of a box: –, –, random number. Of a round one: radius of where it
// works, a value (see ZONES in floors.js), random number.

float ring(float r, float at_, float wide) { return smoothstep(wide, 0.0, abs(r - at_)); }
vec2 outward() { vec2 q = abs(p) - half_; return q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)); }
/** Along the edge of a box, for things that sit there in a row. */
float alongside() { vec2 q = abs(p) - half_; return q.x > q.y ? p.y : p.x; }

/** Broken pieces of about `size`, only whole ones that lie inside the box. x: distance to the edge of this one, y: its random number, or 0. */
vec2 stones(float size, float shift) {
    vec2 q = world / size + shift, cell = floor(q), f = q - cell, near = vec2(0.0), at_ = vec2(0.0); float best = 8.0, gap = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(x, y), r = c + 0.15 + 0.7 * dice2(cell + c) - f; float d = dot(r, r); if (d < best) { best = d; near = c; at_ = r; } }
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 c = near + vec2(x, y), r = c + 0.15 + 0.7 * dice2(cell + c) - f, between = r - at_; if (dot(between, between) > 1e-4) gap = min(gap, dot(0.5 * (at_ + r), normalize(between))); }
    vec2 q2 = abs(p + at_ * size) - half_; float inside = -max(q2.x, q2.y);
    return vec2(gap * size, step(size * 0.80, inside) * dice(cell + near + 17.0));
}

Zone rubble() { // a rockfall: pieces of three sizes. One walks slowly here
    float d = box(26.0, 14.0);
    vec2 big = stones(56.0, 3.0), mid = stones(27.0, 9.0), small_ = plates(world / 11.0);
    float isBig = step(0.40, big.y), isMid = step(0.30, mid.y) * (1.0 - isBig);
    vec2 it = isBig > 0.5 ? big : isMid > 0.5 ? mid : vec2(small_.x * 11.0, small_.y);
    float tone = fract(it.y * 7.7), dome = smoothstep(0.0, isBig > 0.5 ? 9.0 : 5.0, it.x);
    vec3 c = mix(vec3(0.200, 0.132, 0.084), vec3(0.440, 0.315, 0.205), tone * 0.6 + fine.a * 0.4) * (0.55 + 0.60 * dome);
    c = mix(vec3(0.085, 0.052, 0.032), c, smoothstep(0.6, 2.2, it.x));
    vec2 tilt = (dice2(vec2(it.y * 91.0, 3.0)) - 0.5) * (1.1 - 0.5 * isBig);
    return Zone(vec4(c, cover(d)), tilt * smoothstep(0.6, 2.5, it.x) + (fine.rg - 0.5) * 0.5, 0.08, 0.0);
}

Zone quicksand() { // it pulls to the middle, so everything in it runs there
    float d = box(70.0, 10.0), r = length(p) / min(half_.x, half_.y), a = atan(p.y, p.x) / 6.28318530718, t = uTime * 0.055;
    float turn = a + 0.35 * log(r + 0.08), wave = sin((log(r + 0.06) * 3.4 + t * 6.0 + 0.35 * noise(vec2(turn * 2.0, 0.3))) * 6.283), grain = noise(vec2(turn * 6.0, log(r + 0.06) * 1.2 + t));
    vec3 c = mix(vec3(0.330, 0.215, 0.105), vec3(0.600, 0.430, 0.235), 0.35 + 0.25 * wave + (grain - 0.5) * 0.9 + (fine.a - 0.5) * 0.35);
    float funnel = smoothstep(0.42, 0.02, r); c *= 1.0 - 0.72 * funnel;
    float wet = smoothstep(-13.0, -2.0, d); c = mix(c, vec3(0.200, 0.125, 0.065), wet * 0.75);
    return Zone(vec4(c, cover(d)), -normalize(p + 1e-3) * (0.18 + 0.7 * funnel * smoothstep(0.02, 0.1, r)) + normalize(p + 1e-3) * wave * 0.22 * (1.0 - funnel) + (fine.rg - 0.5) * 0.4, 0.12, 0.0);
}

Zone thundercloud() { // a cloud that lies on the plates and spits
    float d = box(64.0, 0.0); vec2 swirl = (texture(uNoise, world / 420.0 + uTime * 0.006).rg - 0.5) * 90.0;
    float a = noise((world + swirl) / 260.0 + uTime * vec2(0.010, 0.006)), b = noise((world.yx - swirl) / 105.0 - uTime * 0.014), puff = a * 0.62 + b * 0.38;
    d += (b - 0.35) * 16.0; d = max(d, box(64.0, 0.0));
    vec3 c = mix(vec3(0.052, 0.058, 0.110), vec3(0.330, 0.360, 0.500), smoothstep(0.30, 0.72, puff));
    vec2 n = (texture(uNoise, (world + swirl) / 260.0 + uTime * vec2(0.010, 0.006)).rg - 0.5) * 1.5;
    // Threads of lightning, each of them only for a moment.
    float beat = floor(uTime * 5.0), arc = abs(noise(world / 230.0 + dice2(vec2(beat, 7.0)) * 9.0) - 0.5), where_ = smoothstep(0.60, 0.72, noise(world / 640.0 + dice2(vec2(beat, 3.0)) * 5.0));
    float thread = smoothstep(0.016, 0.0, arc) * where_ * (1.0 - 0.7 * fract(uTime * 5.0)), hem = smoothstep(-9.0, -3.0, d) * smoothstep(0.5, -2.0, d);
    float charge = 0.35 + 0.65 * smoothstep(0.45, 0.70, noise(vec2(alongside() / 260.0 + uTime * 0.35, vData.w)));
    c += vec3(0.80, 0.86, 1.10) * thread + vec3(0.92, 0.80, 0.30) * hem * charge * 0.85;
    return Zone(vec4(c, cover(d) * 0.97), n, 0.0, thread * 0.8 + hem * charge * 0.45);
}

Zone fault() { // a field of the picture that is drawn wrong. It keeps still: no flicker
    float d = box(0.0, 0.0); vec2 row = vec2(3.0, floor(world.y / 18.0)); float shift = (dice(row + floor(uTime * 0.8 + dice(row) * 4.0)) - 0.5) * 90.0;
    vec2 cell = floor(vec2(world.x + shift, world.y) / vec2(27.0, 18.0)); float own = dice(cell + 0.5), late = dice(cell + floor(uTime * 0.5 + own * 6.0) * 1.3);
    vec3 c = mix(vec3(0.012, 0.034, 0.045), vec3(0.055, 0.135, 0.160), late);
    c = mix(c, vec3(0.050, 0.420, 0.500), step(0.86, late) * 0.75); c = mix(c, vec3(0.400, 0.050, 0.270), step(0.965, late) * 0.85); c = mix(c, vec3(0.36, 0.42, 0.44), step(0.992, own));
    c *= 0.80 + 0.20 * step(0.35, fract(world.y / 6.0));
    float torn = step(-10.0 - 26.0 * step(0.5, dice(vec2(floor(alongside() / 18.0), vData.w * 40.0))), d), hem = smoothstep(-3.4, -2.2, d);
    c = mix(c, c + vec3(0.02, 0.16, 0.19), torn * 0.6); c = mix(c, vec3(0.10, 0.80, 0.92), hem);
    return Zone(vec4(c, cover(d)), vec2(0.0), 0.5, hem * 0.4 + step(0.965, late) * 0.25);
}

Zone updraft() { // the wind blows up through a grille: one is faster here
    float d = box(34.0, 0.0), e = -d, r = length(p), a = atan(p.y, p.x) / 6.28318530718, R = min(half_.x, half_.y);
    vec3 c = mix(vec3(0.090, 0.215, 0.270), vec3(0.180, 0.370, 0.430), noise(vec2(a * 2.0 + r / 900.0 - uTime * 0.05, r / 700.0)));
    // Rings that widen as they rise, and streaks that whirl.
    float rise = fract(r / 74.0 - uTime * 0.55), puffs = smoothstep(0.55, 1.0, rise) * smoothstep(0.30, 0.62, noise(vec2(a * 4.0 + uTime * 0.10, floor(r / 74.0 - uTime * 0.55) * 0.37)));
    float streak = smoothstep(0.62, 0.80, noise(vec2(a * 5.0 - r / 420.0 + uTime * 0.16, r / 1500.0 - uTime * 0.20)));
    c += vec3(0.330, 0.480, 0.500) * (puffs * 0.45 + streak * 0.55) * smoothstep(14.0, 30.0, e);
    float bar = smoothstep(0.36, 0.42, abs(fract(world.x / 31.0) - 0.5)) + smoothstep(0.36, 0.42, abs(fract(world.y / 31.0) - 0.5));
    c = mix(c, vec3(0.360, 0.420, 0.430), min(bar, 1.0) * 0.30);
    float frame = smoothstep(15.0, 14.0, e), line = smoothstep(2.0, 1.0, abs(e - 7.5)); vec2 n = outward() * (e / 7.5 - 1.0) * -0.5 * frame;
    c = mix(c, vec3(0.450, 0.480, 0.500) * (0.85 + 0.25 * fine.a), frame); c = mix(c, vec3(0.640, 0.470, 0.200), line);
    c *= 1.0 - 0.45 * smoothstep(5.0, 0.0, abs(e - 17.0)) * (1.0 - frame);
    return Zone(vec4(c, cover(d)), n + (texture(uNoise, vec2(a * 3.0, r / 300.0 - uTime * 0.2)).rg - 0.5) * 0.3 * (1.0 - frame), mix(0.35, 0.75, line), 0.0);
}

float suit(vec2 q, float which) { // heart, spade, diamond, club in a square of ±1. Negative inside
    if (which > 1.5 && which < 2.5) return (abs(q.x) * 1.25 + abs(q.y)) - 0.85;
    if (which > 2.5) { float three = min(length(q - vec2(0.0, -0.40)), length(vec2(abs(q.x) - 0.42, q.y - 0.18))) - 0.38; return min(three, max(abs(q.x) - 0.07 - max(q.y, 0.0) * 0.18, abs(q.y - 0.45) - 0.40)); }
    float up = which < 0.5 ? 1.0 : -1.0, foot = which < 0.5 ? 9.0 : max(abs(q.x) - 0.06 - max(q.y, 0.0) * 0.20, abs(q.y - 0.50) - 0.38);
    q.y = q.y * up + (which < 0.5 ? 0.05 : 0.18); q.x = abs(q.x);
    float lobes = length(q - vec2(0.36, -0.28)) - 0.42, tip = max(dot(q - vec2(0.0, 0.78), vec2(0.78, 0.62)), -q.y - 0.10);
    return min(min(lobes, tip), foot);
}

Zone table() { // the only place in the Casino where the floor stays: a table with felt
    float d = box(40.0, 0.0), e = -d;
    vec3 c = mix(vec3(0.028, 0.150, 0.092), vec3(0.055, 0.235, 0.150), fine.a * 0.55 + rough.a * 0.45);
    float line = smoothstep(1.6, 0.8, abs(e - 52.0)) + smoothstep(1.6, 0.8, abs(length(p) - 96.0)) + smoothstep(1.4, 0.6, abs(length(p) - 86.0));
    c = mix(c, vec3(0.470, 0.420, 0.250), min(line, 1.0) * 0.65);
    vec2 q = abs(p) - (half_ - 92.0), s = p; float k = (p.x > 0.0 ? 1.0 : 0.0) + (p.y > 0.0 ? 2.0 : 0.0);
    float mark = smoothstep(0.03, -0.03, suit(vec2(q.x * sign(p.x), q.y * sign(p.y)) / 25.0, k)); c = mix(c, vec3(0.440, 0.390, 0.230), mark * 0.60);
    float wood = smoothstep(27.0, 26.0, e), gold = smoothstep(2.2, 1.2, abs(e - 28.0)) + smoothstep(2.4, 1.4, abs(e - 4.0));
    c = mix(c, mix(vec3(0.130, 0.050, 0.040), vec3(0.300, 0.130, 0.085), noise(vec2(alongside() / 300.0, e / 40.0))), wood); c = mix(c, vec3(0.720, 0.520, 0.200), min(gold, 1.0));
    c *= 1.0 - 0.45 * smoothstep(12.0, 0.0, e - 30.0) * (1.0 - wood);
    vec2 n = outward() * ((e < 28.0 ? (13.0 - e) / 15.0 : 0.0) * 0.7) * wood + (fine.rg - 0.5) * 0.18 * (1.0 - wood);
    return Zone(vec4(c, cover(d)), n, mix(0.05, 0.9, wood), 0.0);
}

Zone hole() { // y: 1 = the tile is falling, 2 = nothing is left; z: how far it is down
    vec2 q = abs(p); float e = half_.x - max(q.x, q.y), fallen = vData.z;
    vec2 deep = mix(world, uArena.zw, 0.35); float depth = clamp(e / 26.0, 0.0, 1.0);
    vec3 c = mix(vec3(0.190, 0.050, 0.170), vec3(0.014, 0.004, 0.030), smoothstep(0.0, 1.0, depth));
    vec2 star = floor(deep / 17.0); c += vec3(0.75, 0.35, 0.85) * step(0.93, dice(star)) * smoothstep(1.8, 0.4, length(deep - (star + 0.2 + 0.6 * dice2(star + 5.0)) * 17.0)) * depth;
    float hem = smoothstep(4.0, 2.6, e), pulse = 0.75 + 0.25 * sin(uTime * 3.0);     // it hurts: the colour of danger
    c = mix(c, vec3(1.0, 0.30, 0.10), hem * pulse); c += vec3(0.30, 0.055, 0.020) * exp(-e / 9.0) * pulse;
    float on = 0.0; vec2 n = vec2(0.0);
    if (vData.y < 1.5) { // the tile itself, turning as it falls
        float k = 1.0 - 0.85 * fallen, a = fallen * 0.6 * (vData.w > 0.5 ? 1.0 : -1.0); vec2 u = mat2(cos(a), sin(a), -sin(a), cos(a)) * p / k; float f = half_.x - max(abs(u.x), abs(u.y));
        on = smoothstep(0.0, 1.5, f); vec3 tile = mix(vec3(0.150, 0.040, 0.140), vec3(0.300, 0.085, 0.260), step(0.5, vData.w)) * (1.0 - 0.75 * fallen); tile = mix(tile, vec3(0.80, 0.24, 0.62) * (1.0 - fallen), smoothstep(6.0, 4.0, f));
        c = mix(c, tile, on);
    }
    return Zone(vec4(c, 1.0), n, 0.3 * on, hem * pulse * (1.0 - on) * 0.6);
}

Zone rift() { // time runs slower here: rings of a clock, out of step
    float d = box(18.0, 0.0), e = -d, r = length(p), a = atan(p.y, p.x) / 6.28318530718, R = min(half_.x, half_.y);
    float slow = uTime * 0.03, swirl = noise(vec2(a * 2.0 + slow, r / 420.0 - slow)) * 0.6 + noise(vec2(a * 5.0 - slow * 2.0, r / 200.0)) * 0.4;
    vec3 c = mix(vec3(0.056, 0.036, 0.112), vec3(0.215, 0.152, 0.350), smoothstep(0.32, 0.70, swirl));
    float light_ = 0.0;
    for (float i = 0.0; i < 3.0; i++) {
        float at_ = R * (0.34 + 0.25 * i), turn = a + uTime * (i == 1.0 ? -0.018 : 0.011) * (1.0 + i * 0.4), n = 12.0 * (1.0 + i);
        float tick = smoothstep(0.42, 0.46, abs(fract(turn * n) - 0.5)), long_ = step(0.5, fract(floor(turn * n + 0.5) / 3.0 + 0.34));
        light_ = max(light_, max(ring(r, at_, 1.7) * 0.75, tick * step(abs(r - at_ + 6.0), mix(4.0, 7.0, long_))));
    }
    vec2 q = p; for (float i = 0.0; i < 2.0; i++) { float t = -uTime * (i > 0.5 ? 0.21 : 0.035) - 1.57; vec2 w = vec2(cos(t), sin(t)); float l = dot(q, w), s = abs(dot(q, vec2(-w.y, w.x))); light_ = max(light_, smoothstep(2.6, 1.2, s) * step(0.0, l) * step(l, R * (i > 0.5 ? 0.62 : 0.42))); }
    c = mix(c, vec3(0.700, 0.560, 0.900), light_ * 0.55);
    float hem = smoothstep(9.0, 7.6, e), notch = smoothstep(0.30, 0.36, abs(fract(alongside() / 25.0 + 0.5) - 0.5)); // brass, with a scale
    c = mix(c, mix(vec3(0.330, 0.230, 0.110), vec3(0.640, 0.470, 0.230), 0.35 + 0.4 * fine.a + 0.25 * notch), hem);
    c += vec3(0.150, 0.090, 0.300) * exp(-max(e - 8.0, 0.0) / 8.0) * (1.0 - hem);
    return Zone(vec4(c, cover(d)), outward() * hem * (0.5 - e / 9.0) + (rough.rg - 0.5) * 0.2, mix(0.5, 0.8, hem), light_ * 0.20 * (1.0 - hem));
}

float heartShape(vec2 q) { // of about ±1. Negative inside
    q.y = -q.y + 0.28; q.x = abs(q.x);
    if (q.y + q.x > 1.0) return length(q - vec2(0.25, 0.75)) - 0.35355;
    return sqrt(min(dot(q - vec2(0.0, 1.0), q - vec2(0.0, 1.0)), dot(q - 0.5 * max(q.x + q.y, 0.0), q - 0.5 * max(q.x + q.y, 0.0)))) * sign(q.x - q.y);
}

Zone nexus() { // a heart of light that beats under rose glass
    float d = box(30.0, 0.0), e = -d, t = fract(uTime * 0.85), beat = exp(-t * 7.0) + 0.6 * exp(-abs(t - 0.22) * 16.0), R = min(half_.x, half_.y);
    vec2 facet = plates(world / 58.0 + 5.0); vec3 c = mix(vec3(0.215, 0.075, 0.130), vec3(0.400, 0.170, 0.255), facet.y * 0.55 + rough.a * 0.45);
    float s = heartShape(p / (R * (0.62 + 0.05 * beat))) * R * 0.62, wave = 0.0;
    for (float i = 0.0; i < 3.0; i++) { float far = fract(uTime * 0.28 + i / 3.0); wave += smoothstep(4.0, 0.0, abs(s - far * R * 0.85)) * (1.0 - far) * step(0.0, s); }
    float in_ = smoothstep(1.5, -1.5, s);
    c = mix(c, vec3(0.700, 0.330, 0.440), in_ * (0.55 + 0.30 * beat)); c += vec3(0.42, 0.14, 0.20) * (smoothstep(2.4, 1.0, abs(s)) + wave * 0.55);
    c *= 1.0 - 0.35 * smoothstep(0.045, 0.012, facet.x) * (1.0 - in_ * 0.6);
    float hem = smoothstep(8.0, 6.8, e); c = mix(c, vec3(0.620, 0.500, 0.510) * (0.8 + 0.4 * fine.a), hem);
    return Zone(vec4(c, cover(d)), (dice2(vec2(facet.y * 91.0, 3.0)) - 0.5) * 0.35 * (1.0 - hem) + outward() * hem * (0.5 - e / 8.0), 0.85, in_ * (0.10 + 0.25 * beat));
}

Zone smoke() { // thick smoke on the ground: enemies are slower in it
    float d = box(70.0, 0.0); vec2 drift_ = (texture(uNoise, world / 520.0 + uTime * 0.005).rg - 0.5) * 120.0;
    float a = noise((world + drift_) / 330.0 + uTime * vec2(0.012, -0.004)), b = noise((world.yx - drift_) / 130.0 + uTime * vec2(-0.010, 0.013)), puff = a * 0.6 + b * 0.4;
    float ragged = max(d + (b - 0.30) * 26.0, d); vec2 n = (texture(uNoise, (world + drift_) / 330.0 + uTime * vec2(0.012, -0.004)).rg - 0.5) * 1.1 + (texture(uNoise, (world.yx - drift_) / 130.0 + uTime * vec2(-0.010, 0.013)).gr - 0.5) * 0.5;
    vec3 c = mix(vec3(0.115, 0.108, 0.092), vec3(0.385, 0.365, 0.305), smoothstep(0.28, 0.72, puff));
    c = mix(c, vec3(0.460, 0.410, 0.290), smoothstep(-34.0, -4.0, ragged) * 0.45);
    return Zone(vec4(c, smoothstep(0.0, -12.0, ragged) * mix(0.93, 0.78, smoothstep(0.45, 0.70, puff))), n, 0.0, 0.0);
}

Zone shaft() { // light from a high window: it heals. z: how bright it flares
    float R = vData.y, r = length(p), a = atan(p.y, p.x) / 6.28318530718, k = vData.z;
    float rays = noise(vec2(a * 4.0 + uTime * 0.006, 0.2)) * 0.6 + noise(vec2(a * 9.0 - uTime * 0.01, 0.7)) * 0.4, in_ = smoothstep(R, R - 2.0, r);
    float even = 0.30 + 0.18 * rays + 0.07 * smoothstep(R, 0.0, r) + 0.45 * k;
    float rose = max(ring(r, R * 0.62, 1.6), ring(r, R * 0.30, 1.6)), petal = abs(fract(a * 8.0) - 0.5); rose = max(rose, smoothstep(0.045, 0.020, petal * r / R) * step(R * 0.30, r) * step(r, R * 0.62) * step(petal, 0.4));
    vec3 c = vec3(1.0, 0.80, 0.42) * (even + 0.10 * rose);
    float hem = ring(r, R - 2.5, 2.6); c = mix(c, vec3(1.0, 0.88, 0.55), hem * 0.8);
    float halo = exp(-max(r - R, 0.0) / 9.0) * smoothstep(R + 24.0, R + 8.0, r);
    return Zone(vec4(c, max(in_ * (0.50 + 0.30 * k), halo * 0.22)), (rough.rg - 0.5) * 0.1, 0.35, in_ * (0.08 + 0.12 * hem + 0.4 * k));
}

Zone briar() { // roses that make enemies bleed. The radius grows while they pulse (z)
    float R = vData.y, r = length(p), a = atan(p.y, p.x) / 6.28318530718, t = uTime * 0.02;
    float in_ = smoothstep(R + 0.5, R - 1.5, r); vec3 c = mix(vec3(0.034, 0.052, 0.030), vec3(0.115, 0.158, 0.078), rough.a * 0.5 + fine.a * 0.5); vec2 n = (fine.rg - 0.5) * 0.8;
    // Stems, wound around each other, with thorns.
    for (float i = 0.0; i < 3.0; i++) {
        float at_ = R - 9.0 - i * 13.0 + 7.0 * sin(a * 6.283 * (5.0 + i) + i * 2.0 + t), s = r - at_, wide = 4.2 - i * 0.7, on = smoothstep(wide, wide - 1.2, abs(s));
        float thorn = abs(fract(a * (22.0 - i * 4.0) + i * 0.3) - 0.5) * 6.283 * r / (22.0 - i * 4.0), spike = smoothstep(1.0, 0.0, thorn - (8.0 - abs(s)) * 0.42) * step(abs(s), 8.0);
        c = mix(c, vec3(0.300, 0.105, 0.062), spike * (1.0 - on)); c = mix(c, mix(vec3(0.075, 0.110, 0.045), vec3(0.200, 0.270, 0.105), 0.5 - s / wide * 0.5), on); n = mix(n, p / r * s / wide * 0.8, on);
    }
    // Blossoms.
    vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * p / 44.0, cell = floor(q), f = q - cell - 0.5 - 0.35 * (dice2(cell + vData.w * 9.0) - 0.5); float own = dice(cell + 7.0), open = 0.24 + 0.16 * own + 0.07 * vData.z, far = length(f), b = atan(f.y, f.x);
    float edge = open * (0.80 + 0.20 * abs(sin(b * 2.5 + own * 6.0))), rose = smoothstep(edge, edge - 0.05, far) * step(0.35, own) * step(length((cell + 0.5) * 44.0), R - 38.0), fold = sin((far / open * 2.6 + b / 6.283 * 2.0) * 6.283);
    c = mix(c, mix(vec3(0.330, 0.085, 0.165), vec3(0.690, 0.330, 0.430), 0.5 + 0.35 * fold + 0.15 * vData.z), rose); n = mix(n, normalize(f + 1e-3) * (0.25 + 0.45 * fold), rose);
    float hem = ring(r, R - 1.8, 2.4); c = mix(c, vec3(0.600, 0.330, 0.420), hem * 0.8); c += vec3(0.060, 0.025, 0.040) * vData.z * in_;
    return Zone(vec4(c, in_), n, 0.25, hem * (0.06 + 0.20 * vData.z) + vData.z * rose * 0.12);
}

Zone pocket() { // a dream one can fall into: enemies come out elsewhere. z: 0 = about to move
    float R = vData.y * (0.80 + 0.20 * vData.z), r = length(p), far = r / R, a = atan(p.y, p.x) / 6.28318530718, turn = a + 0.32 * log(far + 0.10) - uTime * 0.05;
    float arm = noise(vec2(turn * 3.0, far * 0.5 - uTime * 0.03)) * 0.6 + noise(vec2(turn * 6.0 + 0.4, far * 0.9 + uTime * 0.02)) * 0.4, in_ = smoothstep(R, R - 2.0, r);
    vec3 c = mix(vec3(0.090, 0.050, 0.250), vec3(0.620, 0.420, 0.860), smoothstep(0.34, 0.70, arm)); c = mix(c, vec3(0.900, 0.560, 0.780), smoothstep(0.55, 0.75, noise(vec2(turn * 4.0 + 0.7, far * 0.4))) * 0.55);
    c = mix(c, vec3(0.022, 0.014, 0.075), smoothstep(0.40, 0.05, far) * 0.9);
    vec2 star = floor(p / 15.0); c += vec3(0.8, 0.75, 1.0) * step(0.90, dice(star + vData.w * 30.0)) * smoothstep(1.8, 0.4, length(p - (star + 0.25 + 0.5 * dice2(star)) * 15.0));
    float hem = max(ring(r, R - 2.5, 2.4), 0.55 * ring(r, R - 11.0 - 3.0 * sin(a * 37.7 + uTime), 2.0)); c = mix(c, vec3(0.880, 0.800, 1.000), hem * 0.85);
    return Zone(vec4(c, in_), (texture(uNoise, vec2(turn * 3.0, far * 0.5)).rg - 0.5) * 0.4, 0.7, hem * 0.35 + 0.12 * arm * in_);
}

Zone sanctuary() { // y: radius, z: how far it is there. It heals the hero of the Temple
    float R = vData.y, r = length(p), a = atan(p.y, p.x) / 6.28318530718 + uTime * 0.012, k = vData.z, in_ = smoothstep(R, R - 1.5, r);
    float star = R * 0.70 * cos(0.3927) / cos(mod(a * 6.28318530718, 0.7854) - 0.3927), other = R * 0.52 * cos(0.3927) / cos(mod(a * 6.28318530718 + 0.3927, 0.7854) - 0.3927);
    float gold = max(max(ring(r, R - 3.0, 3.0), ring(r, R * 0.80, 1.5)), max(ring(r, star, 1.7), ring(r, other, 1.4)));
    gold = max(gold, smoothstep(2.4, 1.4, length(vec2((fract(a * 24.0) - 0.5) * 6.283 * R / 24.0, r - R * 0.90))));
    float breath = 0.75 + 0.25 * sin(uTime * 1.6);
    vec3 c = mix(vec3(0.330, 0.200, 0.075), vec3(1.0, 0.78, 0.36), gold * breath);
    return Zone(vec4(c, k * in_ * mix(0.34 + 0.16 * smoothstep(R, 0.0, r), 0.95, gold)), vec2(0.0), 0.7, k * gold * breath * 0.35);
}

Zone motherRose() { // the Mother Rose, near the edge: she opens slowly, and closes again. Only to look at
    float R = vData.y, r = length(p), a = atan(p.y, p.x) / 6.28318530718, open = 0.62 + 0.38 * smoothstep(-0.4, 0.6, sin(uTime * 0.22)), on = 0.0;
    vec3 c = vec3(0.0); vec2 n = vec2(0.0);
    for (float i = 0.0; i < 5.0; i++) { // petals, the outer ones first
        float size = R * (1.0 - i * 0.17) * mix(open, 1.0, i * 0.2), count = 7.0 - i, u = (fract((a + i * 0.137) * count) - 0.5) * 2.0, edge = size * (0.80 + 0.20 * sqrt(max(1.0 - u * u, 0.0)));
        float in_ = smoothstep(edge, edge - 1.6, r), lit = smoothstep(edge * 0.35, edge, r);
        vec3 petal = mix(vec3(0.075, 0.016, 0.032), vec3(0.330, 0.072, 0.120), lit * (0.75 + 0.25 * noise(vec2(a * 3.0 + i * 0.3, r / 300.0)))) * (1.0 - 0.45 * smoothstep(0.80, 1.0, abs(u)));
        c = mix(c, petal + vec3(0.110, 0.040, 0.055) * smoothstep(5.0, 1.0, edge - r), in_); n = mix(n, p / max(r, 1.0) * (0.75 - lit) + vec2(-p.y, p.x) / max(r, 1.0) * u * 0.4, in_); on = max(on, in_);
    }
    float heart_ = smoothstep(R * 0.13, R * 0.11, r); c = mix(c, vec3(0.560, 0.330, 0.110) * (0.7 + 0.6 * dice(floor(p / 3.0))), heart_ * open);
    return Zone(vec4(c, on), n, 0.35, 0.0);
}

Zone zoneOf(int kind) {
    if (kind == 0) return rubble();
    if (kind == 1) return quicksand();
    if (kind == 2) return thundercloud();
    if (kind == 3) return fault();
    if (kind == 4) return updraft();
    if (kind == 5) return table();
    if (kind == 6) return rift();
    if (kind == 7) return nexus();
    if (kind == 8) return smoke();
    if (kind == 9) return shaft();
    if (kind == 10) return briar();
    if (kind == 11) return pocket();
    if (kind == 12) return sanctuary();
    if (kind == 13) return hole();
    return motherRose();
}
