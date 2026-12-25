#version 300 es
precision highp float;
// Blocks: the frame all biomes share. The walls lean inwards and the top shifts
// away from the middle of the view, as it would for an eye above it; both stay
// inside the footprint, which is exactly what stops a player. A biome
// (biomes/*.glsl) brings `top` and `wall`. Compiled twice, see floor.frag.
//#include rock
uniform vec2 uMiddle; // of the view
uniform float uDry;   // 1 = weather leaves nothing here
uniform float uTime;
uniform vec4 uMood;   // see `mood` in floors.js
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData;   // which kind of block, height
#ifdef COLOR
out vec4 color;
#else
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;
#endif
#define BLOCK

struct Surface { vec3 color; vec2 slope; float gloss; float glow; };

const float LEAN = 13.0, SHIFT = 10.0;

// This pixel:
vec2 p;        // its place, from the middle of the block
vec2 onTop;    // … from the middle of the top
vec2 room;     // half size of the top
float rim;     // 1 = at the edge of the top, 0 = farther in
float h;       // on a wall: 0 = at its foot, 1 = at the top
vec2 away;     // the way this side faces
float side;    // on a wall: its place along the wall
float seed;    // of this block

//#include biome
//#include weathered

void main() {
    p = vWorld - vBox.xy;
    vec2 half_ = vBox.zw;
    if (max(abs(p.x) - half_.x, abs(p.y) - half_.y) > 0.0) discard;
    float small = min(1.0, min(half_.x, half_.y) / 40.0);
    // How far each wall leans: those that face the middle of the view show more.
    vec2 low = (LEAN + SHIFT * clamp((vBox.xy - half_ - uMiddle) / 560.0, -1.0, 1.0)) * small;
    vec2 high = (LEAN - SHIFT * clamp((vBox.xy + half_ - uMiddle) / 560.0, -1.0, 1.0)) * small;
    vec4 up = vec4((p + half_) / low, (half_ - p) / high);         // left, top, right, bottom: 1 = at the top
    float height = min(min(up.x, up.y), min(up.z, up.w));
    away = height == up.x ? vec2(-1, 0) : height == up.y ? vec2(0, -1) : height == up.z ? vec2(1, 0) : vec2(0, 1);
    seed = dice(floor(vBox.xy)) * 50.0;
    onTop = p - (low - high) * 0.5; room = half_ - (low + high) * 0.5;
    rim = smoothstep(1.55, 1.0, height); h = clamp(height, 0.0, 1.0); side = away.x != 0.0 ? p.y : p.x;
    Surface s;
    if (height >= 1.0) s = top(); else s = wall();
    if (uDry < 0.5 && uWeather.x + uWeather.y + uWeather.z > 0.0) weathered(s, value(vWorld / 71.0), clouds(mat2(0.6, 0.8, -0.8, 0.6) * vWorld / 34.0), bumpy(vWorld / 27.0) + away * rim * 0.4, height >= 1.0 ? 1.0 : 0.0);
#ifdef COLOR
    color = vec4(s.color, 1.0);
#else
    relief = vec4(clamp(s.slope, -0.85, 0.85) * 0.5 + 0.5, vData.y * h / 128.0, 1.0);
    material = vec4(s.gloss, s.glow, 0.0, 0.0);
#endif
}
