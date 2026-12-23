#version 300 es
precision highp float;
// The empty ground of the relief buffer.
//   relief    normal x, y (0.5 = flat), height / 128, kind (0 ground, 0.5 character, 1 obstacle)
//   material  gloss, glow
//#include grooves
uniform sampler2D uNoise;
uniform vec4 uInverse;       // picture → world
uniform vec2 uInverseOffset;
uniform vec2 uSize;
uniform float uRough;
uniform float uGloss;
in vec2 vUV;
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;

void main() {
    vec2 p = vUV * uSize, world = uInverse.xy * p.x + uInverse.zw * p.y + uInverseOffset;
    vec4 near = texture(uNoise, world / 340.0), far = texture(uNoise, world.yx / 1270.0);
    vec2 n = ((near.rg - 0.5) + (far.rg - 0.5)) * uRough + grooves(vUV);
    relief = vec4(n * 0.5 + 0.5, 0.0, 0.0);
    material = vec4(uGloss * (0.4 + 0.9 * far.a), 0.0, 0.0, 0.0); // worn here, polished there
}
