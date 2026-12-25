#version 300 es
precision highp float;
// The floor of an arena: the frame all biomes share. A biome (biomes/*.glsl)
// brings `ground` and, for what lies over the edge, `beyond`. Compiled twice:
// COLOR = the drawing, otherwise what the light needs (see ground.frag).
//#include rock
uniform sampler2D uPlates; // plates.frag
uniform sampler2D uNoise;
uniform vec4 uMap;         // corner in the world, 1 / size
uniform vec4 uInverse;     // picture → world
uniform vec2 uInverseOffset;
uniform vec2 uSize;
uniform vec4 uArena;       // width, height, middle of the view
uniform vec4 uPools[16];   // zones that belong to the floor: middle, half size
uniform float uPoolCount;
uniform vec4 uFlares[4];   // where a boss came down: x, y, how far it has run, strength
uniform vec4 uGuest;       // somebody who passes by under the floor: x, y, direction, strength
uniform float uDry;        // 1 = weather leaves nothing here
uniform float uTime;
uniform vec4 uMood;        // see `mood` in floors.js
in vec2 vUV;
#ifdef COLOR
out vec4 color;
#else
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;
#endif

struct Surface { vec3 color; vec2 slope; float gloss; float glow; };

// This pixel:
vec2 world;        // its place
vec4 rough, fine;  // noise of about 230 and 61 units
vec2 over;         // how far it is over the edges
float outside;     // … over the nearer one; negative = inside the arena
vec2 at;           // its place on uPlates,
vec4 m;            // what is there, see plates.frag
float gap;         // distance to the next gap between plates
float flare;       // 0 … 1.2 where a boss makes the ground flare up

float noise(vec2 p) { return texture(uNoise, p).a; }
/** Towards the edge, and along it. */
vec2 edgeward() { return over.x > over.y ? vec2(sign(world.x - 1.0), 0.0) : vec2(0.0, sign(world.y - 1.0)); }
float along() { return over.x > over.y ? world.y : world.x; }
/** Plates are higher than their gaps: the slope follows the distance to the gap. */
vec2 plateRise(float reach) {
    float s = reach * uMap.z;
    return vec2(texture(uPlates, at + vec2(s, 0.0)).r - texture(uPlates, at - vec2(s, 0.0)).r,
                texture(uPlates, at + vec2(0.0, s)).r - texture(uPlates, at - vec2(0.0, s)).r) * 15.0 / reach;
}
vec2 crackRise(float reach) {
    float s = reach * uMap.z;
    return vec2(texture(uPlates, at + vec2(s, 0.0)).g - texture(uPlates, at - vec2(s, 0.0)).g,
                texture(uPlates, at + vec2(0.0, s)).g - texture(uPlates, at - vec2(0.0, s)).g);
}
/** Seen through the floor: the same place, but `depth` (0 … 1) farther down. */
vec2 below(float depth) { return mix(world, uArena.zw, depth); }

//#include biome
//#include weathered

#ifndef RAGGED
#define RAGGED 7.0   // how uneven the edge of the arena is
#endif

void main() {
    vec2 px = vUV * uSize;
    world = uInverse.xy * px.x + uInverse.zw * px.y + uInverseOffset;
    rough = texture(uNoise, world / 230.0); fine = texture(uNoise, world.yx / 61.0);
    over = max(-world, world - uArena.xy);
    outside = max(over.x, over.y);
    float down = outside - 2.0 - RAGGED * rough.a;
    Surface s;
    if (down > 0.0) s = beyond(down);
    else {
        at = (world - uMap.xy) * uMap.z;
        m = texture(uPlates, at);
        gap = m.r * 30.0; flare = 0.0;
        for (int i = 0; i < 4; i++) {
            float d = (length(world - uFlares[i].xy) - uFlares[i].z) / 90.0;
            flare = max(flare, uFlares[i].w * exp(-d * d * (d > 0.0 ? 5.0 : 1.0)));
        }
        s = ground();
        if (uDry < 0.5) weathered(s, noise(world / 610.0 + 0.31), fine.a * 0.5 + rough.a * 0.5, (rough.rg - 0.5) * 0.9 + (fine.rg - 0.5) * 0.35, 1.0);
    }
#ifdef COLOR
    color = vec4(s.color, 1.0);
#else
    relief = vec4(clamp(s.slope, -0.85, 0.85) * 0.5 + 0.5, 0.0, 0.0);
    material = vec4(s.gloss, s.glow, 0.0, 0.0);
#endif
}
