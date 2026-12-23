#version 300 es
precision highp float;
// Forge viewer: what the lighting knows about the picture.
uniform sampler2D uRelief;
uniform sampler2D uMaterial;
uniform sampler2D uShade;
uniform sampler2D uLight;
uniform vec3 uSun;
uniform float uView; // 1 clay, 2 slope, 3 height, 4 silhouette, 5 gloss and glow
in vec2 vUV;
out vec4 color;

void main() {
    vec4 g = texture(uRelief, vUV), shade = texture(uShade, vUV), light = texture(uLight, vUV);
    vec2 slope = g.xy * 2.0 - 1.0, material = texture(uMaterial, vUV).rg;
    vec3 n = vec3(slope, sqrt(max(1.0 - dot(slope, slope), 0.0)));
    float sun = 1.0 - max(shade.r * (1.0 - smoothstep(0.6, 0.9, g.a)), shade.b * (1.0 - smoothstep(0.05, 0.4, g.a)));
    vec3 c = 0.16 * (0.35 + 0.6 * sun * max(dot(n, uSun), 0.0) / uSun.z + light.rgb);
    if (uView > 1.5) c = n * 0.5 + 0.5;
    if (uView > 2.5) c = vec3(g.z);
    if (uView > 3.5) c = vec3(g.a < 0.25 ? 0.5 : 0.0);
    if (uView > 4.5) c = vec3(material, 0.0);
    color = vec4(c, 1.0);
}
