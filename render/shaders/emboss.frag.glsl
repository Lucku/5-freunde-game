#version 300 es
precision highp float;
// Slope and height of a character or pickup, from its cell on the form sheet:
//   a drawing     its silhouette swells like a pillow; bright details stand out
//   a height map  red = height, green = gloss, blue = glow, painted or sculpted
// Outputs: see ground.frag.
//#include cell
uniform float uPixel;   // world units per pixel of this buffer
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;

float swell(vec2 t, float width) { return clamp(cell(t, width).a * 2.0 - 1.0, 0.0, 1.0); }
float bright(vec2 t) { vec4 c = cell(t, 1.5); return dot(c.rgb, vec3(0.3, 0.5, 0.2)); }

void main() {
    vec2 t = toCell(vWorld - vPlace.xy);
    vec4 here = cell(t, vLook.z > 1.5 ? uPixel * abs(vCell.z) * 0.7 : 1.0);
    if (here.a < 0.5) discard;

    vec2 x = vec2(1.0, 0.0), y = vec2(0.0, 1.0), slope = vec2(0.0); // slope: rise per texel, as part of the full height
    float height = 0.0, gloss = vLook.y, glow = 0.0, r = vLook.w;
    if (vLook.z > 0.5) {
        float w = max(1.0, uPixel * abs(vCell.z) * 0.8); // texels per pixel
        height = here.r; gloss = vLook.z > 1.5 ? here.g : gloss * here.g; glow = here.b;
        slope = vec2(cell(t + x * w, w * 1.5).r - cell(t - x * w, w * 1.5).r, cell(t + y * w, w * 1.5).r - cell(t - y * w, w * 1.5).r) * 0.5 / w;
    } else {
        for (int i = 0; i < 3; i++) { // round edges, and a body that rises towards its middle
            float w = r * 0.18 * exp2(float(i)), d = w * 0.75;
            height += swell(t, w) / 3.0;
            slope += vec2(swell(t + x * d, w) - swell(t - x * d, w), swell(t + y * d, w) - swell(t - y * d, w)) / (6.0 * d);
        }
        slope += vec2(bright(t + x) - bright(t - x), bright(t + y) - bright(t - y)) * 0.8 / r;
    }
    vec2 n = vLook.z > 1.5 ? -slope * vCell.z / vec2(vCell.w, 1.0) * vLook.w : -slope * vCell.z * vLook.x * 0.8;
    n = vec2(n.x * vTurn.x - n.y * vTurn.y, n.x * vTurn.y + n.y * vTurn.x);
    n /= sqrt(1.0 + dot(n, n));
    n *= min(1.0, 0.85 / max(length(n), 1e-4));
    relief = vec4(n * 0.5 + 0.5, vLook.x * (0.35 + 0.65 * height) / 128.0, 0.5 * smoothstep(0.5, 0.9, cell(t, vLook.z > 1.5 ? uPixel * abs(vCell.z) : 2.0).a));
    material = vec4(gloss, glow, 0.0, 0.0);
}
