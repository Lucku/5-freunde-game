// The Casino: lacquered tiles, exactly the ones that can fall (150 units), with
// the four suits and thin lines of neon between them. Now and then all tiles
// show the same suit. Over the edge: the city at night. Blocks are slot machines.
#define RAGGED 0.0
const vec3 PINK = vec3(0.960, 0.200, 0.700), BLUE = vec3(0.180, 0.620, 0.960), GOLD = vec3(0.700, 0.490, 0.170);

float suit(vec2 q, float which) { // heart, spade, diamond, club in a square of ±1. Negative inside
    if (which > 1.5 && which < 2.5) return (abs(q.x) * 1.25 + abs(q.y)) - 0.85;
    if (which > 2.5) { float three = min(length(q - vec2(0.0, -0.40)), length(vec2(abs(q.x) - 0.42, q.y - 0.18))) - 0.38; return min(three, max(abs(q.x) - 0.07 - max(q.y, 0.0) * 0.18, abs(q.y - 0.45) - 0.40)); }
    float up = which < 0.5 ? 1.0 : -1.0, foot = which < 0.5 ? 9.0 : max(abs(q.x) - 0.06 - max(q.y, 0.0) * 0.20, abs(q.y - 0.50) - 0.38);
    q.y = q.y * up + (which < 0.5 ? 0.05 : 0.18); q.x = abs(q.x);
    return min(min(length(q - vec2(0.36, -0.28)) - 0.42, max(dot(q - vec2(0.0, 0.78), vec2(0.78, 0.62)), -q.y - 0.10)), foot);
}
#ifndef BLOCK

Surface beyond(float down) {
    float t = clamp(down / 22.0, 0.0, 1.0), wall = step(down, 22.0);
    // Streets and roofs, far down.
    vec2 deep = below(0.55), lot = deep / 74.0, cell = floor(lot), f = fract(lot) - 0.5; float own = dice(cell), roof = step(max(abs(f.x), abs(f.y)), 0.30 + 0.12 * own);
    vec3 c = mix(vec3(0.028, 0.010, 0.042), vec3(0.070, 0.028, 0.105), roof * own); vec2 pane = floor(deep / 7.0); c += mix(PINK, mix(BLUE, vec3(1.0, 0.75, 0.35), step(0.6, own)), step(0.35, own)) * roof * step(0.86, dice(pane)) * step(0.3, fract(deep.x / 7.0)) * step(0.3, fract(deep.y / 7.0)) * 0.55;
    float street = 1.0 - roof, cars = step(0.80, noise(vec2((deep.x + deep.y) / 260.0 + uTime * 0.05 * (own - 0.5), own))); c += vec3(0.42, 0.12, 0.30) * street * 0.10 + vec3(0.9, 0.7, 0.4) * street * cars * 0.4;
    c = mix(c, vec3(0.130, 0.030, 0.140), 0.25 * noise(below(0.3) / 500.0 + uTime * 0.006));
    vec3 side_ = mix(vec3(0.150, 0.045, 0.145), vec3(0.030, 0.010, 0.040), t); float bulb = smoothstep(4.2, 3.0, length(vec2((fract(along() / 19.0) - 0.5) * 19.0, down - 9.0))), on = step(0.5, fract(floor(along() / 19.0) / 3.0 - floor(uTime * 2.0) / 3.0 + 0.1));
    side_ += vec3(0.24, 0.12, 0.05) * exp(-abs(down - 9.0) / 5.0) * on; side_ = mix(side_, mix(vec3(0.26, 0.13, 0.08), vec3(1.0, 0.80, 0.45), on), bulb);
    return Surface(mix(c, side_, wall), wall * edgeward() * 0.6, 0.5 * wall, wall * bulb * on * 0.6);
}

Surface ground() {
    const float TILE = 150.0; vec2 cell = floor(world / TILE), f = world - (cell + 0.5) * TILE, a = abs(f); float edge = TILE * 0.5 - max(a.x, a.y), own = dice(cell + 6.0), odd = mod(cell.x + cell.y, 2.0);
    vec3 c = mix(vec3(0.088, 0.030, 0.102), vec3(0.158, 0.046, 0.150), odd); c *= 0.80 + 0.22 * own + 0.30 * rough.a;
    float inlay = 58.0 - (a.x + a.y), diamond = smoothstep(-0.8, 0.8, inlay); c = mix(c, mix(vec3(0.140, 0.042, 0.140), vec3(0.082, 0.030, 0.100), odd) * (0.85 + 0.35 * rough.a), diamond * 0.85); c += vec3(0.090, 0.055, 0.030) * smoothstep(1.8, 0.8, abs(inlay));
    // The suits. Every 16 seconds the tiles turn, from left to right, until all of them show the same one.
    float turn = floor(uTime / 16.0), t = fract(uTime / 16.0) * 16.0 - 11.0 - (world.x - uArena.z) / 1300.0, all_ = floor(dice(vec2(turn, 5.0)) * 4.0), mine = floor(own * 3.999);
    float spin = clamp(t, 0.0, 1.0) * (1.0 - step(4.2, t)), which = t > 0.5 && t < 4.2 ? all_ : mine, squash = abs(cos(spin * 3.14159)) + 0.02, jackpot = smoothstep(0.7, 1.1, t) * smoothstep(4.2, 3.4, t);
    float mark = suit(vec2(f.x / squash, f.y) / 25.0, which) * 25.0, in_ = smoothstep(1.0, -1.0, mark); vec3 ink = which < 0.5 || (which > 1.5 && which < 2.5) ? vec3(0.420, 0.085, 0.250) : vec3(0.190, 0.120, 0.300);
    c = mix(c, mix(ink, vec3(0.640, 0.360, 0.620), jackpot * 0.80), in_ * (0.62 + 0.38 * jackpot)); c += vec3(0.090, 0.040, 0.100) * exp(-max(mark, 0.0) / 7.0) * jackpot;
    // Neon between the tiles; a light runs along every fourth line.
    float across = a.x > a.y ? world.x : world.y, way = a.x > a.y ? world.y : world.x, line = floor(across / TILE + 0.5), lit = step(0.5, fract(line * 0.25 + 0.1)) ; lit = step(mod(line, 4.0), 0.5);
    float seam = smoothstep(2.6, 1.4, edge), run = exp(-fract(way / 1700.0 - uTime * 0.16 + dice(vec2(line, 2.0))) * 9.0);
    vec3 neon = mod(line, 8.0) < 0.5 ? PINK : BLUE; c *= 1.0 - 0.60 * seam; c += (vec3(0.045, 0.018, 0.055)) * smoothstep(2.6, 3.8, edge) * smoothstep(7.0, 4.0, edge);
    float glow = lit * seam * (0.22 + 0.78 * run); glow = max(glow, seam * min(flare, 1.0)); c = mix(c, neon * 0.85, glow * 0.85); c += neon * 0.10 * exp(-edge / 10.0) * lit * (0.20 + 0.80 * run);
    float kerb = smoothstep(-17.0, -16.0, outside), tape = step(0.5, fract((world.x + world.y) / 30.0)); c = mix(c, GOLD * (0.38 + 0.22 * tape) * (0.8 + 0.4 * rough.a), kerb * 0.85);
    return Surface(c, (vec2(own, fract(own * 7.7)) - 0.5) * 0.10 + (rough.rg - 0.5) * 0.05, 0.75, glow * 0.40 + in_ * jackpot * 0.04);
}
#else

Surface top() { // three reels behind glass, bulbs around them
    vec2 from = room - abs(onTop); float inwards = min(from.x, from.y), small = min(room.x, room.y); bool upright = room.x > room.y - 9.0; vec2 u = upright ? onTop : onTop.yx, R = upright ? room : room.yx;
    vec3 c = mix(vec3(0.165, 0.030, 0.130), vec3(0.330, 0.065, 0.225), clouds(p / 40.0 + seed) * 0.5 + 0.5 * smoothstep(-R.y, R.y, u.y)); vec2 n = away * rim * 0.6; float gloss = 0.8, glow = 0.0;
    float way = abs(onTop.x) / room.x > abs(onTop.y) / room.y ? onTop.y : onTop.x, bulb = length(vec2((fract(way / 16.0 + 0.5) - 0.5) * 16.0, inwards - 9.0)), k = floor(way / 16.0 + 0.5), on = step(0.5, fract(k / 2.0 + floor(uTime * 1.6 + seed) / 2.0 + 0.1));
    c = mix(c, GOLD * 0.8, smoothstep(17.0, 16.0, inwards) * smoothstep(1.0, 2.0, inwards) * 0.75);
    c = mix(c, mix(vec3(0.300, 0.150, 0.070), vec3(1.0, 0.84, 0.50), on), smoothstep(4.6, 3.6, bulb)); c += vec3(0.180, 0.100, 0.035) * exp(-bulb / 5.0) * on * smoothstep(18.0, 14.0, inwards); glow = smoothstep(4.6, 3.4, bulb) * on * 0.65;
    vec2 window = vec2(min(R.x * 0.68, small * 1.25), small * 0.46), w = window - abs(u); float pane = min(w.x, w.y);
    if (small > 28.0) {
        float reel = floor((u.x + window.x) / (window.x * 2.0 / 3.0)), x = (fract((u.x + window.x) / (window.x * 2.0 / 3.0)) - 0.5) * window.x * 2.0 / 3.0, t = fract(uTime / 9.0 + seed * 0.13) * 9.0, stop_ = 1.4 + reel * 0.6, round_ = floor(uTime / 9.0 + seed * 0.13);
        float high = window.y * 1.25, runs = t < stop_ ? t * 7.0 : floor(dice(vec2(round_, reel + seed)) * 4.0) + stop_ * 0.0, y = u.y / high + runs, which = mod(floor(y + 0.5), 4.0), f = (y - floor(y + 0.5)) * high;
        float mark = suit(vec2(x, f) / (window.y * 0.46), which) * window.y * 0.46, bend = u.y / window.y; vec3 paper = vec3(0.560, 0.500, 0.450) * (1.0 - 0.75 * bend * bend); vec3 ink = which < 0.5 || (which > 1.5 && which < 2.5) ? vec3(0.560, 0.050, 0.120) : vec3(0.085, 0.050, 0.120);
        paper = mix(paper, ink * (1.0 - 0.5 * bend * bend), smoothstep(0.8, -0.8, mark) * (t < stop_ ? 0.55 : 1.0)); paper *= smoothstep(window.x / 3.0, window.x / 3.0 - 2.5, abs(x));
        c = mix(c, paper, smoothstep(0.0, 1.2, pane)); c = mix(c, GOLD, smoothstep(5.5, 4.5, abs(pane + 3.5)) * smoothstep(-8.0, -7.0, pane) * step(pane, 0.5)); n = mix(n, vec2(0.0), step(0.0, pane)); gloss = mix(gloss, 0.95, step(0.0, pane));
    }
    c += vec3(0.10, 0.03, 0.08) * rim;
    return Surface(c, n, gloss, glow);
}

Surface wall() { // panels of neon
    float cell = side / 36.0 + 0.5, u = abs(fract(cell) - 0.5) * 36.0, own = dice(vec2(floor(cell), seed)); vec3 c = mix(vec3(0.040, 0.012, 0.048), vec3(0.220, 0.050, 0.165), h * 0.9);
    float box = max(u - 11.0, abs(h - 0.48) * 22.0 - 6.5), tube = smoothstep(1.7, 0.8, abs(box)), on = 0.45 + 0.55 * step(0.25, fract(uTime * 0.4 + own)); vec3 neon = seed > 25.0 ? PINK : BLUE;
    c += neon * 0.16 * exp(-abs(box) / 4.0) * on; c = mix(c, neon * (0.4 + 0.6 * on), tube); c = mix(c, GOLD, smoothstep(0.07, 0.04, abs(h - 0.92)) * 0.8);
    return Surface(c, away * 0.8, 0.75, tube * on * 0.55);
}
#endif
