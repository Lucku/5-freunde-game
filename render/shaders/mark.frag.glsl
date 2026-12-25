#version 300 es
precision highp float;
// Marks on the ground: soot with cracks. They only darken, so they never look
// like something to pick up or to avoid.
uniform sampler2D uNoise;
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData; // angle, –, strength, random number
out vec4 color;

void main() {
    vec2 p = (vWorld - vBox.xy) / vBox.zw;
    float r = length(p), a = atan(p.y, p.x) + vData.x;
    if (r >= 1.0) discard;
    float ragged = texture(uNoise, vec2(a * 0.31831, vData.w)).a - 0.5, cloud = texture(uNoise, vWorld / 90.0 + vData.w).a;
    float soot = smoothstep(0.95, 0.15, r + ragged * 0.55) * (0.35 + 0.8 * cloud);
    float ray = abs(fract(a * 1.1141 + texture(uNoise, vec2(r * 0.5, vData.w + 0.3)).a * 0.7) - 0.5) * r;
    float crack = smoothstep(0.030, 0.008, ray) * smoothstep(0.92, 0.5, r + ragged * 0.6) * smoothstep(0.05, 0.2, r);
    float dark = clamp(soot * 0.62 + crack * 0.55, 0.0, 0.82) * vData.z;
    color = vec4(vec3(0.030, 0.022, 0.024) * dark, dark);
}
