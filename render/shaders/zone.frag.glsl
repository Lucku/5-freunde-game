#version 300 es
precision highp float;
// Zones on the floor. One hits whoever stands inside the box, so the edge that
// one sees follows the box: a few units inside, never outside. The kinds are in
// zones/*.glsl, their numbers in floors.js. Compiled twice, see floor.frag.
//#include rock
uniform sampler2D uNoise;
uniform vec4 uArena;  // width, height, middle of the view
uniform float uTime;
uniform vec4 uMood;   // see `mood` in floors.js
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData;   // kind, and three values: see ZONES and `things` in floors.js
#ifdef COLOR
out vec4 color;
#else
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;
#endif

float noise(vec2 q) { return texture(uNoise, q).a; }

struct Zone { vec4 color; vec2 slope; float gloss; float glow; }; // alpha: how much covers the floor
vec2 world, p, half_;
vec4 rough, fine;

/** Distance to the edge, negative inside. */
float box(float round_, float ragged) {
    vec2 q = abs(p) - half_ + round_;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_ + rough.a * ragged;
}
float cover(float d) { return smoothstep(0.8, -0.8, d); }

//#include kinds

void main() {
    world = vWorld; p = vWorld - vBox.xy; half_ = vBox.zw;
    vec2 over = max(-world, world - uArena.xy);
    if (max(abs(p.x) - half_.x, abs(p.y) - half_.y) > 0.0 || max(over.x, over.y) > 2.0) discard;
    rough = texture(uNoise, world / 230.0); fine = texture(uNoise, world.yx / 61.0);
    Zone z = zoneOf(int(vData.x + 0.5));
#ifdef COLOR
    color = vec4(z.color.rgb * z.color.a, z.color.a);
#else
    if (z.color.a < 0.5) discard;
    relief = vec4(clamp(z.slope, -0.85, 0.85) * 0.5 + 0.5, 0.0, 0.0);
    material = vec4(z.gloss, z.glow, 0.0, 0.0);
#endif
}
