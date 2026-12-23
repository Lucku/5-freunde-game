#version 300 es
precision highp float;
// Half the size: centre and four corners. The first step keeps only what is bright.
uniform sampler2D uImage;
uniform vec2 uTexel;      // one pixel of the image
uniform float uThreshold; // 0 = keep everything
in vec2 vUV;
out vec4 color;

vec3 take(vec2 at) {
    vec3 c = texture(uImage, at).rgb;
    if (uThreshold <= 0.0) return c;
    float bright = max(c.r, max(c.g, c.b)), knee = uThreshold * 0.5;
    float soft = clamp(bright - uThreshold + knee, 0.0, 2.0 * knee);
    float keep = max(soft * soft / (4.0 * knee), bright - uThreshold) / max(bright, 1e-4);
    // Colours glow, white hardly: it would wash out what is drawn on it.
    keep *= mix(0.1, 1.8, smoothstep(0.15, 0.9, 1.0 - min(c.r, min(c.g, c.b)) / max(bright, 1e-4)));
    return min(c * keep, vec3(8.0)); // single hot pixels would sparkle
}

void main() {
    vec3 sum = take(vUV) * 4.0;
    sum += take(vUV + uTexel) + take(vUV - uTexel);
    sum += take(vUV + vec2(uTexel.x, -uTexel.y)) + take(vUV + vec2(-uTexel.x, uTexel.y));
    color = vec4(sum / 8.0, 1.0);
}
