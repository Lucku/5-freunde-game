#version 300 es
precision highp float;
// What one point light adds. Alpha: light in the air, without the surface.
uniform sampler2D uRelief;
uniform sampler2D uMaterial;
uniform sampler2D uReach; // polar.frag
uniform float uRows;
uniform float uColumns;
in vec2 vWorld;
flat in vec4 vLight;
flat in vec4 vColor;
out vec4 light;

void main() {
    vec2 to = vLight.xy - vWorld;
    float away = length(to), q = away / vLight.w;
    if (q >= 1.0) discard;
    float fall = (1.0 - q * q) * (1.0 - q * q) / (1.0 + 3.0 * q * q);

    vec4 g = texelFetch(uRelief, ivec2(gl_FragCoord.xy), 0);
    vec2 slope = g.xy * 2.0 - 1.0;
    vec3 n = vec3(slope, sqrt(max(1.0 - dot(slope, slope), 0.0)));
    vec3 l = normalize(vec3(to, max(vLight.z - g.z * 128.0, 12.0)));
    float facing = max((dot(n, l) + 0.35) / 1.35, 0.0);
    // Highlight on smooth surfaces, seen from straight above. It is multiplied with
    // the surface's colour like all light, as on metal.
    float gloss = texelFetch(uMaterial, ivec2(gl_FragCoord.xy), 0).r;
    facing += pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), mix(8.0, 90.0, gloss)) * gloss * 5.0;
    // Nobody is lit by the light they carry inside themselves.
    facing *= mix(1.0, smoothstep(10.0, 90.0, away), smoothstep(0.1, 0.4, g.a) * (1.0 - smoothstep(0.6, 0.9, g.a)));

    float open = 1.0;
    if (vColor.w >= 0.0) {
        float column = atan(-to.y, -to.x) / 6.28318530718, row = (vColor.w + 0.5) / uRows;
        // Obstacles catch light on the side that faces it, not on the far one.
        float block = smoothstep(0.6, 0.9, g.a), depth = mix(2.0, 5.0, block), soft = mix(5.0, 45.0, block);
        float wall = 0.0, body = 0.0;
        for (int i = 0; i < 4; i++) {
            vec2 r = texture(uReach, vec2(column + (float(i) - 1.5) * 1.3 / uColumns, row)).rg;
            wall += smoothstep(soft, 0.0, (q - r.x) * vLight.w - depth);
            float behind = (q - r.y) * vLight.w;
            body += smoothstep(-2.0, 3.0, behind) * smoothstep(110.0, 0.0, behind);
        }
        open = wall * 0.25 * (1.0 - 0.6 * body * 0.25 * (1.0 - smoothstep(0.1, 0.4, g.a)));
    }
    light = vec4(vColor.rgb * (fall * facing * open), fall * open * max(vColor.r, max(vColor.g, vColor.b)));
}
