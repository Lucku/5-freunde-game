#version 300 es
precision mediump float;
uniform sampler2D uAtlas; // premultiplied
in vec2 vUV;
in vec4 vTint;
out vec4 color;

void main() {
    vec4 t = texture(uAtlas, vUV);
    color = vec4(t.rgb * vTint.rgb, t.a) * vTint.a;
}
