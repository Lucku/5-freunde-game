#version 300 es
precision highp float;
// The forge, step 1: rounded shapes on top of each other, seen from above, become
// a landscape: height, distance to the silhouette (negative = inside), material
// and cracks. Four vec4 per shape, see render/forge.js.
//#include rock
#define SHAPES 48
uniform vec4 uShapes[SHAPES * 4];
uniform vec4 uGrain[8]; // of each material: noise size, noise height, crack size, crack depth
uniform float uCount;
uniform float uHalf;    // half the size of the picture; the body's radius is 1
uniform float uSeed;
in vec2 vUV;
out vec4 solid;

float outline(vec2 q, vec4 s) {
    int kind = int(s.w + 0.5);
    if (kind == 0) { // ellipse
        vec2 e = q / s.xy;
        float l = length(e);
        return l < 1e-4 ? -min(s.x, s.y) : (l - 1.0) * l / length(e / s.xy); // the distance, nearly
    }
    if (kind == 1) { vec2 d = abs(q) - s.xy + s.z; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - s.z; } // box, rounded
    if (kind == 2) { float t = clamp(q.x / s.x, 0.0, 1.0); return length(q - vec2(s.x * t, 0.0)) - mix(s.y, s.z, t); } // limb: length, thickness at both ends
    if (kind == 3) { // polygon: radius, stretch, corners
        q.y /= s.y;
        float wedge = 3.14159265 / s.z, a = atan(q.y, q.x);
        a = mod(a, 2.0 * wedge) - wedge;
        return (length(q) * cos(a) - s.x * cos(wedge)) * min(s.y, 1.0);
    }
    // bow: radius, half angle, thickness in its middle; pointed at both ends
    float a = atan(q.y, q.x), t = clamp(a / s.y, -1.0, 1.0);
    return length(q - s.x * vec2(cos(t * s.y), sin(t * s.y))) - s.z * sqrt(max(1.0 - t * t, 0.0));
}

void main() {
    vec2 p = (vUV * 2.0 - 1.0) * uHalf;
    float height = -9.0, edge = 9.0, material = 0.0;
    for (int i = 0; i < SHAPES; i++) {
        if (float(i) >= uCount) break;
        vec4 place = uShapes[i * 4], size = uShapes[i * 4 + 1], form = uShapes[i * 4 + 2], how = uShapes[i * 4 + 3];
        vec2 q = p;
        if (how.w < 0.0) q.y = abs(q.y);           // the same on both sides
        else if (how.w > 1.0) {                    // … or all around the middle
            float wedge = 6.28318531 / how.w, a = atan(q.y, q.x);
            a -= floor(a / wedge + 0.5) * wedge;
            q = length(q) * vec2(cos(a), sin(a));
        }
        q -= place.xy;
        q = vec2(q.x * place.z + q.y * place.w, q.y * place.z - q.x * place.w);
        float d = outline(q, size), into = clamp(-d / form.z, 0.0, 1.0);
        float rise = form.w < 0.5 ? sqrt(into * (2.0 - into)) : form.w < 1.5 ? into : into * into;
        if (how.y > 0.5) {                         // raised or carved: only on what is there already
            if (d < 0.0 && edge < 0.0) { height += form.y * rise; if (how.x >= 0.0) material = how.x; }
            continue;
        }
        if (how.z > 0.0) {                         // melts into its neighbours
            float h = form.x + (d < 0.0 ? form.y * rise : -d * 3.0), t = clamp(0.5 + 0.5 * (h - height) / how.z, 0.0, 1.0);
            height = mix(height, h, t) + how.z * t * (1.0 - t);
            if (t > 0.5) material = how.x;
            float s = clamp(0.5 + 0.5 * (edge - d) / how.z, 0.0, 1.0);
            edge = mix(edge, d, s) - how.z * s * (1.0 - s);
        } else {
            float h = form.x + form.y * rise;
            if (d < 0.0 && h > height) { height = h; material = how.x; }
            edge = min(edge, d);
        }
    }
    vec4 grain = uGrain[int(material + 0.5)];
    vec2 at = p + uSeed * 7.31;
    height += (clouds(at * grain.x) - 0.5) * grain.y;
    float crack = 0.0;
    if (grain.z > 0.0) {
        float wide = clouds(at * grain.z * 0.7 + 5.0); // some stay closed
        crack = smoothstep(0.075, 0.02, plates(at * grain.z + (clouds(at * grain.z * 2.0) - 0.5) * 0.5).x) * smoothstep(0.42, 0.6, wide);
        height -= crack * grain.w;
    }
    solid = vec4(height, edge, material, crack);
}
