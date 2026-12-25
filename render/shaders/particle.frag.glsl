#version 300 es
precision highp float;
// Alpha 0 = light on top of the picture, alpha 1 = covers it.
uniform sampler2D uNoise;
uniform sampler2D uLight; // what falls on smoke and chips
uniform vec3 uAmbient;
in vec2 vUV;
in vec2 vAt;
flat in vec4 vColor;
flat in float vKind;
flat in float vAge;
out vec4 color;

void main() {
    float r = length(vUV);
    if (r >= 1.0) discard;
    float left = 1.0 - vAge;
    if (vKind < 0.5) color = vec4(vColor.rgb * (exp(-r * r * 6.0) - 0.0025) * left * 1.6, 0.0);
    else if (vKind < 1.5) {
        float flicker = 0.7 + 0.3 * sin(vAge * 60.0 + vColor.a * 30.0);
        color = vec4(vColor.rgb * (exp(-r * r * 7.0) - 0.001) * smoothstep(0.0, 0.1, vAge) * left * flicker * 1.8, 0.0);
    } else if (vKind < 2.5) {
        float puff = texture(uNoise, vUV * 0.13 + vColor.a * 7.0).a;
        float a = smoothstep(1.0, 0.2, r + (puff - 0.5) * 0.9) * smoothstep(0.0, 0.12, vAge) * left * left * 0.42;
        color = vec4(vColor.rgb * (uAmbient + texture(uLight, vAt).rgb) * a, a);
    } else if (vKind < 3.5) {
        float corner = max(abs(vUV.x) * 1.1, abs(vUV.y) * 0.9 + vUV.x * 0.3), a = smoothstep(0.75, 0.62, corner);
        vec3 lit = vColor.rgb * (uAmbient + texture(uLight, vAt).rgb) * (0.75 + 0.5 * step(vUV.y, 0.0));
        color = vec4((lit + vec3(2.2, 0.6, 0.1) * vColor.a * exp(-vAge * 7.0)) * a, a);
    } else if (vKind < 4.5) {
        // Eaten up from the outside; white, then its own colour, then soot.
        float eaten = texture(uNoise, vUV * 0.16 + vColor.a * 5.0 - vec2(0.0, vAge * 0.1)).a * 0.9 + texture(uNoise, vUV * 0.4 + vColor.a).a * 0.35;
        float body = smoothstep(0.0, 0.22, 1.12 - r * 0.75 - vAge * 0.95 - eaten * 0.62);
        float heat = clamp(body * (1.25 - vAge * 1.5) - r * 0.25, 0.0, 1.0);
        vec3 fire = mix(vColor.rgb * 0.45, vColor.rgb * 1.3 + vec3(0.5, 0.34, 0.10) * heat * max(vColor.r, max(vColor.g, vColor.b)), heat);
        color = vec4(fire * body * smoothstep(0.95, 0.35, vAge), body * 0.65 * left);
    } else {
        float shown = smoothstep(0.0, 0.12, vAge) * smoothstep(1.0, 0.85, vAge), a;
        vec3 lit = vColor.rgb * (uAmbient + texture(uLight, vAt).rgb);
        if (vKind < 5.5) color = vec4(lit, 1.0) * smoothstep(1.0, 0.45, r) * shown * 0.85;           // flake
        else if (vKind < 6.5) {                                                                     // bubble
            a = smoothstep(0.18, 0.05, abs(r - 0.80)) * 0.55 + 0.10 + 0.9 * smoothstep(0.24, 0.08, length(vUV + vec2(0.35, 0.38)));
            color = vec4(lit, 0.7) * a * shown * smoothstep(1.0, 0.92, r);
        } else if (vKind < 7.5) {                                                                   // mote
            float blink = smoothstep(-0.2, 0.7, sin(vAge * 19.0 + vColor.a * 40.0));
            color = vec4(vColor.rgb * (exp(-r * r * 5.0) - 0.007) * shown * blink * 1.6, 0.0);
        } else if (vKind < 8.5) {                                                                   // rain
            a = vAge < 0.55 ? smoothstep(1.0, 0.0, abs(vUV.y)) * smoothstep(-1.0, 1.0, vUV.x) * 0.55 : smoothstep(0.20, 0.0, abs(r - 0.78)) * smoothstep(1.0, 0.55, vAge) * 0.6;
            color = vec4(lit, 0.8) * a;
        } else color = vec4(lit, 1.0) * exp(-dot(vUV, vUV) * 3.0) * smoothstep(1.0, 0.7, r) * shown * 0.55; // sand
    }
}
