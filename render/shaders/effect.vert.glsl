#version 300 es
// One instance = one shining thing: a shot, a blade, a danger mark, a glow.
layout(location = 0) in vec4 aBox;   // centre, half size, in world units
layout(location = 1) in vec4 aData;  // angle, kind, progress, random number
layout(location = 2) in vec4 aColor; // light, one more value
uniform vec4 uMatrix;   // world → picture: a, b, c, d
uniform vec2 uOffset;   //                  e, f
uniform vec2 uSize;     // size of the picture
out vec2 vUV;           // −1..1, x along the angle
out vec2 vAt;           // place in the picture, 0..1
flat out vec4 vBox;
flat out vec4 vData;
flat out vec4 vColor;

void main() {
    vUV = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
    vec2 arm = vUV * aBox.zw, t = vec2(cos(aData.x), sin(aData.x));
    vec2 world = aBox.xy + vec2(arm.x * t.x - arm.y * t.y, arm.x * t.y + arm.y * t.x);
    vec2 pixel = uMatrix.xy * world.x + uMatrix.zw * world.y + uOffset;
    vBox = aBox; vData = aData; vColor = aColor;
    vAt = pixel / uSize;
    gl_Position = vec4(vAt * 2.0 - 1.0, 0.0, 1.0);
}
