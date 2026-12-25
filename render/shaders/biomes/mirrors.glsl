// The Hall of Mirrors: a dark blue mirror cut into diamonds, held by silver. A
// beam of light wanders through it and breaks into colours. Over the edge the
// hall repeats, again and again. Blocks are mirrors in frames.
#define RAGGED 0.0
const vec3 SILVER = vec3(0.360, 0.400, 0.450);

vec3 rainbow(float x) { return clamp(1.5 - abs(vec3(x * 4.0 - 1.0, x * 4.0 - 2.0, x * 4.0 - 3.0)), 0.0, 1.0); }
#ifndef BLOCK

/** Diamonds. x: distance to the joint, yz: which one, w: 0 … 1 across it. */
vec4 diamonds(vec2 q, float size) { vec2 u = vec2(q.x + q.y, q.x - q.y) / size, cell = floor(u), f = u - cell; vec2 e = 0.5 - abs(f - 0.5); return vec4(min(e.x, e.y) * size * 0.70711, cell, (f.x + f.y) * 0.5); }

Surface beyond(float down) {
    float t = clamp(down / 14.0, 0.0, 1.0), wall = step(down, 14.0); vec3 c = vec3(0.022, 0.040, 0.070); // the hall again, smaller and darker each time
    for (float i = 3.0; i >= 0.0; i--) { vec4 d = diamonds(below(0.22 + 0.17 * i) + i * 60.0, 240.0); float dark = 1.0 - i * 0.22, own = dice(d.yz + i); c = mix(c, mix(vec3(0.040, 0.075, 0.125), vec3(0.085, 0.135, 0.200), own) * dark, 0.45); c = mix(c, SILVER * dark * 0.75, smoothstep(3.0, 1.6, d.x) * 0.85); }
    vec3 frame = SILVER * mix(1.15, 0.35, t) * (0.85 + 0.3 * smoothstep(0.3, 0.5, abs(fract(along() / 26.0) - 0.5)));
    return Surface(mix(c, frame, wall), wall * edgeward() * (0.5 - t) * 1.4, 0.9, 0.0);
}

Surface ground() {
    vec4 d = diamonds(world, 340.0); float own = dice(d.yz + 5.0), joint = d.x; vec2 tilt = (dice2(d.yz) - 0.5);
    vec3 deep = mix(vec3(0.034, 0.062, 0.110), vec3(0.082, 0.128, 0.192), smoothstep(0.30, 0.72, noise(below(0.25) / 780.0 + tilt * 0.6))) * (0.82 + 0.36 * own);
    // What the mirrors show of each other: the same joints, once more, deeper.
    vec4 again = diamonds(below(0.24) + tilt * 90.0, 340.0); deep += vec3(0.034, 0.050, 0.070) * smoothstep(3.6, 1.6, again.x); vec4 third = diamonds(below(0.42) - tilt * 120.0, 340.0); deep += vec3(0.016, 0.024, 0.036) * smoothstep(3.6, 1.6, third.x);
    vec2 look = normalize(vec2(0.55, 0.83) + tilt * 0.5); float sheen = smoothstep(0.55, 0.80, noise(vec2(dot(world - uArena.zw * 0.6, look) / 900.0 + own, 0.3))); vec3 c = deep + vec3(0.050, 0.070, 0.092) * sheen * smoothstep(5.0, 8.0, joint);
    // The beam: white where it comes from, broken by every joint.
    float turn = uTime * 0.045, off = dot(world - uArena.zw, vec2(cos(turn), sin(turn))) - 520.0 * sin(uTime * 0.11) + 46.0 * (own - 0.5), x = off / 150.0 + 0.5; if (x > 0.0 && x < 1.0) c += rainbow(x) * vec3(0.085, 0.090, 0.115) * smoothstep(0.0, 0.2, x) * smoothstep(1.0, 0.8, x) * (0.5 + 0.8 * own) * smoothstep(4.0, 6.0, joint);
    float bevel = smoothstep(11.0, 9.5, joint) * smoothstep(3.6, 4.6, joint), lead = smoothstep(4.2, 3.2, joint); c = mix(c, c * 1.35 + vec3(0.030, 0.042, 0.055), bevel); c = mix(c, SILVER * (0.55 + 0.45 * rough.a) * (0.55 + 0.45 * smoothstep(0.0, 2.6, joint)), lead * 0.85);
    vec2 corner = abs(fract(vec2(world.x + world.y, world.x - world.y) / 340.0 + 0.5) - 0.5) * 340.0 * 0.70711; float knob = smoothstep(11.0, 10.0, length(corner)); c = mix(c, SILVER * (1.15 - 0.055 * length(corner)), knob);
    float broken = step(0.86, own) * smoothstep(0.075, 0.030, m.g) * smoothstep(6.0, 8.0, joint); c = mix(c, vec3(0.260, 0.330, 0.400), broken * 0.65); c += vec3(0.12, 0.16, 0.20) * min(flare, 1.0) * lead;
    float kerb = smoothstep(-15.0, -14.0, outside); c = mix(c, SILVER * (0.60 + 0.35 * rough.a), kerb * 0.9);
    return Surface(c, tilt * 0.05 * (1.0 - lead) + bevel * vec2(own - 0.5, fract(own * 7.0) - 0.5) * 0.5 + edgeward() * kerb * 0.3 + (dice2(vec2(m.b, own)) - 0.5) * 0.14 * step(0.86, own), mix(0.96, 0.75, lead), 0.0);
}
#else

Surface top() { // a mirror that shows the sky of the hall
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y), frame = smoothstep(small * 0.16 + 7.0, small * 0.16 + 6.0, inwards), edge = small * 0.16 + 6.5;
    float tilt = (seed - 25.0) * 0.02, band = value(vec2(dot(onTop + uMiddle * 0.35, vec2(0.62, 0.78)) / 58.0 + seed, 1.0)); vec3 c = mix(vec3(0.085, 0.135, 0.200), vec3(0.420, 0.520, 0.610), smoothstep(0.40, 0.80, band)); float sweep = fract(uTime / 8.0 + seed * 0.1) * 3.0 - 1.0, glint = smoothstep(0.10, 0.0, abs(dot(onTop / room, vec2(0.6, 0.4)) - sweep)); c += vec3(0.24, 0.27, 0.30) * glint;
    float cut = smoothstep(edge + 6.0, edge + 5.0, inwards) * (1.0 - frame); c = mix(c, c * 1.3 + 0.05, cut); vec2 crack = plates(p / 60.0 + seed); if (seed > 34.0) c = mix(c, vec3(0.560, 0.640, 0.700), smoothstep(0.022, 0.006, crack.x) * (1.0 - frame) * 0.7);
    float way = from.x < from.y ? onTop.y : onTop.x, leaf = sin(way / 5.5 + 2.0 * sin(way / 17.0)), u = (inwards / edge - 0.5) * 2.0; vec3 metal = mix(vec3(0.170, 0.195, 0.235), vec3(0.560, 0.600, 0.640), 0.5 + 0.35 * leaf * (1.0 - u * u) - 0.25 * u * (away.x + away.y)); c = mix(c, metal, frame);
    vec2 side_ = from.x < from.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)); vec2 n = mix((dice2(vec2(crack.y * 91.0, 2.0)) - 0.5) * 0.12 * step(34.0, seed), side_ * -u * 0.8 + side_.yx * leaf * 0.35, frame) + away * rim * 0.4;
    return Surface(c, n, mix(1.0, 0.85, frame), glint * (1.0 - frame) * 0.12);
}

Surface wall() { // a mirror too, between silver posts
    float cell = side / 40.0 + 0.5, u = abs(fract(cell) - 0.5) * 40.0, own = dice(vec2(floor(cell), seed)), post = smoothstep(15.6, 16.6, u) + smoothstep(0.88, 0.91, h) + smoothstep(0.11, 0.08, h); vec3 c = mix(vec3(0.042, 0.070, 0.115), vec3(0.200, 0.270, 0.345), h * 0.6 + 0.4 * value(vec2(side / 21.0 + uMiddle.x / 60.0, own * 9.0 + h))); c += vec3(0.10, 0.12, 0.14) * smoothstep(0.12, 0.0, abs(h - fract(side / 60.0 + own)));
    c = mix(c, SILVER * (0.55 + 0.65 * h), min(post, 1.0));
    return Surface(c, away * mix(0.45, 0.8, min(post, 1.0)), 0.95, 0.0);
}
#endif
