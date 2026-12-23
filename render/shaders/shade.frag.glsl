#version 300 es
precision highp float;
// Shadow of the key light and darkness under obstacles. Blended with MAX, so
// that overlapping shadows do not add up.
uniform vec2 uSweep;    // where the shadow falls, per unit of height
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData; // –, height
out vec4 shade;     // shadow of obstacles, contact, shadow of everything else

float outside(vec2 p) {
    vec2 q = abs(p) - vBox.zw;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

void main() {
    vec2 p = vWorld - vBox.xy;
    vec2 sweep = uSweep * vData.y;
    // The box pulled along the sweep; the farther, the softer.
    float shadow = 0.0;
    for (int i = 0; i < 10; i++) {
        float t = float(i) / 9.0, soft = 1.5 + 7.0 * t;
        shadow = max(shadow, (1.0 - 0.35 * t) * smoothstep(soft, -soft, outside(p - sweep * t)));
    }
    shade = vec4(shadow, exp(-max(outside(p), 0.0) / (3.0 + vData.y * 0.16)), 0.0, 0.0);
}
