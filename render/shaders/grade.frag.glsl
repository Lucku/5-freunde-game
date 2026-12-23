#version 300 es
precision highp float;
// HDR → screen: bent air, bloom, exposure, tonemap, colour mood, vignette, and
// the HUD on top, untouched by all of it.
uniform sampler2D uImage;
uniform sampler2D uBloom;
uniform sampler2D uWarp;
uniform sampler2D uOverlay; // premultiplied
uniform float uWarps;       // 0 = the air is still
uniform vec4 uMatrix;       // world → picture
uniform vec2 uSize;
uniform vec3 uBloomTint;    // colour × strength
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform vec3 uShadows;
uniform vec3 uLights;
uniform float uChromatic;
uniform float uVignette;
uniform float uTime;
in vec2 vUV;
out vec4 color;

void main() {
    vec2 at = vUV;
    if (uWarps > 0.0) {
        vec2 move = texture(uWarp, vUV).rg;
        at += (uMatrix.xy * move.x + uMatrix.zw * move.y) / uSize;
    }
    vec3 c = texture(uImage, at).rgb;
    vec2 dir = vUV - 0.5;
    if (uChromatic > 0.0) {
        float shift = uChromatic * (1.0 + 0.25 * sin(uTime * 60.0)), k = min(uChromatic * 80.0, 1.0);
        c.r = mix(c.r, texture(uImage, at + dir * shift).r, k);
        c.b = mix(c.b, texture(uImage, at - dir * shift).b, k);
    }
    // Glow falls on what is around it; a big bright shape must not wash itself out.
    float own = min(max(c.r, max(c.g, c.b)), 1.0);
    c = (c + texture(uBloom, at).rgb * uBloomTint * (1.0 - 0.75 * own)) * uExposure;

    // Straight up to 0.6, then a soft shoulder; very bright colours turn white.
    float peak = max(c.r, max(c.g, c.b));
    if (peak > 0.6) {
        float to = 0.6 + 0.4 * (1.0 - exp(-(peak - 0.6) / 0.4));
        c = mix(c * (to / peak), vec3(to), 0.6 * smoothstep(1.5, 6.0, peak));
    }

    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(uShadows, uLights, smoothstep(0.0, 0.5, luma));
    c = max(mix(vec3(luma), c, uSaturation), 0.0);
    c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); // to sRGB
    luma = max(dot(c, vec3(0.299, 0.587, 0.114)), 1e-3);
    c = clamp(c * mix(1.0, ((luma - 0.2) * uContrast + 0.2) / luma, smoothstep(0.05, 0.3, luma)), 0.0, 1.0); // brightness only: hues stay, and dark walls stay visible
    c *= mix(1.0, 1.0 - smoothstep(0.55, 1.0, length(dir) * 1.4142135624), uVignette);

    // Half a step of noise: no bands in dark gradients.
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;

    vec4 hud = texture(uOverlay, vUV);
    color = vec4(c * (1.0 - hud.a) + hud.rgb, 1.0);
}
