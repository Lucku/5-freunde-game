// The Factory: riveted plates, grates with the glow of the furnace hall under
// them. Every now and then the line starts up and its lamps run past. Blocks are
// machines with turning gears.
#define RAGGED 0.0
#ifndef BLOCK

/** Plates in rows, each row laid on its own. xy: distance to the seam, zw: which plate. */
vec4 sheet(vec2 q) {
    const float ROW = 156.0;
    float row = floor(q.y / ROW), y = q.y - row * ROW, d = dice(vec2(row, 3.0));
    float wide = 170.0 + 90.0 * d, x = q.x + d * 700.0, column = floor(x / wide);
    float cut = wide * (0.42 + 0.3 * dice(vec2(column, row))) ; // some are cut in two
    float fx = x - column * wide, half_ = step(cut, fx);
    float whole = step(0.55, dice(vec2(column, row + 31.0)));
    float left = mix(half_ * cut, 0.0, whole), right = mix(mix(cut, wide, half_), wide, whole);
    return vec4(min(fx - left, right - fx), min(y, ROW - y), column * 2.0 + half_ * (1.0 - whole), row);
}

/** 0 … 1: how brightly the lamps burn where the line is running. */
float line_(float x) { float t = fract(uTime / 21.0) * 5200.0 - 900.0; return smoothstep(0.0, 60.0, t - x) * smoothstep(760.0, 200.0, t - x); }

Surface beyond(float down) {
    float t = clamp(down / 46.0, 0.0, 1.0), wall = 1.0 - smoothstep(0.90, 0.96, t);
    // A shaft: beams crossing far below, orange haze between them.
    vec2 deep = below(0.42), far = below(0.60);
    float a = abs(fract(deep.x / 190.0) - 0.5), b = abs(fract(deep.y / 240.0 + 0.3) - 0.5), beam = max(smoothstep(0.435, 0.445, a), smoothstep(0.445, 0.455, b));
    float haze = noise(far / 700.0 + uTime * vec2(0.004, -0.006)) * 0.7 + 0.3 * noise(far.yx / 260.0 - uTime * 0.008);
    vec3 hall = mix(vec3(0.030, 0.022, 0.020), vec3(0.300, 0.135, 0.040), smoothstep(0.40, 0.72, haze));
    hall = mix(hall, vec3(0.030, 0.031, 0.036) + hall * 0.25, beam);
    float rib = abs(fract(along() / 38.0) - 0.5) * 2.0, pipe = smoothstep(0.16, 0.0, abs(t - 0.52)) ;
    vec3 steel = mix(vec3(0.185, 0.190, 0.205), vec3(0.050, 0.045, 0.045), t) * (0.6 + 0.5 * smoothstep(0.15, 0.35, rib));
    steel = mix(steel, vec3(0.25, 0.165, 0.095) * (0.5 + 0.7 * pipe), step(0.05, pipe));
    return Surface(mix(hall, steel, wall), wall * (edgeward() * mix(0.6, (t - 0.52) * -5.0, step(0.05, pipe)) + abs(edgeward().yx) * (rib - 0.5) * 0.3), 0.55 * wall, 0.0);
}

Surface ground() {
    vec4 s = sheet(world);
    float seam = min(s.x, s.y), own = dice(s.zw + 5.0), kind = dice(s.zw * 1.7 + 77.0);
    float worn = noise(world / 480.0 + 0.3), scratch = noise(vec2(dot(world, vec2(0.9, 0.43)) / 620.0, dot(world, vec2(-0.43, 0.9)) / 16.0));
    vec3 steel = mix(vec3(0.128, 0.133, 0.146), vec3(0.232, 0.238, 0.252), own * 0.42 + rough.a * 0.30 + scratch * 0.34 - 0.06);
    steel = mix(steel, vec3(0.215, 0.145, 0.092) * (0.6 + 0.7 * fine.a), smoothstep(0.60, 0.80, worn * 0.7 + fine.a * 0.35) * 0.55);  // rust
    vec2 n = (fine.rg - 0.5) * 0.16 + (rough.rg - 0.5) * 0.20 + (vec2(own, fract(own * 7.7)) - 0.5) * 0.10;
    float gloss = 0.50 + 0.22 * own - 0.3 * smoothstep(0.55, 0.8, worn), glow = 0.0;

    // Tread plate: short raised strokes in two directions.
    if (kind > 0.62 && kind < 0.86) {
        vec2 q = world / 13.0, c0 = floor(q), f = fract(q) - 0.5;
        f = mod(c0.x + c0.y, 2.0) < 0.5 ? vec2(f.x + f.y, f.x - f.y) : vec2(f.x - f.y, f.x + f.y);
        float bump = smoothstep(0.17, 0.09, abs(f.y)) * smoothstep(0.50, 0.40, abs(f.x)) * smoothstep(12.0, 17.0, seam);
        steel *= 1.0 + 0.20 * bump; n += vec2(f.y, -f.y) * bump * 2.2;
    }
    // Grate: bars, and the furnace hall below.
    float grate = step(0.90, kind) * smoothstep(13.0, 14.0, seam);
    if (grate > 0.0) {
        vec2 q = abs(fract(world / vec2(11.0, 44.0)) - 0.5);
        float bar = max(smoothstep(0.24, 0.30, q.x), smoothstep(0.43, 0.45, q.y));
        float haze = noise(below(0.5) / 460.0 + uTime * vec2(0.005, -0.008));
        vec3 hall = mix(vec3(0.060, 0.030, 0.018), vec3(0.460, 0.215, 0.060), smoothstep(0.35, 0.70, haze));
        steel = mix(steel, mix(hall, steel * 0.85, bar), grate);
        n = mix(n, vec2((0.5 - fract(world.x / 11.0)) * -1.2, 0.0) * bar, grate); gloss = mix(gloss, 0.5 * bar, grate);
        glow = grate * (1.0 - bar) * smoothstep(0.45, 0.75, haze) * 0.25;
    }
    // Seams, and rivets along them.
    steel *= 1.0 - 0.70 * smoothstep(2.4, 0.9, seam);
    steel += vec3(0.05) * smoothstep(2.0, 3.0, seam) * smoothstep(6.0, 3.6, seam);
    vec2 place = vec2(s.x < s.y ? world.y : world.x, seam);
    vec2 rivet = vec2((fract(place.x / 26.0) - 0.5) * 26.0, place.y - 9.0);
    float head = 3.1 - length(rivet);
    steel = mix(steel, steel * 1.30 + 0.02, smoothstep(0.0, 1.0, head)); steel *= 1.0 - 0.45 * smoothstep(-1.8, -0.2, head) * smoothstep(0.6, -0.2, head);
    // A lamp in a corner of some plates; they run past when the line starts up.
    vec2 lampAt = vec2(s.x - 21.0, s.y - 21.0);
    float lamp = step(0.52, own) * (1.0 - grate) * step(0.0, 24.0 - max(abs(lampAt.x), abs(lampAt.y)));
    float bulb = smoothstep(4.6, 3.8, length(lampAt)) * lamp, burns = max(line_(world.x + world.y * 0.25), min(flare, 1.0));
    steel = mix(steel, vec3(0.05), smoothstep(7.0, 6.2, length(lampAt)) * lamp);
    steel = mix(steel, mix(vec3(0.16, 0.22, 0.27), vec3(0.72, 0.93, 1.0), burns), bulb);
    steel += vec3(0.10, 0.15, 0.18) * exp(-length(lampAt) / 11.0) * lamp * burns;
    glow = max(glow, bulb * burns);
    // Yellow and black at the edge of the shaft.
    float kerb = smoothstep(-19.0, -18.0, outside), stripe = smoothstep(0.47, 0.53, abs(fract((world.x + world.y) / 44.0) - 0.5) * 2.0);
    steel = mix(steel, mix(vec3(0.075, 0.072, 0.070), vec3(0.50, 0.375, 0.090), stripe) * (0.62 + 0.55 * fine.a), kerb);
    n = mix(n, edgeward() * 0.25 * smoothstep(-4.0, 0.0, outside), kerb);
    return Surface(steel, n, gloss, glow);
}
#else

float gear(vec2 q, float radius, float teeth, float turn) {
    float a = atan(q.y, q.x) + turn;
    return radius + radius * 0.13 * smoothstep(-0.35, 0.35, cos(a * teeth)) - length(q);
}

Surface top() { // a casing, a window, gears that turn
    vec2 q = onTop, from = room - abs(q);
    float inwards = min(from.x, from.y), own = dice(vec2(seed, 1.0));
    vec3 c = mix(vec3(0.200, 0.208, 0.226), vec3(0.305, 0.312, 0.325), clouds(p / 37.0 + seed)) ;
    vec2 n = away * rim * 0.6;
    float gloss = 0.6, glow = 0.0;
    c = mix(c, vec3(0.40, 0.27, 0.10), 0.30 * smoothstep(0.5, 0.7, clouds(p / 60.0 + seed + 4.0)));                    // paint left from better days
    float step_ = smoothstep(13.0, 11.5, inwards) * smoothstep(9.0, 10.5, inwards);
    c *= 1.0 - 0.5 * step_;
    vec2 bolt = from - 5.5; bolt = vec2(min(bolt.x, 1e3), bolt.y);
    float inset = smoothstep(17.0, 18.5, inwards);
    // The window: dark, with gears in it.
    if (inset > 0.0 && min(room.x, room.y) > 26.0) {
        float big = min(room.x, room.y) * 0.62, long_ = max(room.x, room.y);
        vec2 u = room.x > room.y ? q : q.yx;
        float pitch = big * 1.62, k = clamp(floor(u.x / pitch + 0.5), -floor(long_ / pitch - 0.25), floor(long_ / pitch - 0.25)), dir = mod(k, 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 g = u - vec2(k * pitch, (mod(k, 2.0) - 0.5) * big * 0.18);
        float turn = uTime * 0.55 * dir + seed + (dir < 0.0 ? 0.2618 : 0.0), wheel = gear(g, big * 0.76, 12.0, turn);
        vec3 inside = mix(vec3(0.035, 0.030, 0.030), vec3(0.250, 0.115, 0.035), smoothstep(0.35, 0.75, value(q / 40.0 + uTime * 0.12)) * 0.75);
        float body = smoothstep(-0.7, 0.7, wheel), far = length(g) / big;
        float spoke = smoothstep(0.36, 0.42, abs(fract((atan(g.y, g.x) + turn) * 0.7958) - 0.5)), hollow = smoothstep(0.24, 0.27, far) * smoothstep(0.58, 0.55, far) * spoke;
        vec3 brass = mix(vec3(0.235, 0.185, 0.120), vec3(0.460, 0.365, 0.225), 0.5 + 0.5 * value(g / 9.0 + k)) * (0.78 + 0.34 * smoothstep(0.62, 0.70, far) - 0.35 * smoothstep(0.10, 0.07, far));
        brass *= 1.0 - 0.4 * smoothstep(1.8, 0.3, wheel);
        c = mix(c, mix(inside, brass, body * (1.0 - hollow)), inset);
        n = mix(n, normalize(g + 1e-3) * (smoothstep(3.5, 0.0, wheel) * 0.6 + smoothstep(0.62, 0.66, far) * smoothstep(0.72, 0.68, far) * -0.5) * body * (1.0 - hollow), inset);
        gloss = mix(gloss, 0.85 * body, inset);
    }
    vec2 at_ = abs(abs(q) - (room - 8.0)); float screw = smoothstep(3.6, 2.8, length(at_));
    c = mix(c, vec3(0.42, 0.43, 0.45), screw * 0.8);
    c += vec3(0.10) * rim * (0.5 + 0.5 * value(p / 6.0));
    return Surface(c, n, gloss, glow);
}

Surface wall() { // ribs, a strip of lamps
    float rib = fract((side + seed * 7.0) / 21.0), own = dice(vec2(floor((side + seed * 7.0) / 21.0), seed));
    vec3 c = mix(vec3(0.075, 0.078, 0.088), vec3(0.205, 0.210, 0.225), h * 0.7 + own * 0.25) * (0.55 + 0.45 * smoothstep(0.0, 0.12, rib) * smoothstep(1.0, 0.88, rib));
    float lamp = smoothstep(0.10, 0.06, abs(h - 0.55)) * smoothstep(0.24, 0.20, abs(rib - 0.5)), on = step(0.45, own) * (0.75 + 0.25 * sin(uTime * 2.0 + own * 40.0));
    c = mix(c, mix(vec3(0.08, 0.05, 0.03), vec3(1.0, 0.76, 0.36), on), lamp);
    c = mix(c, vec3(0.46, 0.47, 0.49), smoothstep(0.88, 1.0, h) * 0.6);
    return Surface(c, away * 0.8 + abs(away.yx) * (smoothstep(0.85, 1.0, rib) - smoothstep(0.15, 0.0, rib)) * 0.7, 0.6, lamp * on * 0.9);
}
#endif
