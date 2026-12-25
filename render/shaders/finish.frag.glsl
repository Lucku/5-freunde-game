#version 300 es
precision highp float;
// The forge, step 2: the landscape becomes a picture and its shape.
//   paint  colour with worn edges and dirt in the corners, premultiplied
//   shape  height, gloss, glow, premultiplied: what emboss.frag reads
//#include rock
uniform sampler2D uSolid;
uniform vec4 uLow[8];    // of each material: colour where it is low or dirty, gloss
uniform vec4 uHigh[8];   // colour where it is high or worn, glow
uniform vec4 uCrack[8];  // colour of its cracks, their glow
uniform vec4 uGrain[8];  // see sculpt.frag
uniform float uPart; // of the landscape's texture that is in use
uniform vec2 uAt;    // the cell's corner on the sheet
uniform float uHalf;
uniform float uSeed;
in vec2 vUV;
layout(location = 0) out vec4 paint;
layout(location = 1) out vec4 shape;

float heightAt(vec2 uv, float here) { vec4 s = texture(uSolid, clamp(uv, 0.0, 1.0) * uPart); return s.y > 0.0 ? min(here, 0.0) : s.x; }

void main() {
    ivec2 from = ivec2(gl_FragCoord.xy - uAt) * 2; // four samples for each pixel
    vec4 middle = texture(uSolid, vUV * uPart);
    // How much of the sky this point sees, and how far it sticks out.
    float dark = 0.0, stick = 0.0;
    for (int i = 0; i < 24; i++) {
        float a = float(i) * 2.39996, r = 0.02 + 0.30 * sqrt((float(i) + 0.5) / 24.0);
        float rise = heightAt(vUV + vec2(cos(a), sin(a)) * r / uHalf * 0.5, middle.x) - middle.x;
        dark += clamp(rise / r, 0.0, 1.2) / 24.0;
        if (i < 10) stick += clamp(-rise / r, -0.5, 1.0) / 10.0;
    }
    vec4 colors = vec4(0.0), shapes = vec4(0.0);
    for (int i = 0; i < 4; i++) {
        vec4 s = texelFetch(uSolid, from + ivec2(i & 1, i >> 1), 0);
        if (s.y > 0.0) continue;
        int m = int(s.z + 0.5);
        vec2 p = (vUV * 2.0 - 1.0) * uHalf + uSeed * 7.31;
        float stain = clouds(p * uGrain[m].x * 0.8 + 9.0), fine = value(p * uGrain[m].x * 6.0);
        float worn = clamp(0.15 + s.x * 0.5 + (stain - 0.5) * 0.9 + stick * 0.7, 0.0, 1.0);
        vec3 c = mix(uLow[m].rgb, uHigh[m].rgb, worn) * (0.93 + 0.14 * fine);
        float shines = uHigh[m].a, own = 1.0 - min(shines, 1.0);
        c *= mix(1.0, (1.0 - 0.75 * dark) * mix(0.42, 1.0, smoothstep(0.0, 0.075, -s.y)), own); // a dark rim around it
        c = mix(c, uCrack[m].rgb, s.w);
        colors += vec4(c, 1.0) * 0.25;
        shapes += vec4(clamp(s.x, 0.0, 1.0), uLow[m].a * (1.0 - 0.6 * dark), max(shines, s.w * uCrack[m].a), 1.0) * 0.25;
    }
    paint = colors;
    shape = shapes;
}
