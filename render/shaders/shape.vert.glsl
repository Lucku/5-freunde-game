#version 300 es
// One instance = a box standing on the ground, or an area of air.
// Covers its footprint, its shadow (uSweep) and some room around it (uMargin).
layout(location = 0) in vec4 aBox;  // centre, half size, in world units
layout(location = 1) in vec4 aData; // –, height (warps: kind, strength, progress)
uniform vec4 uMatrix;   // world → picture: a, b, c, d
uniform vec2 uOffset;   //                  e, f
uniform vec2 uSize;     // size of the picture
uniform vec2 uSweep;    // where a shadow falls, per unit of height
uniform float uMargin;
uniform float uFlip;    // 1 = to the window, see screen.vert
out vec2 vWorld;
flat out vec4 vBox;
flat out vec4 vData;

void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec2 reach = aBox.zw + uMargin;
    vec2 sweep = uSweep * aData.y;
    vWorld = aBox.xy + mix(-reach + min(sweep, 0.0), reach + max(sweep, 0.0), corner);
    vBox = aBox;
    vData = aData;
    vec2 pixel = uMatrix.xy * vWorld.x + uMatrix.zw * vWorld.y + uOffset;
    vec2 clip = pixel / uSize * 2.0 - 1.0;
    gl_Position = vec4(clip.x, clip.y * (1.0 - 2.0 * uFlip), 0.0, 1.0); // targets keep the top row first
}
