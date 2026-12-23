#version 300 es
precision highp float;
// Shadow of the key light and darkness under things. Blended with MAX, so that
// overlapping shadows do not add up.
uniform vec2 uSweep;    // where the shadow falls, per unit of height
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData; // corner radius, height, kind
out vec4 shade;     // shadow of obstacles, contact, shadow of everything else

float outside(vec2 p) {
    vec2 q = abs(p) - vBox.zw;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vData.x;
}

void main() {
    vec2 p = vWorld - vBox.xy;
    vec2 sweep = uSweep * vData.y;
    // The box pulled along the sweep; the farther, the softer.
    // Characters stand on a smaller spot than they cover, so their rim stays clear.
    bool block = vData.z > 0.75;
    float inset = block ? 0.0 : vData.x * 0.3, start = block ? 0.0 : 0.25, shadow = 0.0;
    for (int i = 0; i < 10; i++) {
        float t = mix(start, 1.0, float(i) / 9.0), soft = 1.5 + 7.0 * t;
        shadow = max(shadow, (1.0 - 0.35 * t) * smoothstep(soft, -soft, outside(p - sweep * t) + inset));
    }
    float contact = exp(-max(outside(p) + inset, 0.0) / (3.0 + vData.y * 0.16));
    shade = vec4(block ? shadow : 0.0, contact, block ? 0.0 : shadow, 0.0);
}
