#version 300 es
precision highp float;
// The floor of the Volcano: plates of cooled basalt over moving magma, pools of
// lava, and the cliff around it. Compiled twice: COLOR = the drawing, otherwise
// what the light needs (see ground.frag).
uniform sampler2D uPlates; // plates.frag
uniform sampler2D uNoise;
uniform vec4 uMap;         // corner in the world, 1 / size
uniform vec4 uInverse;     // picture → world
uniform vec2 uInverseOffset;
uniform vec2 uSize;
uniform vec4 uArena;       // width, height, middle of the view
uniform vec4 uPools[16];   // middle, half size
uniform float uPoolCount;
uniform vec4 uFlares[4];   // where a boss came down: x, y, how far it has run, strength
uniform float uTime;
in vec2 vUV;
#ifdef COLOR
out vec4 color;
#else
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;
#endif

float noise(vec2 p) { return texture(uNoise, p).a; }

/** Slow lava: crust islands drift on it. 0 = crust, 1 = hottest. */
float lava(vec2 p) {
    vec2 bend = (texture(uNoise, p / 520.0 + uTime * vec2(0.004, -0.003)).rg - 0.5) * 130.0;
    float a = noise((p + bend) / 330.0 + uTime * vec2(0.006, 0.004)), b = noise((p - bend).yx / 140.0 - uTime * vec2(0.008, 0.005));
    return smoothstep(0.34, 0.72, a * 0.62 + b * 0.38);
}
vec3 hot(float h) { return mix(mix(vec3(0.20, 0.035, 0.02), vec3(0.93, 0.27, 0.05), smoothstep(0.0, 0.55, h)), vec3(1.0, 0.80, 0.34), smoothstep(0.55, 1.0, h)); }

float pools(vec2 w) { // distance to the nearest pool, negative inside
    float d = 1e3;
    for (int i = 0; i < 16; i++) {
        if (float(i) >= uPoolCount) break;
        vec2 q = abs(w - uPools[i].xy) - uPools[i].zw + 30.0;
        d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 30.0);
    }
    return d;
}

void main() {
    vec2 px = vUV * uSize, world = uInverse.xy * px.x + uInverse.zw * px.y + uInverseOffset;
    vec4 rough = texture(uNoise, world / 230.0), fine = texture(uNoise, world.yx / 61.0);
    vec2 beyond = max(-world, world - uArena.xy);
    float outside = max(beyond.x, beyond.y);

    if (outside > 2.0 + 7.0 * rough.a) { // over the edge: a cliff, then the sea of magma far below
        float down = outside - 2.0 - 7.0 * rough.a, t = clamp(down / 44.0, 0.0, 1.0);
        float across = beyond.x > beyond.y ? world.y : world.x, pillar = noise(vec2(across / 210.0, 0.37)) + 0.5 * noise(vec2(across / 60.0, 0.71));
        float wall = 1.0 - smoothstep(0.62, 0.95, t + (pillar - 0.75) * 0.55);
        vec2 deep = world * 0.52 + uArena.zw * 0.48;
        float h = lava(deep * 0.8) * 0.75;
#ifdef COLOR
        vec3 rock = mix(vec3(0.13, 0.10, 0.11), vec3(0.30, 0.10, 0.05), t * t) * (0.55 + 0.75 * pillar) * (1.0 - 0.45 * t);
        color = vec4(mix(hot(h) * 0.40, rock, wall), 1.0); // far below: darker than any lava up here
#else
        vec2 away = beyond.x > beyond.y ? vec2(sign(world.x - 1.0), 0.0) : vec2(0.0, sign(world.y - 1.0));
        relief = vec4(mix(vec2(0.0), away * 0.7 + (rough.rg - 0.5) * 0.8, wall) * 0.5 + 0.5, 0.0, 0.0);
        material = vec4(0.1, 0.22 * h * (1.0 - wall), 0.0, 0.0);
#endif
        return;
    }

    vec2 at = (world - uMap.xy) * uMap.z;
    vec4 m = texture(uPlates, at);
    float gap = m.r * 30.0, flare = 0.0;
    for (int i = 0; i < 4; i++) {
        float d = (length(world - uFlares[i].xy) - uFlares[i].z) / 90.0;
        flare = max(flare, uFlares[i].w * exp(-d * d * (d > 0.0 ? 5.0 : 1.0)));
    }
    float pool = pools(world) + (rough.a - 0.35) * 9.0;           // never larger than what burns
    float heat = smoothstep(0.42, 0.95, m.a) * 0.9;
    heat = max(heat, smoothstep(170.0, 0.0, pool) * 0.75);
    heat = min(heat * (0.88 + 0.12 * sin(uTime * 1.3 + m.a * 17.0)) + flare, 1.4);
    float wide = mix(-1.2, 3.8, min(heat, 1.0)) + flare * 3.0 + (fine.a - 0.5) * 2.4;
    float open = smoothstep(wide + 1.3, wide - 0.9, gap), joint = smoothstep(2.6, 0.7, gap);
    float in_pool = smoothstep(1.2, -1.2, pool);
    float crack = smoothstep(1.3, 0.25, m.g * 12.0) * smoothstep(0.45, 0.65, rough.a);
    float kerb = smoothstep(-13.0, -11.0, outside);
#ifdef COLOR
    vec3 rock = mix(vec3(0.150, 0.128, 0.142), vec3(0.268, 0.222, 0.220), m.b * 0.55 + rough.a * 0.60 - 0.10);
    rock *= 0.80 + 0.42 * fine.a;
    rock = mix(rock, rock * vec3(1.30, 0.80, 0.66), smoothstep(0.35, 1.0, m.a) * 0.55); // scorched where it is hot
    rock += smoothstep(1.5, 4.0, gap - max(wide, 0.0)) * smoothstep(9.0, 4.0, gap - max(wide, 0.0)) * vec3(0.05, 0.043, 0.043); // worn rims
    rock *= 1.0 - 0.62 * joint * (1.0 - open);
    rock *= 1.0 - 0.45 * crack;
    float across = beyond.x > beyond.y ? world.y : world.x;
    float row = across / 46.0 + 0.7 * noise(vec2(floor(across / 46.0) * 0.137, 0.21)), stone = noise(vec2(floor(row) * 0.171, 0.63)); // stones of different length
    rock = mix(rock, vec3(0.27, 0.225, 0.22) * (0.55 + 0.45 * fine.a + 0.5 * stone) * (1.0 - 0.7 * smoothstep(2.2, 0.6, (0.5 - abs(fract(row) - 0.5)) * 46.0)), kerb * 0.9);
    rock = mix(rock, vec3(0.085, 0.06, 0.065), smoothstep(13.0, 0.0, pool) * 0.8);                 // the crust of a pool
    float spill = exp(-max(gap - wide, 0.0) / 6.0) * heat * (1.0 - kerb) + exp(-max(pool, 0.0) / 13.0);
    rock += vec3(0.30, 0.075, 0.015) * min(spill, 1.2);
    float h = lava(world);
    vec3 c = mix(rock, hot(0.25 + 0.5 * h * min(heat, 1.0) + 0.5 * flare), open * (1.0 - kerb));
    vec3 lake = hot(0.12 + 0.88 * h) + vec3(0.4, 0.16, 0.03) * smoothstep(-16.0, -2.0, pool) * smoothstep(0.5, -3.0, pool);
    color = vec4(mix(c, lake, in_pool), 1.0);
#else
    // Plates are higher than their gaps: the slope follows the distance to the gap.
    float step1 = 2.5 * uMap.z;
    vec2 rise = vec2(texture(uPlates, at + vec2(step1, 0.0)).r - texture(uPlates, at - vec2(step1, 0.0)).r,
                     texture(uPlates, at + vec2(0.0, step1)).r - texture(uPlates, at - vec2(0.0, step1)).r) * 30.0 / 5.0;
    vec2 chips = vec2(texture(uPlates, at + vec2(step1 * 0.6, 0.0)).g - texture(uPlates, at - vec2(step1 * 0.6, 0.0)).g,
                      texture(uPlates, at + vec2(0.0, step1 * 0.6)).g - texture(uPlates, at - vec2(0.0, step1 * 0.6)).g);
    float rim = smoothstep(9.0, 2.0, gap - max(wide, 0.0));
    vec2 n = -rise * rim * 0.75 - chips * crack * 0.9;
    n += (rough.rg - 0.5) * 0.65 + (fine.rg - 0.5) * 0.55 + (vec2(m.b, fract(m.b * 7.7)) - 0.5) * 0.16; // no plate lies level
    n = mix(n, (rough.rg - 0.5) * 0.3 + (beyond.x > beyond.y ? vec2(sign(world.x - 1.0), 0.0) : vec2(0.0, sign(world.y - 1.0))) * smoothstep(-5.0, 0.0, outside) * 0.8, kerb);
    float shines = open * (1.0 - kerb) * min(heat, 1.3) * 0.42;
    n *= 1.0 - max(in_pool, shines);
    relief = vec4(clamp(n, -0.85, 0.85) * 0.5 + 0.5, 0.0, 0.0);
    material = vec4(mix(0.16 + 0.30 * m.b * rough.a, 0.0, in_pool), max(shines, in_pool * (0.35 + 0.65 * lava(world))), 0.0, 0.0);
#endif
}
