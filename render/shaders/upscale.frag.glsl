#version 300 es
precision highp float;
// Enlarge to the window's pixels and sharpen where contrast is low, so edges
// gain definition without halos (contrast adaptive sharpening, 5 taps).
uniform sampler2D uImage;
uniform vec2 uTexel;    // one pixel of the image
uniform float uSharpen; // 0..1
uniform vec3 uSeeR;     // colour-blind correction: what red, green and blue
uniform vec3 uSeeG;     // are mixed from, as amounts of light
uniform vec3 uSeeB;
uniform float uSee;     // 1 = on
in vec2 vUV;
out vec4 color;

void main() {
    vec3 c = texture(uImage, vUV).rgb;
    vec3 n = texture(uImage, vUV + vec2(0.0, -uTexel.y)).rgb;
    vec3 s = texture(uImage, vUV + vec2(0.0,  uTexel.y)).rgb;
    vec3 w = texture(uImage, vUV + vec2(-uTexel.x, 0.0)).rgb;
    vec3 e = texture(uImage, vUV + vec2( uTexel.x, 0.0)).rgb;
    vec3 lo = min(c, min(min(n, s), min(w, e)));
    vec3 hi = max(c, max(max(n, s), max(w, e)));
    vec3 room = clamp(min(lo, 1.0 - hi) / max(hi, 1e-4), 0.0, 1.0);
    vec3 k = -sqrt(room) * mix(0.0, 0.2, uSharpen);
    c = clamp((c + (n + s + w + e) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
    if (uSee > 0.0) {
        c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        c = clamp(vec3(dot(c, uSeeR), dot(c, uSeeG), dot(c, uSeeB)), 0.0, 1.0);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }
    color = vec4(c, 1.0);
}
