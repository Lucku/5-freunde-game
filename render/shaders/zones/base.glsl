// Zones of the base game, and what the wind has blown against a wall.
// Values: –, how much of it is used up, random number.
//#include lava

Zone lavaPool() {
    float d = box(30.0, 9.0), shore = smoothstep(-3.5, -1.0, d);
    vec4 c = pool(world, smoothstep(-22.0, -5.0, d));
    return Zone(vec4(mix(c.rgb, vec3(0.085, 0.06, 0.065), shore), cover(d)), vec2(0.0), 0.0, c.a * (1.0 - shore));
}

Zone clearIce() { // swept by the wind: black and smooth, one sees far down
    float d = box(46.0, 10.0);
    vec2 deep = mix(world, uArena.zw, 0.12), deeper = mix(world, uArena.zw, 0.28);
    vec3 c = mix(vec3(0.018, 0.075, 0.130), vec3(0.050, 0.185, 0.275), noise(deeper / 560.0));
    float far = smoothstep(0.045, 0.0, abs(noise(deeper / 420.0) - 0.5)), near = smoothstep(0.022, 0.0, abs(noise(deep.yx / 360.0 + 0.4) - 0.5));
    c += vec3(0.045, 0.100, 0.125) * far + vec3(0.13, 0.22, 0.26) * near;
    vec2 cell = floor(deep / 24.0); float air = dice(cell);
    c += vec3(0.16, 0.25, 0.29) * step(0.86, air) * smoothstep(0.30, 0.12, abs(length(deep - (cell + 0.5) * 24.0) / (3.0 + 6.0 * fract(air * 37.0)) - 0.8)); // bubbles, frozen on their way up
    float scratch = smoothstep(0.70, 0.80, noise(vec2(dot(world, vec2(0.8, 0.6)) / 900.0, dot(world, vec2(-0.6, 0.8)) / 9.0)));
    c += vec3(0.10, 0.13, 0.15) * scratch * 0.6;
    float sheen = noise(vec2(dot(world - uArena.zw * 0.55, vec2(0.0031, 0.0019)), 0.3));
    c += vec3(0.10, 0.17, 0.21) * smoothstep(0.50, 0.75, sheen);                    // the sky stands in it
    float frost = smoothstep(-21.0, -3.0, d + (fine.a - 0.5) * 24.0);
    c = mix(c, vec3(0.44, 0.58, 0.69), frost * 0.85);
    return Zone(vec4(c, cover(d)), (rough.rg - 0.5) * 0.06 + (fine.rg - 0.5) * frost * 0.8, mix(0.97, 0.3, frost), 0.0);
}

Zone mud() {
    float d = box(44.0, 12.0);
    vec4 slow = texture(uNoise, world / 340.0 + uTime * vec2(0.0016, 0.0011)), swirl = texture(uNoise, (world + (slow.rg - 0.5) * 120.0) / 170.0);
    vec3 c = mix(vec3(0.075, 0.052, 0.030), vec3(0.205, 0.148, 0.088), slow.a * 0.45 + swirl.a * 0.65 - 0.08);
    vec2 n = (swirl.rg - 0.5) * 1.0 + (rough.rg - 0.5) * 0.4;
    // Bubbles come up, swell and burst.
    vec2 cell = floor(world / 62.0), q = world - (cell + 0.25 + 0.5 * dice2(cell)) * 62.0;
    float own = dice(cell + 3.0), t = fract(uTime * (0.10 + 0.10 * own) + own * 7.0), size = 9.0 * (0.5 + own) * smoothstep(0.55, 0.92, t), r = length(q), on = smoothstep(size, size - 1.5, r) * step(t, 0.93) * step(1.0, size);
    c = mix(c, vec3(0.26, 0.195, 0.120), on * 0.7); n = mix(n, q / max(size, 1.0) * 0.8, on);
    float after = (t - 0.93) / 0.07, wave = smoothstep(2.6, 0.0, abs(r - 8.0 - 22.0 * after)) * step(0.0, after) * (1.0 - after);
    c += vec3(0.10, 0.08, 0.05) * wave; n += q / max(r, 1.0) * wave * 0.6;
    float bank = smoothstep(-19.0, -5.0, d + (fine.a - 0.5) * 9.0);                  // squeezed out and dried at the edge
    c = mix(c, vec3(0.225, 0.172, 0.108) * (0.65 + 0.6 * fine.a), bank * 0.85);
    return Zone(vec4(c, cover(d)), mix(n, (fine.rg - 0.5) * 1.3, bank), mix(0.88, 0.1, bank), 0.0);
}

Zone current() { // deep water that runs along its longer side
    float d = box(20.0, 12.0), run = half_.x >= half_.y ? 1.0 : 0.0;
    vec2 way = vec2(run, 1.0 - run); float s = dot(world, way), q = dot(world, way.yx);
    float drift = uTime * 0.11, wide = noise(vec2(s / 900.0 - drift * 0.35, q / 210.0)), thread = noise(vec2(s / 2100.0 - drift * 0.25, q / 260.0)), quick = noise(vec2(s / 830.0 - drift * 0.53, q / 190.0 + 0.4));
    vec3 c = mix(vec3(0.010, 0.075, 0.150), vec3(0.028, 0.190, 0.275), wide);
    float shallow = smoothstep(-70.0, -8.0, d);
    c = mix(c, vec3(0.060, 0.300, 0.350), shallow * 0.7);
    c += vec3(0.10, 0.22, 0.24) * smoothstep(0.60, 0.80, thread) * 0.8;
    float foam = smoothstep(0.50, 0.66, smoothstep(-24.0, -4.0, d) * 0.62 + (quick - 0.5) * 0.95 + (thread - 0.5) * 0.4) * smoothstep(-44.0, -14.0, d);
    c = mix(c, vec3(0.70, 0.86, 0.88), foam * 0.80);
    vec4 a = texture(uNoise, vec2(s / 150.0 - drift * 3.0, q / 95.0)), b = texture(uNoise, vec2(s / 71.0 - drift * 4.4, q / 60.0 + 0.3));
    vec2 n = (a.rg - 0.5) * 0.75 + (b.rg - 0.5) * 0.45;
    return Zone(vec4(c, cover(d)), run > 0.5 ? n : n.yx, mix(0.95, 0.2, foam), 0.0);
}

Zone magnet() { // a coil, set into the floor; the field runs inwards
    float d = box(10.0, 0.0), e = -d;                                               // no ragged edge: it is made
    vec2 q = abs(p) - half_; vec2 out_ = q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    float side = q.x > q.y ? p.y : p.x, turn = fract(e / 8.0) - 0.5, own = dice(vec2(floor(e / 8.0), 4.0));
    vec3 iron = mix(vec3(0.085, 0.080, 0.098), vec3(0.165, 0.155, 0.185), rough.a * 0.5 + fine.a * 0.5);
    vec3 copper = mix(vec3(0.240, 0.115, 0.050), vec3(0.560, 0.310, 0.150), own * 0.35 + 0.65 * smoothstep(0.5, 0.0, abs(turn)));
    float winding = smoothstep(15.0, 16.0, e) * smoothstep(64.0, 63.0, e), band = smoothstep(15.0, 14.0, abs(abs(side) - 58.0)) * winding;
    vec3 c = mix(iron, copper, winding);
    vec2 n = out_ * turn * 1.5 * winding * (1.0 - band);
    c = mix(c, vec3(0.120, 0.115, 0.135), band * 0.95);
    float frame = smoothstep(14.0, 13.0, e); vec2 bolt = vec2((fract(side / 40.0) - 0.5) * 40.0, e - 7.0);
    c = mix(c, vec3(0.200, 0.200, 0.225) * (0.75 + 0.4 * fine.a), frame); c = mix(c, vec3(0.34, 0.34, 0.37), smoothstep(3.4, 2.6, length(bolt)) * frame);
    n += out_ * frame * smoothstep(3.0, 0.0, e) * 0.5;
    c *= 1.0 - 0.6 * smoothstep(1.4, 0.4, min(abs(e - 14.5), abs(e - 64.0)));
    // The field: waves that run to the middle, stronger the nearer they are.
    float in_ = smoothstep(62.0, 68.0, e), r = length(p / half_) * min(half_.x, half_.y), a = atan(p.y, p.x);
    float wave = smoothstep(0.55, 1.0, sin(r / 11.0 + uTime * 5.0 + 1.2 * noise(vec2(a * 0.32, r / 300.0)))), thin = 0.35 + 0.65 * noise(vec2(a * 0.955, r / 170.0 + uTime * 0.18));
    float pull = in_ * wave * thin * (0.35 + 0.65 * exp(-r / 90.0));
    float pole = smoothstep(27.0, 25.5, r), core = exp(-max(r - 26.0, 0.0) / 24.0) * in_;
    c = mix(c, mix(vec3(0.22, 0.21, 0.26), vec3(0.42, 0.40, 0.50), smoothstep(22.0, 0.0, r)), pole);
    c += vec3(0.46, 0.20, 0.72) * (pull * 0.75 + core * 0.35 * (1.0 - pole));
    n += normalize(p + 1e-3) * pole * smoothstep(14.0, 26.0, r) * 0.7;
    return Zone(vec4(c, cover(d)), n, 0.65, max(pull * 0.45, core * 0.25 * (1.0 - pole)));
}

Zone darkEnergy() { // a slow whirl; it fades as it is used up
    float d = box(54.0, 14.0), left = 1.0 - vData.z, r = length(p) / min(half_.x, half_.y), a = atan(p.y, p.x) / 6.28318530718;
    float turn = log(r + 0.12) * 0.42 - uTime * 0.045, first = noise(vec2(a * 2.0 + turn * 2.0, r * 0.35 - uTime * 0.02)), second = noise(vec2(a * 3.0 + turn * 3.0 + 0.5, r * 0.6 + uTime * 0.03));
    float arm = smoothstep(0.40, 0.74, first * 0.6 + second * 0.4), thread = smoothstep(0.045, 0.0, abs(second - 0.52));
    vec3 c = mix(vec3(0.022, 0.006, 0.045), vec3(0.300, 0.090, 0.520), arm) + vec3(0.42, 0.26, 0.62) * thread * (0.25 + 0.75 * arm);
    c = mix(c, vec3(0.004, 0.0, 0.010), smoothstep(0.30, 0.06, r));                 // the middle is empty
    float edge = smoothstep(-22.0, -3.0, d) * smoothstep(0.5, -2.0, d);
    c += vec3(0.55, 0.28, 0.90) * edge * (0.35 + 0.65 * second);
    c = mix(vec3(dot(c, vec3(0.33))) * 0.5, c, 0.25 + 0.75 * left);
    return Zone(vec4(c, cover(d)), (texture(uNoise, vec2(a * 2.0 + turn, r * 0.4)).rg - 0.5) * 0.4, 0.5, (0.15 + 0.5 * arm + 0.5 * edge) * left);
}

Zone drift() { // blown against a wall: snow (y = 1) or sand. The wall is on its right, or on its left if w = 1
    float x = (p.x / half_.x) * (vData.w > 0.5 ? -1.0 : 1.0) * 0.5 + 0.5, y = abs(p.y / half_.y);          // x: 1 = at the wall
    float high = x * x * (1.0 - y * y * y) * (0.55 + 0.75 * noise(vec2(world.y / 330.0, 0.3))) * vData.z, snow = vData.y;
    float grain = fine.a * 0.6 + rough.a * 0.4, ripple = sin((world.x + rough.a * 60.0) / 3.4) * (1.0 - snow);
    float on = smoothstep(0.10, 0.22, high + (grain - 0.5) * 0.22);
    vec3 c = mix(mix(vec3(0.225, 0.155, 0.080), vec3(0.410, 0.295, 0.155), grain + ripple * 0.08), mix(vec3(0.225, 0.315, 0.425), vec3(0.375, 0.470, 0.570), grain), snow);
    return Zone(vec4(c, on), vec2(vData.w > 0.5 ? 0.45 : -0.45, 0.0) * smoothstep(0.7, 0.2, high) + (rough.rg - 0.5) * 0.8 + vec2(ripple * 0.18, 0.0), 0.10, 0.0);
}

Zone zoneOf(int kind) {
    if (kind == 0) return lavaPool();
    if (kind == 1) return clearIce();
    if (kind == 2) return mud();
    if (kind == 3) return current();
    if (kind == 4) return magnet();
    if (kind == 5) return darkEnergy();
    return drift();
}
