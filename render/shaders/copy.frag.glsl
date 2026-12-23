#version 300 es
precision mediump float;
uniform sampler2D uImage;
in vec2 vUV;
out vec4 color;

void main() { color = texture(uImage, vUV); }
