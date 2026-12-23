#version 300 es
precision highp float;
// How far the air moves the picture, in world units. Added up over all warps.
uniform sampler2D uNoise;
uniform float uTime;
in vec2 vWorld;
flat in vec4 vBox;  // centre, half size
flat in vec4 vData; // kind, strength, progress
out vec4 offset;

void main() {
    vec2 p = vWorld - vBox.xy, unit = p / vBox.zw;
    float far = length(unit);
    vec2 away = p / max(length(p), 1e-3), move = vec2(0.0);
    if (vData.x < 0.5) {        // ring, running outwards
        float d = (far - vData.z) / 0.14;
        move = away * 16.0 * exp(-d * d) * (1.0 - vData.z) * step(far, 1.0);
    } else if (vData.x < 2.5) { // rising heat, or water
        vec2 edge = smoothstep(vec2(1.0), vec2(0.8), abs(unit));
        bool heat = vData.x < 1.5;
        vec2 at = heat ? vWorld / 260.0 + vec2(0.0, uTime * 0.22) : vWorld / 420.0 + uTime * vec2(0.03, 0.05);
        move = (texture(uNoise, at).rg - 0.5) * (heat ? 9.0 : 7.0) * edge.x * edge.y;
    } else {                    // black hole: pulls the picture in and turns it
        float pull = smoothstep(1.0, 0.0, far);
        move = (away * 0.8 + vec2(-away.y, away.x) * 0.6) * pull * pull * vBox.z * 0.5 * step(0.02, far);
    }
    offset = vec4(move * vData.y, 0.0, 0.0);
}
