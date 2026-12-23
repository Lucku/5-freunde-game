#version 300 es
precision highp float;
// Obstacles: blocks with a bevel, and the grooves of their drawing on top.
// Outputs: see ground.frag.
//#include grooves
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData; // –, height
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;

void main() {
    vec2 p = vWorld - vBox.xy, q = abs(p) - vBox.zw;
    float inside = -max(q.x, q.y);
    if (inside < 0.0) discard;
    float slope = 1.0 - clamp(inside / 9.0, 0.0, 1.0); // 1 at the edge
    vec2 away = q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    vec2 n = away * slope * 0.85 + grooves(gl_FragCoord.xy * uTexel) * (1.0 - slope);
    relief = vec4(n * 0.5 + 0.5, vData.y * sqrt(1.0 - slope * slope) / 128.0, 1.0);
    material = vec4(0.25, 0.0, 0.0, 0.0);
}
