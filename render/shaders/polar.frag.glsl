#version 300 es
precision highp float;
// Shadow map of the point lights: one row per light, one column per direction.
// Holds how far the light gets, as a fraction of its radius (2 = all the way):
// red until the first obstacle, green until the far side of the first character.
const int BOXES = 64, CIRCLES = 64, LIGHTS = 16;
uniform vec4 uLights[LIGHTS];   // x, y, radius, –
uniform vec4 uBoxes[BOXES];     // centre, half size
uniform vec4 uCircles[CIRCLES]; // centre, radius, –
uniform float uBoxCount;
uniform float uCircleCount;
uniform float uColumns;
out vec4 reach;

void main() {
    vec4 light = uLights[int(gl_FragCoord.y)];
    float angle = gl_FragCoord.x / uColumns * 6.28318530718;
    vec2 d = vec2(cos(angle), sin(angle));
    vec2 inv = 1.0 / (d + vec2(equal(d, vec2(0.0))) * 1e-6);
    float wall = 2.0 * light.z, body = wall;
    for (int i = 0; i < int(uBoxCount); i++) {
        vec2 a = (uBoxes[i].xy - uBoxes[i].zw - light.xy) * inv, b = (uBoxes[i].xy + uBoxes[i].zw - light.xy) * inv;
        vec2 near = min(a, b), far = max(a, b);
        float enter = max(near.x, near.y), leave = min(far.x, far.y);
        if (enter > 0.0 && enter < leave) wall = min(wall, enter); // a light inside a box shines out of it
    }
    for (int i = 0; i < int(uCircleCount); i++) {
        vec2 c = uCircles[i].xy - light.xy;
        float along = dot(c, d), side = dot(c, c) - along * along, r = uCircles[i].z;
        if (along > r && side < r * r) body = min(body, along + sqrt(r * r - side));
    }
    reach = vec4(vec2(wall, body) / light.z, 0.0, 1.0);
}
