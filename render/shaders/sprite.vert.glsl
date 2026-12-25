#version 300 es
// One instance = one textured rectangle, drawn to the window.
layout(location = 0) in vec4 aRect;   // top left x, y, width, height in world units
layout(location = 1) in vec4 aUV;     // top left u, v, bottom right u, v
layout(location = 2) in vec4 aTint;   // straight colour and opacity
layout(location = 3) in float aAngle; // around the centre
layout(location = 4) in vec4 aCover;  // colour over it, how much
layout(location = 5) in float aSheet; // 0 = the atlas, 1 = sculpted parts
uniform vec4 uMatrix;                 // world → pixels: a, b, c, d
uniform vec2 uOffset;                 //                 e, f
uniform vec2 uSize;                   // target size in pixels
out vec2 vUV;
out vec4 vTint;
out vec4 vCover;
flat out float vSheet;

void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec2 arm = (corner - 0.5) * aRect.zw;
    float s = sin(aAngle), c = cos(aAngle);
    vec2 world = aRect.xy + aRect.zw * 0.5 + vec2(arm.x * c - arm.y * s, arm.x * s + arm.y * c);
    vec2 pixel = uMatrix.xy * world.x + uMatrix.zw * world.y + uOffset;
    vUV = mix(aUV.xy, aUV.zw, corner);
    vTint = aTint; vCover = aCover; vSheet = aSheet;
    vec2 clip = pixel / uSize * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0); // the window's rows count from below
}
