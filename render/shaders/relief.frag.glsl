#version 300 es
precision highp float;
// Stand-ins for the shape of things: blocks with a bevel, and domes.
// Writes normal x, y (0.5 = flat), height / 128, kind (0 ground, 0.5 character, 1 obstacle).
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData; // corner radius, height, kind
out vec4 relief;

void main() {
    if (vData.z < 0.25) discard; // only casts a shadow
    vec2 p = vWorld - vBox.xy, q = abs(p) - vBox.zw;
    float inside = vData.x - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
    if (inside < 0.0) discard;
    bool block = vData.z > 0.75;
    float slope = 1.0 - clamp(inside / (block ? 9.0 : vData.x), 0.0, 1.0); // 1 at the edge
    vec2 away = block ? (q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y))) : normalize(p + 1e-4);
    vec2 n = away * slope * (block ? 0.85 : 0.6 * smoothstep(1.0, 0.7, slope));
    float kind = block ? 1.0 : 0.5 * smoothstep(1.0, 0.5, slope); // the rim belongs to the ground
    relief = vec4(n * 0.5 + 0.5, vData.y * sqrt(1.0 - slope * slope) / 128.0, kind);
}
