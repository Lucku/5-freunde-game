#version 300 es
precision highp float;
// A new wave: the new world breaks through the picture of the old one, along a
// front that runs out from the hero. See startFront in index.js.
uniform sampler2D uNew;
uniform sampler2D uOld;
uniform sampler2D uNoise;
uniform vec4 uFront;    // where it starts, how far it has come (0..1), width / height
uniform vec3 uGlow;     // its colour
in vec2 vUV;
out vec4 color;

void main() {
    vec2 q = (vUV - uFront.xy) * vec2(uFront.w, 1.0);
    float ragged = texture(uNoise, q * 0.62).a * 0.65 + texture(uNoise, q.yx * 2.3).a * 0.35 - 0.5;
    float d = length(q) + ragged * 0.42 - uFront.z * (0.9 * uFront.w + 0.55);    // negative = the new world
    vec2 push = q / max(length(q), 1e-3) * exp(-abs(d) * 20.0) * 0.016;
    vec3 now = texture(uNew, vUV - push).rgb, before = texture(uOld, vUV + push).rgb;
    before *= 1.0 - 0.80 * exp(-max(d, 0.0) * 13.0);                              // it goes dark before it is gone
    float line = exp(-d * d * 2600.0), shine = exp(-abs(d) * (d < 0.0 ? 9.0 : 26.0));
    color = vec4(mix(now, before, smoothstep(-0.002, 0.002, d)) + (uGlow * (line + shine * 0.42) + vec3(0.7) * line * line) * smoothstep(1.0, 0.8, uFront.z), 1.0);
}
