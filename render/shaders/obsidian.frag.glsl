#version 300 es
precision highp float;
// Blocks of obsidian. The walls lean inwards and the top shifts away from the
// middle of the view, as it would for an eye above it; both stay inside the
// footprint, which is exactly what stops a player. Compiled twice, see volcano.frag.
//#include rock
uniform vec2 uMiddle; // of the view
uniform float uTime;
in vec2 vWorld;
flat in vec4 vBox;
flat in vec4 vData;   // –, height
#ifdef COLOR
out vec4 color;
#else
layout(location = 0) out vec4 relief;
layout(location = 1) out vec4 material;
#endif

const float LEAN = 13.0, SHIFT = 10.0;

void main() {
    vec2 p = vWorld - vBox.xy, half_ = vBox.zw;
    if (max(abs(p.x) - half_.x, abs(p.y) - half_.y) > 0.0) discard;
    float room = min(1.0, min(half_.x, half_.y) / 40.0);
    // How far each wall leans: those that face the middle of the view show more.
    vec2 low = (LEAN + SHIFT * clamp((vBox.xy - half_ - uMiddle) / 560.0, -1.0, 1.0)) * room;
    vec2 high = (LEAN - SHIFT * clamp((vBox.xy + half_ - uMiddle) / 560.0, -1.0, 1.0)) * room;
    vec4 up = vec4((p + half_) / low, (half_ - p) / high);         // left, top, right, bottom: 1 = at the top
    float height = min(min(up.x, up.y), min(up.z, up.w));
    vec2 away = height == up.x ? vec2(-1, 0) : height == up.y ? vec2(0, -1) : height == up.z ? vec2(1, 0) : vec2(0, 1);
    float seed = dice(floor(vBox.xy)) * 50.0;
    vec2 n = vec2(0.0);
    vec3 c = vec3(0.0);
    float gloss = 0.9, glow = 0.0, h = 1.0;

    if (height >= 1.0) { // the top: broken glass
        vec2 q = (p - (low - high) * 0.5) / 52.0 + seed;
        vec2 facet = plates(q + (value(q * 2.1) - 0.5) * 0.35), chip = plates(q * 2.9 + 7.0);
        vec2 tilt = dice2(vec2(facet.y * 91.0, 3.0)) - 0.5;
        float rim = smoothstep(1.55, 1.0, height), line = smoothstep(0.045, 0.012, facet.x);
        n = tilt * 0.85 + (dice2(vec2(chip.y * 57.0, 5.0)) - 0.5) * 0.28 + away * rim * 0.55;
        c = mix(vec3(0.085, 0.066, 0.108), vec3(0.205, 0.160, 0.235), facet.y * 0.7 + chip.y * 0.3);
        c = mix(c, vec3(0.36, 0.30, 0.40), max(line * 0.45, rim * 0.55 * (0.5 + 0.5 * value(p * 0.12 + seed))));
        // Some of the seams still glow.
        float alive = smoothstep(0.52, 0.72, value(q * 0.9 + 21.0)), beat = 0.72 + 0.28 * sin(uTime * 1.6 + seed);
        float seam = smoothstep(0.055, 0.010, facet.x) * alive * (1.0 - rim);
        c = mix(c, mix(vec3(0.85, 0.22, 0.05), vec3(1.0, 0.66, 0.24), smoothstep(0.03, 0.0, facet.x)), seam);
        c += vec3(0.26, 0.055, 0.02) * smoothstep(0.26, 0.0, facet.x) * alive * beat;
        glow = seam * 0.75 * beat;
        gloss = 0.95;
    } else {             // the walls: columns, lit from below
        h = max(height, 0.0);
        float along = away.x != 0.0 ? p.y : p.x, column = (along + seed * 9.0) / 17.0;
        column += (value(vec2(floor(column), seed)) - 0.5) * 0.4;
        float own = dice(vec2(floor(column), seed)), bend = fract(column) - 0.5;
        n = away * 0.80 + (away.x != 0.0 ? vec2(0, 1) : vec2(1, 0)) * bend * 0.75;
        c = mix(vec3(0.060, 0.046, 0.066), vec3(0.150, 0.115, 0.145), own * 0.6 + h * 0.5) * (0.55 + 0.45 * smoothstep(0.5, 0.36, abs(bend)));
        c += vec3(0.34, 0.085, 0.02) * exp(-h * 4.2) * (0.5 + 0.5 * own);
        c = mix(c, vec3(0.34, 0.28, 0.36), smoothstep(0.86, 1.0, h) * 0.6);
        gloss = 0.45;
    }
#ifdef COLOR
    color = vec4(c, 1.0);
#else
    relief = vec4(clamp(n, -0.85, 0.85) * 0.5 + 0.5, vData.y * h / 128.0, 1.0);
    material = vec4(gloss, glow, 0.0, 0.0);
#endif
}
