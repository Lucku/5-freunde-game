// The Fractured Reality: dark glass with a grid of light, seen on a screen that
// is about to fail. Now and then a region is drawn wrong, and corrected. Blocks
// are wire models that fill in late.
#define RAGGED 0.0

float lines(vec2 q, float wide) { vec2 a = abs(fract(q) - 0.5); return smoothstep(0.5 - wide, 0.5, max(a.x, a.y)); }
#ifndef BLOCK

/** Conductors on a board: runs along x or y between the points of a grid. */
float tracks(vec2 q) {
    vec2 cell = floor(q), f = fract(q) - 0.5; float d = dice(cell + 3.0), s = 9.0;
    if (d < 0.30) s = abs(f.y); else if (d < 0.60) s = abs(f.x);
    else if (d < 0.75) s = min(max(abs(f.y), f.x), max(abs(f.x), f.y)); else if (d < 0.86) s = length(f) - 0.10;
    return s;
}

Surface beyond(float down) {
    float t = clamp(down / 16.0, 0.0, 1.0), wall = step(down, 16.0);
    vec2 deep = below(0.50), far = below(0.70);
    vec3 c = vec3(0.006, 0.016, 0.024);
    c += vec3(0.020, 0.170, 0.210) * lines(far / 120.0, 0.018) + vec3(0.012, 0.075, 0.100) * lines(far / 24.0, 0.04);
    // Data that rains down into it.
    float column = floor(deep.x / 14.0), d = dice(vec2(column, 3.0)), y = deep.y / 14.0 - uTime * (3.0 + 6.0 * d), run = fract(y / 26.0 + d), bit = step(0.45, dice(vec2(column, floor(y) + floor(uTime * 2.0))));
    c += vec3(0.05, 0.60, 0.70) * step(0.62, d) * bit * run * run * run * step(0.25, fract(deep.x / 14.0)) * step(0.2, fract(y)) * 0.75;
    vec3 rim_ = mix(vec3(0.10, 0.75, 0.85), vec3(0.01, 0.06, 0.08), smoothstep(0.0, 0.45, t)) + vec3(0.0, 0.10, 0.12) * step(0.5, fract(along() / 8.0));
    return Surface(mix(c, rim_, wall), vec2(0.0), 0.3, wall * smoothstep(0.35, 0.0, t) * 0.5);
}

Surface ground() {
    // The fault: for a third of a second some fields show another place.
    float turn = floor(uTime / 2.6), late = fract(uTime / 2.6) * 2.6; vec2 field = floor(world / vec2(230.0, 64.0));
    float wrong = step(0.955, dice(field + turn * 0.713)) * step(0.4, late) * step(late, 0.75); wrong = max(wrong, step(0.80, dice(field * 1.7 + floor(uTime * 9.0))) * step(0.35, flare));
    vec2 q = world + wrong * vec2(76.0, 0.0) * sign(dice(field) - 0.5);
    vec2 plate = floor(q / 192.0), f = fract(q / 192.0); float own = dice(plate + 11.0);
    vec3 c = mix(vec3(0.030, 0.050, 0.066), vec3(0.062, 0.096, 0.118), own * 0.6 + rough.a * 0.4);
    c += vec3(0.008, 0.026, 0.034) * lines(q / 48.0, 0.030);
    float big = lines(q / 192.0, 0.0075); c = mix(c, vec3(0.040, 0.230, 0.280), big * 0.80);
    vec2 corner = 0.5 - abs(f - 0.5); c += vec3(0.10, 0.52, 0.60) * step(max(corner.x, corner.y), 0.055) * step(0.016, min(corner.x, corner.y)) * 0.55; // marks in the corners
    // Conductors, with something running along them.
    float some = step(0.58, own), s = tracks(q / 24.0) * 24.0, track = smoothstep(1.7, 0.7, s) * some, pulse = pow(noise(vec2((q.x + q.y) / 700.0 - uTime * 0.13, own)), 5.0) * 9.0;
    c += vec3(0.020, 0.150, 0.180) * track * (0.35 + min(pulse, 2.0));
    c *= 0.92 + 0.08 * step(0.5, fract(vUV.y * uSize.y / 4.0));                        // scan lines
    c = mix(c, c.brg * 1.8 + vec3(0.050, 0.0, 0.040), wrong);
    float kerb = smoothstep(-6.0, -5.0, outside); c = mix(c, vec3(0.07, 0.42, 0.50), kerb * 0.85);
    vec2 slope = (vec2(own, fract(own * 7.3)) - 0.5) * 0.08;
    return Surface(c, slope, 0.85, max(kerb * 0.2, wrong * 0.12 + min(flare, 1.0) * track * 0.4));
}
#else

/** 0 … 1: how far this block is filled in. Late, from one side, and now and then again. */
float filled(float along_) { float t = fract(uTime / 14.0 + seed * 0.31) * 14.0; return t > 1.6 ? 1.0 : step(along_, t / 1.6); }

Surface top() {
    vec2 u = onTop / room, from = room - abs(onTop); float inwards = min(from.x, from.y), solid = filled(u.x * 0.5 + 0.5);
    float across = min(abs(onTop.x * room.y - onTop.y * room.x), abs(onTop.x * room.y + onTop.y * room.x)) / length(room);
    float wire = max(max(smoothstep(2.6, 1.4, inwards), smoothstep(1.7, 0.8, across)), lines(onTop / 32.0, 0.04) * 0.35);
    vec3 empty = vec3(0.010, 0.040, 0.052) + vec3(0.09, 0.66, 0.78) * wire;
    vec2 cell = floor(onTop / 16.0); float own = dice(cell + seed);
    vec3 full = mix(vec3(0.085, 0.135, 0.165), vec3(0.150, 0.215, 0.250), own) * (0.85 + 0.15 * step(0.06, min(fract(onTop.x / 16.0), fract(onTop.y / 16.0))));
    float lamp = step(0.90, own) * step(0.2, sin(uTime * (1.0 + own * 3.0) + own * 80.0)) * step(0.25, fract(onTop.x / 16.0)) * step(0.25, fract(onTop.y / 16.0)) * step(7.0, inwards);
    full = mix(full, vec3(0.12, 0.80, 0.92), lamp * 0.85); full = mix(full, vec3(0.16, 0.80, 0.92), smoothstep(3.4, 2.2, inwards) * 0.75);
    return Surface(mix(empty, full, solid), away * rim * 0.4 * solid, 0.8, max(wire * (1.0 - solid) * 0.6, max(lamp * 0.5, smoothstep(3.4, 2.2, inwards) * 0.25) * solid));
}

Surface wall() {
    float solid = filled(0.5), edge = max(smoothstep(0.90, 0.98, h), smoothstep(0.10, 0.03, h)), rib = smoothstep(0.44, 0.48, abs(fract(side / 32.0) - 0.5));
    vec3 empty = vec3(0.008, 0.030, 0.040) + vec3(0.08, 0.60, 0.70) * max(edge, rib * 0.7);
    float strip = step(0.55, dice(vec2(floor(side / 6.0), seed + floor(uTime * 1.5 + dice(vec2(floor(side / 6.0), 1.0)) * 5.0)))) * smoothstep(0.28, 0.32, h) * smoothstep(0.52, 0.48, h);
    vec3 full = mix(vec3(0.020, 0.040, 0.054), vec3(0.100, 0.155, 0.185), h); full = mix(full, vec3(0.06, 0.52, 0.62), strip * 0.7); full = mix(full, vec3(0.16, 0.80, 0.92), smoothstep(0.92, 1.0, h) * 0.7);
    return Surface(mix(empty, full, solid), away * 0.7, 0.7, mix(max(edge, rib) * 0.5, strip * 0.35, solid));
}
#endif
