#version 300 es
precision highp float;
// Same picture as FRAG_SRC in core/postProcess.js (the fallback renderer).
uniform sampler2D uImage;
uniform vec2 uTexel;           // one view unit
uniform float uChromatic;
uniform float uVignette;
uniform float uBloomThreshold;
uniform float uBloomStrength;
uniform vec3 uColorGrade;
uniform float uTime;
in vec2 vUV;
out vec4 color;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
    vec3 rgb = texture(uImage, vUV).rgb;

    // Bloom: 8 taps around the pixel, bright ones added.
    if (uBloomStrength > 0.0) {
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.7853981633974483;
            vec3 s = texture(uImage, vUV + vec2(cos(a), sin(a)) * uTexel * 1.5).rgb;
            sum += s * max(luma(s) - uBloomThreshold, 0.0);
        }
        rgb += sum * (uBloomStrength * 0.125);
    }

    // Chromatic aberration: red and blue move apart from the centre.
    vec2 dir = vUV - 0.5;
    if (uChromatic > 0.0) {
        float shift = uChromatic * (1.0 + 0.25 * sin(uTime * 60.0));
        float mixIn = min(uChromatic * 80.0, 1.0);
        rgb.r = mix(rgb.r, texture(uImage, vUV + dir * shift).r, mixIn);
        rgb.b = mix(rgb.b, texture(uImage, vUV - dir * shift).b, mixIn);
    }

    rgb *= uColorGrade;
    rgb *= mix(1.0, 1.0 - smoothstep(0.55, 1.0, length(dir) * 1.4142135624), uVignette);
    color = vec4(rgb, 1.0);
}
