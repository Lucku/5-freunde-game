#version 300 es
precision highp float;
// The empty ground of the relief buffer: normal, height, kind (see relief.frag).
uniform sampler2D uNoise;
uniform vec4 uInverse;       // picture → world
uniform vec2 uInverseOffset;
uniform vec2 uSize;
uniform float uRough;
in vec2 vUV;
out vec4 relief;

void main() {
    vec2 p = vUV * uSize, world = uInverse.xy * p.x + uInverse.zw * p.y + uInverseOffset;
    vec2 n = (texture(uNoise, world / 340.0).rg - 0.5) + (texture(uNoise, world.yx / 1270.0).rg - 0.5);
    relief = vec4(n * uRough * 0.5 + 0.5, 0.0, 0.0);
}
