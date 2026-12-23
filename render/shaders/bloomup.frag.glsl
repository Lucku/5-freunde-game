#version 300 es
precision highp float;
// Back up: a soft tent over the smaller level, added to the larger one.
uniform sampler2D uImage;
uniform vec2 uTexel; // one pixel of the image
uniform float uGain;
in vec2 vUV;
out vec4 color;

void main() {
    vec4 d = uTexel.xyxy * vec4(1.0, 1.0, -1.0, 0.0) * 0.75;
    vec3 sum = texture(uImage, vUV).rgb * 4.0;
    sum += (texture(uImage, vUV - d.xw).rgb + texture(uImage, vUV + d.xw).rgb + texture(uImage, vUV - d.wy).rgb + texture(uImage, vUV + d.wy).rgb) * 2.0;
    sum += texture(uImage, vUV + d.xy).rgb + texture(uImage, vUV - d.xy).rgb + texture(uImage, vUV + d.zy).rgb + texture(uImage, vUV - d.zy).rgb;
    color = vec4(sum / 16.0 * uGain, 1.0);
}
