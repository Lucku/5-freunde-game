#version 300 es
// One instance = something that stands on the ground, with its cell on the form
// sheet (render/forms.js). Covers its cell and its shadow (uSweep).
layout(location = 0) in vec4 aPlace; // centre x, y, half size in world units, angle
layout(location = 1) in vec4 aCell;  // centre on the sheet in texels, texels per world unit, squeeze
layout(location = 2) in vec4 aLook;  // height, gloss, kind, body radius in texels.
                                     // Kinds: 0 a drawing, 1 a painted height map, 2 sculpted (forge.js): then
                                     // the second value is the cell's width / height, the last one its full
                                     // height in world units
uniform vec4 uMatrix;   // world → picture: a, b, c, d
uniform vec2 uOffset;   //                  e, f
uniform vec2 uSize;     // size of the picture
uniform vec2 uSweep;    // where a shadow falls, per unit of height
out vec2 vWorld;
flat out vec4 vPlace;
flat out vec4 vCell;
flat out vec4 vLook;
flat out vec3 vTurn;    // see cell.glsl

void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vTurn = vec3(cos(aPlace.w), sin(aPlace.w), aLook.z > 1.5 ? aPlace.z * abs(aCell.z) / max(abs(aCell.w), 1.0) : 0.0);
    vec2 reach = vec2(aPlace.z * (abs(vTurn.x) + abs(vTurn.y)));
    vec2 sweep = uSweep * aLook.x;
    vWorld = aPlace.xy + mix(-reach + min(sweep, 0.0), reach + max(sweep, 0.0), corner);
    vPlace = aPlace;
    vCell = aCell;
    vLook = aLook;
    vec2 pixel = uMatrix.xy * vWorld.x + uMatrix.zw * vWorld.y + uOffset;
    gl_Position = vec4(pixel / uSize * 2.0 - 1.0, 0.0, 1.0);
}
