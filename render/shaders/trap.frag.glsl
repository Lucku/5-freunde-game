#version 300 es
precision highp float;
// Traps, set into the floor. A plate is exactly as large as the area that
// triggers it. Kinds: TRAPS in floors.js. Compiled twice, see floor.frag.
//#include rock
uniform sampler2D uNoise;
uniform vec4 uArena;  // width, height, middle of the view
uniform float uTime;
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData;   // kind, direction, two numbers: see trapState in ground.js
#ifdef COLOR
out vec4 color;
#else
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;
#endif

struct Zone { vec4 color; vec2 slope; float gloss; float glow; float height; };
const float HALF = 50.0;
const vec3 DANGER = vec3(1.0, 0.16, 0.05);
vec2 world, p;
vec4 rough, fine;

float noise(vec2 q) { return texture(uNoise, q).a; }
vec2 turned(vec2 q, float a) { return vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)); }
vec2 back(vec2 q, float a) { return turned(q, -a); }
float box(vec2 q, vec2 half_, float round_) { q = abs(q) - half_ + round_; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_; }
float cover(float d) { return smoothstep(0.7, -0.7, d); }
vec3 steel(float light) { return mix(vec3(0.115, 0.118, 0.130), vec3(0.260, 0.265, 0.280), light + (fine.a - 0.5) * 0.35 + (rough.a - 0.5) * 0.3); }

/** A steel plate with a frame and a screw in each corner. `inwards`: distance from its edge. */
Zone plate(out float inwards) {
    float d = box(p, vec2(HALF), 7.0); inwards = -d;
    float frame = smoothstep(8.0, 7.0, inwards);
    vec2 side = abs(p.x) > abs(p.y) ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    vec3 c = steel(0.30 + 0.35 * frame);
    vec2 n = side * (smoothstep(2.5, 0.5, inwards) * 0.8 - smoothstep(6.0, 7.2, inwards) * smoothstep(9.0, 7.8, inwards) * 0.9) + (fine.rg - 0.5) * 0.3;
    c *= 1.0 - 0.55 * smoothstep(1.4, 0.3, abs(inwards - 8.0));
    float screw = length(abs(p) - (HALF - 11.0));
    c = mix(c, steel(0.95), smoothstep(3.4, 2.6, screw)); c *= 1.0 - 0.5 * smoothstep(4.6, 3.6, screw) * smoothstep(2.8, 3.4, screw);
    return Zone(vec4(c, cover(d)), n, 0.55, 0.0, 0.0);
}

Zone tar() { // sticky, black, with a sheen of oil
    float d = box(p, vec2(HALF), 24.0) + rough.a * 5.0;
    vec4 slow = texture(uNoise, world / 260.0 + uTime * vec2(0.0022, -0.0016)), swirl = texture(uNoise, (world + (slow.rg - 0.5) * 90.0) / 130.0);
    float film = swirl.a * 2.2 + slow.a * 1.4;
    vec3 oil = 0.5 + 0.5 * cos(6.283 * (film + vec3(0.0, 0.33, 0.67)));
    vec3 c = mix(vec3(0.034, 0.028, 0.044), vec3(0.090, 0.066, 0.120), smoothstep(0.35, 0.70, slow.a));
    c += oil * vec3(0.150, 0.085, 0.200) * smoothstep(0.030, 0.0, abs(swirl.a - 0.50)) + oil * vec3(0.055, 0.030, 0.080) * smoothstep(0.45, 0.70, swirl.a);
    vec2 n = (swirl.rg - 0.5) * 1.5;
    // Bubbles that come up slowly, and the light that stands in them.
    vec2 cell = floor(world / 27.0), q = world - (cell + 0.3 + 0.4 * dice2(cell)) * 27.0;
    float own = dice(cell + 3.0), t = fract(uTime * (0.09 + 0.08 * own) + own * 7.0), size = 7.5 * (0.45 + own) * smoothstep(0.40, 0.90, t) * step(t, 0.95), r = length(q), on = smoothstep(size, size - 1.4, r) * step(1.5, size);
    c = mix(c, vec3(0.105, 0.080, 0.140), on * 0.8) + vec3(0.32, 0.27, 0.40) * on * smoothstep(0.34, 0.10, length(q / max(size, 1.0) + vec2(0.35, 0.40)));
    n = mix(n, q / max(size, 1.0) * 0.8, on);
    float bank = smoothstep(-8.0, -2.0, d);
    c += vec3(0.075, 0.060, 0.100) * bank * smoothstep(0.8, -1.0, d);
    n += normalize(p) * smoothstep(-11.0, -4.0, d) * smoothstep(1.0, -3.0, d) * 0.7;
    return Zone(vec4(c, cover(d)), n, 0.92, 0.0, 0.0);
}

Zone belt() { // runs as fast as it carries
    float inwards; Zone z = plate(inwards);
    vec2 q = turned(p, vData.y);
    float in_ = smoothstep(9.0, 9.8, inwards), run = q.x - uTime * 120.0;
    float cleat = fract(run / 12.5) - 0.5, ridge = smoothstep(0.24, 0.14, abs(cleat));
    vec3 rubber = mix(vec3(0.036, 0.036, 0.040), vec3(0.082, 0.082, 0.090), ridge * 0.7 + fine.a * 0.4);
    float part = (fract(run / 50.0) - 0.5) * 50.0, arrow = part + abs(q.y) * 0.75 - 6.0;
    float paint = smoothstep(6.6, 5.6, abs(arrow)) * smoothstep(24.0, 22.8, abs(q.y)) * (0.80 + 0.35 * (fine.a - 0.5));
    rubber = mix(rubber, vec3(0.62, 0.40, 0.055), paint);
    float roller = smoothstep(31.0, 41.0, abs(q.x));                      // it bends down at both ends
    rubber *= 1.0 - 0.75 * roller;
    z.color.rgb = mix(z.color.rgb, rubber, in_);
    z.slope = mix(z.slope, back(vec2(cleat * -2.2 * smoothstep(0.30, 0.14, abs(cleat)) + sign(q.x) * roller * 0.9, 0.0), vData.y), in_);
    z.gloss = mix(z.gloss, 0.15, in_); z.glow = paint * in_ * 0.10 * (1.0 - roller);
    return z;
}

Zone spikes() { // z = how far they are out, w = 1 while they hurt or are about to
    float inwards; Zone z = plate(inwards);
    vec2 cell = clamp(floor((p + 40.0) / 20.0), 0.0, 3.0), q = p - (cell * 20.0 - 30.0);
    float out_ = vData.z, r = length(q), hole = smoothstep(8.6, 7.8, r);
    z.color.rgb *= 1.0 - 0.45 * smoothstep(11.0, 8.4, r);
    z.color.rgb = mix(z.color.rgb, vec3(0.012), hole); z.slope = mix(z.slope, vec2(0.0), hole); z.gloss *= 1.0 - hole;
    if (out_ > 0.0) { // a cone, seen from above: its tip leans away from the middle of the view
        float R = 2.5 + 4.3 * min(out_ * 2.0, 1.0); vec2 lean = clamp((world - uArena.zw) / 420.0, -1.0, 1.0) * 17.0 * out_ + vec2(0.0, -3.0) * out_;
        float A = dot(lean, lean) - R * R, B = 2.0 * (R * R - dot(q, lean)), C = r * r - R * R, D = B * B - 4.0 * A * C;
        float s = D < 0.0 ? -1.0 : abs(A) < 1e-3 ? -C / B : max((-B + sqrt(D)) / (2.0 * A), (-B - sqrt(D)) / (2.0 * A) <= 1.0 ? (-B - sqrt(D)) / (2.0 * A) : -1.0);
        if (s > 1.0) s = abs(A) < 1e-3 ? -1.0 : min((-B + sqrt(D)) / (2.0 * A), (-B - sqrt(D)) / (2.0 * A));
        if (s >= 0.0 && s <= 1.0) {
            vec2 out2 = normalize(q - lean * s + 1e-4);
            z.color.rgb = mix(vec3(0.300, 0.310, 0.330), vec3(0.800, 0.810, 0.830), s) * (0.75 + 0.4 * dot(out2, vec2(-0.6, -0.8)));
            z.color.rgb = mix(z.color.rgb, vec3(0.42, 0.045, 0.030), smoothstep(0.62, 0.80, s) * 0.75);
            z.slope = out2 * 0.75; z.gloss = 0.8; z.height = 26.0 * s * out_;
        }
    }
    float lamp = smoothstep(1.3, 0.5, abs(inwards - 4.0)) * smoothstep(0.30, 0.36, abs(fract((abs(p.x) > abs(p.y) ? p.y : p.x) / 20.0) - 0.5) * 2.0);
    z.color.rgb = mix(z.color.rgb, mix(vec3(0.10, 0.03, 0.025), DANGER * 0.9, vData.w), lamp); z.glow = max(z.glow, lamp * vData.w * 0.8);
    return z;
}

Zone turret() { // y = where it aims, z = how far it is loaded, w = kick after a shot
    vec2 a = abs(p); float d = max(max(a.x, a.y), (a.x + a.y) * 0.7071) - 36.0, r = length(p);
    vec3 c = steel(0.30); vec2 n = normalize(p + 1e-3) * (smoothstep(-5.0, -1.0, d) * 0.7) + (fine.rg - 0.5) * 0.3;
    float turn = atan(p.y, p.x), bolt = length(vec2((fract(turn * 1.2732) - 0.5) * 0.7854 * r, r - 31.5));
    c = mix(c, steel(1.0), smoothstep(2.6, 1.9, bolt));
    // Lamps around it light up one by one. All of them lit: it fires.
    float n_ = floor(fract(turn / 6.28318 + 0.25) * 12.0), lampAt = length(vec2((fract((turn / 6.28318 + 0.25) * 12.0) - 0.5) * 0.5236 * r, r - 25.0));
    float lit = step(n_ + 0.5, vData.z * 12.5), bulb = smoothstep(3.2, 2.4, lampAt);
    vec3 warn = mix(vec3(1.0, 0.50, 0.08), DANGER, smoothstep(0.6, 0.95, vData.z));
    c *= 1.0 - 0.5 * smoothstep(5.5, 3.5, abs(r - 25.0)); c = mix(c, mix(vec3(0.06, 0.05, 0.05), warn, lit), bulb);
    float glow = bulb * lit * 0.8, height = 6.0;
    vec2 q = turned(p, vData.y); q.x += vData.w * 6.0;
    // Its shadow on the mount, then the barrel, then the head.
    float gun = min(box(q - vec2(23.0, 0.0), vec2(19.0, 5.2), 2.0), box(q - vec2(37.0, 0.0), vec2(5.0, 7.2), 2.0)), head = box(q + vec2(3.0, 0.0), vec2(16.0, 13.0), 7.0);
    vec2 thrown = turned(p - vec2(5.0, 7.0), vData.y);
    c *= 1.0 - 0.55 * smoothstep(3.0, -3.0, min(box(thrown - vec2(23.0, 0.0), vec2(19.0, 5.2), 2.0), box(thrown + vec2(3.0, 0.0), vec2(16.0, 13.0), 7.0)));
    float cover_ = cover(min(d, gun)), g = cover(gun), h = cover(head);
    float hot = smoothstep(0.65, 1.0, vData.z) * smoothstep(26.0, 42.0, q.x);
    c = mix(c, mix(steel(0.75), DANGER * 0.8, hot * 0.8) * (1.0 - 0.35 * smoothstep(3.0, 5.0, abs(q.y))), g); n = mix(n, back(vec2(0.0, clamp(q.y / 6.0, -0.9, 0.9)), vData.y), g); height = mix(height, 24.0, g); glow = mix(glow, hot * 0.6, g);
    vec2 hn = vec2(smoothstep(8.0, 16.0, abs(q.x + 3.0)) * sign(q.x + 3.0), smoothstep(6.0, 13.0, abs(q.y)) * sign(q.y));
    vec3 shell = mix(vec3(0.340, 0.115, 0.085), vec3(0.500, 0.180, 0.120), 0.5 + (fine.a - 0.5) * 0.8);
    shell = mix(shell, steel(0.7), smoothstep(1.2, 0.4, abs(abs(q.y) - 7.0)));
    float eye = length(q - vec2(5.0, 0.0)); shell = mix(shell, vec3(0.03), smoothstep(5.0, 4.0, eye)); shell = mix(shell, DANGER, smoothstep(3.2, 2.0, eye));
    c = mix(c, shell, h); n = mix(n, back(hn * 0.75, vData.y), h); height = mix(height, 30.0, h); glow = mix(glow, smoothstep(3.2, 2.0, eye) * 0.9, h);
    return Zone(vec4(c, cover_), n, 0.6, glow, height);
}

Zone laser() { // the lens turns with the beam; what the beam reaches is burnt
    float r = length(p), turn = atan(p.y, p.x);
    float burnt = exp(-pow((r - 197.0 + (rough.a - 0.5) * 9.0) / 5.0, 2.0)) * (0.20 + 0.35 * fine.a);
    float behind = fract((vData.y - turn) / 6.28318), ember = burnt * exp(-behind * 16.0);
    vec4 floor_ = vec4(mix(vec3(0.012, 0.010, 0.010), vec3(0.95, 0.16, 0.03), ember), min(burnt + ember, 0.9));
    vec2 a = abs(p); float d = max(max(a.x, a.y), (a.x + a.y) * 0.7071) - 21.0;
    if (d > 1.0) return Zone(floor_, vec2(0.0), 0.0, ember * 0.6, 0.0);
    vec2 q = turned(p, vData.y);
    vec3 c = steel(0.4); vec2 n = normalize(p + 1e-3) * (smoothstep(-5.0, -1.0, d) - smoothstep(13.0, 12.0, r) * smoothstep(9.0, 11.0, r)) * 0.7;
    float slit = step(0.0, q.x) * smoothstep(3.2, 2.4, abs(q.y)), core = smoothstep(7.0, 5.0, r);
    c = mix(c, steel(0.8), smoothstep(13.0, 12.0, r)); c *= 1.0 - 0.6 * smoothstep(1.2, 0.3, abs(r - 13.0));
    c = mix(c, DANGER, max(slit, core)); c = mix(c, vec3(1.0, 0.75, 0.60), smoothstep(4.0, 1.0, r));
    float tick = smoothstep(0.75, 0.85, abs(fract(turn * 1.2732) - 0.5) * 2.0) * smoothstep(1.4, 0.6, abs(r - 17.0)); c = mix(c, DANGER * 0.6, tick);
    return Zone(vec4(c, cover(d)), n * (1.0 - max(slit, core)), 0.6, max(max(slit, core) * 0.9, tick * 0.3), 14.0 * cover(d));
}

Zone teleporter() { // z = 1 ready, below: its ring lights up again bit by bit
    float inwards; Zone z = plate(inwards);
    float r = length(p), turn = atan(p.y, p.x) / 6.28318, ready = step(0.999, vData.z);
    float ring = smoothstep(43.0, 42.0, r) * smoothstep(33.0, 34.0, r), k = fract(turn + 0.25) * 16.0, lit = step(floor(k) + 0.5, vData.z * 16.5);
    vec3 cold = vec3(0.10, 0.72, 1.0);
    z.color.rgb = mix(z.color.rgb, vec3(0.045, 0.052, 0.062), ring);
    float seg = ring * smoothstep(0.42, 0.36, abs(fract(k) - 0.5)) * smoothstep(3.6, 2.8, abs(r - 38.0));
    z.color.rgb = mix(z.color.rgb, mix(vec3(0.05, 0.10, 0.13), cold * (0.55 + 0.45 * ready), lit), seg);
    z.slope = mix(z.slope, vec2(0.0), ring); z.glow = seg * lit * (0.35 + 0.40 * ready);
    float in_ = smoothstep(33.6, 32.6, r), whirl = log(r / 33.0 + 0.10) * 0.55 + uTime * 0.16 * ready;
    float a = noise(vec2(turn * 2.0 + whirl * 2.0, r / 90.0 + uTime * 0.05 * ready)), b = noise(vec2(turn * 3.0 + whirl * 3.0 + 0.4, r / 60.0));
    float arm = smoothstep(0.42, 0.72, a * 0.6 + b * 0.4), core = exp(-r / 9.0);
    vec3 gate = mix(vec3(0.004, 0.030, 0.055), cold * vec3(0.8, 0.75, 0.9), arm) + vec3(0.55, 0.85, 1.0) * core;
    vec3 shut = vec3(0.012, 0.024, 0.034) + vec3(0.02, 0.05, 0.065) * arm;
    z.color.rgb = mix(z.color.rgb, mix(shut, gate, ready), in_); z.slope = mix(z.slope, normalize(p + 1e-3) * -0.25 * smoothstep(20.0, 33.0, r), in_);
    z.gloss = mix(z.gloss, 0.9, in_); z.glow = mix(z.glow, (0.15 + 0.5 * arm + 0.5 * core) * ready, in_);
    return z;
}

void main() {
    world = vWorld; p = vWorld - vBox.xy;
    if (max(abs(p.x) - vBox.z, abs(p.y) - vBox.w) > 0.0) discard;
    rough = texture(uNoise, world / 230.0); fine = texture(uNoise, world.yx / 61.0);
    int kind = int(vData.x + 0.5);
    Zone z;
    if (kind == 0) z = tar();
    else if (kind == 1) z = belt();
    else if (kind == 2) z = spikes();
    else if (kind == 3) z = turret();
    else if (kind == 4) z = laser();
    else z = teleporter();
#ifdef COLOR
    color = vec4(z.color.rgb * z.color.a, z.color.a);
#else
    if (z.color.a < 0.5) discard;
    relief = vec4(clamp(z.slope, -0.85, 0.85) * 0.5 + 0.5, z.height / 128.0, 0.0);
    material = vec4(z.gloss, z.glow, 0.0, 0.0);
#endif
}
