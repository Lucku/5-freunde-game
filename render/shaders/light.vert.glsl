#version 300 es
// One instance = one light, as a square around it.
layout(location = 0) in vec4 aLight; // x, y, height, radius in world units
layout(location = 1) in vec4 aColor; // colour, row in the shadow map or -1
uniform vec4 uMatrix;
uniform vec2 uOffset;
uniform vec2 uSize;
out vec2 vWorld;
flat out vec4 vLight;
flat out vec4 vColor;

void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vWorld = aLight.xy + (corner * 2.0 - 1.0) * aLight.w;
    vLight = aLight;
    vColor = aColor;
    vec2 pixel = uMatrix.xy * vWorld.x + uMatrix.zw * vWorld.y + uOffset;
    gl_Position = vec4(pixel / uSize * 2.0 - 1.0, 0.0, 1.0);
}
