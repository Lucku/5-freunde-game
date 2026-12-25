#version 300 es
precision highp float;
uniform sampler2D uAtlas; // both premultiplied
uniform sampler2D uForge;
in vec2 vUV;
in vec4 vTint;
in vec4 vCover;
flat in float vSheet;
out vec4 color;

void main() {
    vec4 drawn = texture(uAtlas, vUV), sculpted = texture(uForge, vUV, -0.5), t = vSheet > 0.5 ? sculpted : drawn;
    color = vec4(mix(t.rgb * vTint.rgb, vCover.rgb * t.a, vCover.a), t.a) * vTint.a;
}
