// The Rift of gravity: broken slabs that float over the stars. In the VOID in
// its middle they have drifted farther apart. uMood: how far everything has
// fallen (xy), and which way is down at the moment (zw).
#ifndef BLOCK

float inPools(vec2 p) {
    float d = -1e3;
    for (int i = 0; i < 16; i++) { if (float(i) >= uPoolCount) break; vec2 q = uPools[i].zw - abs(p - uPools[i].xy); d = max(d, min(q.x, q.y)); }
    return d;
}

vec3 space(vec2 q, float near) { // nebula and stars; what is nearer falls faster
    vec2 fall = uMood.xy;
    float a = noise((q - fall * 0.6) / 1700.0 + 0.4), b = noise((q.yx - fall.yx * 0.9) / 640.0 + 0.1);
    vec3 c = mix(vec3(0.024, 0.008, 0.034), vec3(0.330, 0.070, 0.300), smoothstep(0.40, 0.74, a * 0.6 + b * 0.4));
    c = mix(c, vec3(0.080, 0.110, 0.330), 0.6 * smoothstep(0.52, 0.76, noise((q - fall * 0.7) / 980.0 + 0.8)));
    for (float i = 0.0; i < 2.0; i++) {
        vec2 s = (q - fall * (1.5 + 2.0 * i)) / (30.0 + 26.0 * i), cell = floor(s), at_ = s - cell - 0.2 - 0.6 * dice2(cell + 5.0 + i); float d = dice(cell + i * 9.0);
        vec2 way = uMood.zw; float along_ = dot(at_, way) / max(dot(way, way), 1e-4); at_ -= way * clamp(along_, -0.5, 0.5) * 0.6;           // a short trail
        c += mix(vec3(0.85, 0.70, 1.10), vec3(1.0, 0.95, 0.85), fract(d * 9.0)) * step(0.90, d) * smoothstep(0.065, 0.015, length(at_)) * (0.6 + 0.4 * sin(uTime * (0.7 + d) + d * 90.0));
    }
    return c;
}

/** Pieces of rock on their way. Colour, and how much of it is there. */
vec4 rocks(vec2 q, float size) {
    q -= uMood.xy * 220.0 / size; vec2 cell = floor(q / size), f = q - (cell + 0.5 + 0.25 * (dice2(cell) - 0.5)) * size; float d = dice(cell + 4.0);
    if (d < 0.55) return vec4(0.0);
    float a = atan(f.y, f.x) + d * 9.0 + uTime * 0.1 * (d - 0.77), r = size * (0.10 + 0.16 * fract(d * 13.0)) * (0.8 + 0.35 * noise(vec2(a / 6.283, d)));
    float on = smoothstep(r, r - 2.0, length(f)), lit = clamp(0.55 - dot(f, vec2(0.5, 0.65)) / r * 0.55, 0.0, 1.0);
    return vec4(mix(vec3(0.045, 0.026, 0.075), vec3(0.280, 0.200, 0.360), lit) * (0.7 + 0.6 * noise(q / 90.0)), on);
}

Surface beyond(float down) {
    float t = clamp(down / 30.0, 0.0, 1.0), bite = noise(vec2(along() / 120.0, 0.2)), wall = 1.0 - smoothstep(0.60, 0.72, t + (bite - 0.5) * 0.9);
    vec2 deep = below(0.55); vec3 c = space(deep, 0.0);
    vec4 far = rocks(below(0.62), 210.0), near = rocks(below(0.35) + 70.0, 380.0);
    c = mix(c, far.rgb * 0.6, far.a); c = mix(c, near.rgb, near.a);
    vec3 rock = mix(vec3(0.200, 0.150, 0.270), vec3(0.045, 0.028, 0.075), t) * (0.6 + 0.8 * fine.a);
    return Surface(mix(c, rock, wall), wall * (edgeward() * 0.7 + (rough.rg - 0.5) * 0.9), 0.2 * wall, 0.0);
}

Surface ground() {
    float inside = smoothstep(-60.0, 90.0, inPools(world)), wide = mix(2.6, 7.5, inside * smoothstep(0.30, 0.60, m.a + 0.12)), open_ = smoothstep(wide + 1.1, wide - 0.6, gap);
    // Each slab hangs a little askew and slowly sways.
    float sway = sin(uTime * 0.5 + m.b * 50.0) * inside; vec2 tilt = (vec2(m.b, fract(m.b * 7.7)) - 0.5) * (0.18 + 0.20 * inside) + uMood.zw * 0.10 * inside + 0.05 * sway;
    vec3 c = mix(vec3(0.116, 0.092, 0.140), vec3(0.222, 0.182, 0.248), m.b * 0.45 + rough.a * 0.42 + fine.a * 0.20 - 0.06);
    c *= 1.0 - 0.50 * smoothstep(0.17, 0.05, m.g);
    float vein = smoothstep(0.018, 0.0, abs(noise(world / 430.0 + (rough.rg - 0.5) * 0.08) - 0.5));
    c += vec3(0.150, 0.045, 0.140) * vein * (0.45 + 0.55 * sin(uTime * 0.6 + m.b * 20.0));
    float lip = smoothstep(wide, wide + 1.5, gap) * smoothstep(wide + 7.0, wide + 2.0, gap);
    c += vec3(0.080, 0.050, 0.115) * lip;
    vec3 under = space(below(0.16), 1.0) * 1.15 + vec3(0.095, 0.030, 0.150) * (0.4 + 0.6 * min(flare, 1.0));
    c = mix(c, under, open_);
    c += vec3(0.40, 0.14, 0.70) * min(flare, 1.0) * open_ * 0.6;
    vec2 slope = tilt - plateRise(2.5) * smoothstep(wide + 7.0, wide, gap) * 0.75 + (rough.rg - 0.5) * 0.34 + (fine.rg - 0.5) * 0.26 - crackRise(1.5) * smoothstep(0.4, 0.0, m.g) * 0.8;
    return Surface(c, mix(slope, vec2(0.0), open_), mix(0.34, 0.0, open_), min(flare, 1.0) * open_ * 0.3);
}
#else

Surface top() { // a piece of an asteroid: craters, crystals
    vec2 q = p / 44.0 + seed; float high = clouds(q * 1.4);
    vec3 c = mix(vec3(0.150, 0.112, 0.200), vec3(0.325, 0.255, 0.395), high * 0.8 + value(p / 5.0) * 0.2);
    vec2 slope = (vec2(clouds(q * 2.3), clouds(q.yx * 2.3 + 9.0)) - 0.5) * 1.1 + away * rim * 0.6;
    vec2 cell = floor(q * 0.9), f = q * 0.9 - cell - 0.25 - 0.5 * dice2(cell); float d = dice(cell + 2.0), R = 0.14 + 0.18 * d, r = length(f) / R, hole = step(0.45, d) * smoothstep(1.15, 0.95, r);
    c *= 1.0 - 0.42 * hole * smoothstep(1.0, 0.4, r); slope += f / R * hole * 0.8; c += vec3(0.07, 0.055, 0.085) * step(0.45, d) * smoothstep(0.16, 0.0, abs(r - 1.08));
    // Crystals that shine from inside, in one corner.
    vec2 corner = onTop - room * 0.42 * vec2(sign(sin(seed * 3.0)), sign(cos(seed * 5.0))); vec2 facet = plates(corner / 13.0 + seed);
    float cluster = smoothstep(1.0, 0.86, length(corner) / (min(room.x, room.y) * 0.44) + (value(corner / 9.0) - 0.5) * 0.5), beat = 0.75 + 0.25 * sin(uTime * 1.1 + seed);
    vec3 gem = mix(vec3(0.200, 0.060, 0.360), vec3(0.720, 0.420, 1.000), facet.y * facet.y) * beat * (0.55 + 0.45 * smoothstep(0.02, 0.10, facet.x));
    c = mix(c, gem, cluster); slope = mix(slope, (dice2(vec2(facet.y * 91.0, 3.0)) - 0.5) * 1.3, cluster);
    c = mix(c, vec3(0.430, 0.350, 0.510), rim * 0.55 * (1.0 - cluster));
    return Surface(c, slope, mix(0.15, 0.95, cluster), cluster * facet.y * facet.y * beat * 0.55);
}

Surface wall() { // broken stone, dark at the foot: it floats
    float bite = clouds(vec2(side / 24.0 + seed, h * 1.6)), own = plates(vec2(side / 30.0 + seed, h * 1.4)).y;
    vec3 c = mix(vec3(0.030, 0.018, 0.055), vec3(0.240, 0.185, 0.300), h * 0.70 + own * 0.25) * (0.55 + 0.7 * bite);
    float light_ = smoothstep(0.22, 0.0, h) * (0.7 + 0.3 * sin(uTime * 1.1 + seed));
    c += vec3(0.300, 0.110, 0.520) * light_; c = mix(c, vec3(0.420, 0.340, 0.500), smoothstep(0.88, 1.0, h) * 0.55);
    return Surface(c, away * 0.75 + (bite - 0.5) * 0.7, 0.2, light_ * 0.35);
}
#endif
