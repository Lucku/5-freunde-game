#version 300 es
precision highp float;
// Shadow of the key light and darkness under characters and pickups, from their
// silhouette. Outputs and blending: see shade.frag.
//#include cell
uniform vec2 uSweep;    // where the shadow falls, per unit of height
out vec4 shade;

void main() {
    vec2 here = toCell(vWorld - vPlace.xy), sweep = toCell(uSweep * vLook.x);
    float r = vLook.z > 1.5 ? vLook.w * abs(vCell.z) : vLook.w, shadow = 0.0;
    // Characters stand on a smaller spot than they cover, so their rim stays clear.
    for (int i = 0; i < 7; i++) {
        float t = mix(0.25, 1.0, float(i) / 6.0);
        shadow = max(shadow, (1.0 - 0.35 * t) * smoothstep(0.55 - 0.3 * t, 0.85, cell(here - sweep * t, r * 0.3 * t + 1.0).a));
    }
    shade = vec4(0.0, smoothstep(0.15, 0.95, cell(here, r * 0.4).a), shadow, 0.0);
}
