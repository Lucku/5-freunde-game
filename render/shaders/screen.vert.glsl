#version 300 es
// One triangle that covers the target. Our textures have the top row first;
// the window has it last, so passes that draw to the window flip.
uniform float uFlip; // 1 = to the window
out vec2 vUV;

void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    vUV = vec2(p.x, mix(p.y, 1.0 - p.y, uFlip));
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
