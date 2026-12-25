#version 300 es
precision highp float;
// Everything that shines, drawn into the lit picture. Premultiplied: alpha 0 =
// light on top, alpha 1 = covers what is there. Kinds: render/effects.js.
uniform sampler2D uNoise;
uniform sampler2D uRelief; // who stands where: marks on the ground go under them
uniform float uTime;       // seconds
in vec2 vUV;
in vec2 vAt;
flat in vec4 vBox;
flat in vec4 vData;
flat in vec4 vColor;
out vec4 color;

float noise(vec2 p) { return texture(uNoise, p).a; }

void main() {
    int kind = int(vData.y + 0.5);
    float progress = vData.z, dice = vData.w, r = length(vUV);
    vec2 p = vUV * vBox.zw; // world units from the middle
    vec3 c = vColor.rgb;
    float pixel = fwidth(p.x) + fwidth(p.y);

    if (kind == 0) { // glow
        if (r >= 1.0) discard;
        float f = 1.0 - r * r;
        color = vec4(c * f * f * exp(-3.0 * r * r), 0.0);
    } else if (kind == 1) { // shot of an enemy: a hot ball in a dark shell, so it shows on every ground
        float beat = 1.0 + 0.10 * sin(uTime * 24.0 + dice * 6.3), q = r * 2.6 / beat;
        float swirl = noise(vUV * 0.35 + vec2(uTime * 0.8, dice)) - 0.5;
        float shell = smoothstep(2.12, 1.80, q), ball = smoothstep(0.98, 0.82, q + swirl * 0.2), core = smoothstep(0.72, 0.25, q + swirl * 0.3); // the ball is as large as what hits
        vec3 light = c * (ball * 1.1 + exp(-q * 1.7) * (0.9 - 0.88 * smoothstep(0.92, 1.04, q) * smoothstep(2.15, 1.90, q)) * (1.0 - ball)) + vec3(1.5, 1.4, 1.2) * core;
        color = vec4(light * smoothstep(1.0, 0.75, r), shell * 0.98);
    } else if (kind == 2) { // comet: a head and a tail of flame, flying to the right
        float x = vUV.x, along = clamp((0.62 - x) / 1.55, 0.0, 1.0); // 0 at the head, 1 at the end of the tail
        float lick = noise(vec2(x * 0.30 + uTime * 1.9 + dice, vUV.y * 0.22 + dice * 3.0)) - 0.5;
        float y = vUV.y + lick * along * 0.95;
        float width = 0.46 * pow(1.0 - along, 0.75) * smoothstep(0.92, 0.58, x);
        float body = smoothstep(width, width * 0.35, abs(y)) * step(0.001, width);
        float hot = smoothstep(width * 0.62, 0.0, abs(y)) * smoothstep(0.75, 0.05, along);
        float halo = exp(-length(vec2((x - 0.55) * vBox.z / vBox.w, vUV.y)) * 2.4) * smoothstep(1.0, 0.7, max(abs(x), abs(vUV.y)));
        color = vec4(c * (body * (1.35 - along) + halo * 0.45) + (c * 0.6 + vec3(0.70, 0.52, 0.20) * max(c.r, max(c.g, c.b))) * hot * hot, body * 0.55 * (1.0 - along));
    } else if (kind == 3) { // blade: sweeps from one side to the other
        float a = atan(vUV.y, vUV.x), far = r * vBox.z / vColor.a; // 1 = as far as it cuts
        float edge = mix(-1.0472, 1.0472, smoothstep(0.0, 0.55, progress));
        float behind = edge - a, fade = 1.0 - smoothstep(0.45, 1.0, progress);
        if (behind < 0.0 || a < -1.0472 || far > 1.05) discard;
        float tail = exp(-behind * (1.1 + progress * 1.6)) * smoothstep(-1.0472, -0.62, a);
        float thick = 0.40 * tail * (0.35 + 0.65 * smoothstep(0.0, 0.25, behind)) + 0.02, inner = 1.0 - thick;
        float lick = noise(vec2(a * 0.5 - uTime * 1.2, far * 0.7 + dice)) - 0.5;
        float body = smoothstep(inner - 0.10, inner + 0.06, far + lick * 0.28 * (1.0 - tail)) * smoothstep(1.02, 0.985, far);
        float sharp = exp(-abs(far - 0.965) * 34.0) * tail, front = exp(-behind * 16.0) * smoothstep(0.35, 0.95, far);
        color = vec4((c * body * (0.45 + 1.1 * tail) + (c * 0.6 + vec3(1.0, 0.88, 0.55) * max(c.r, max(c.g, c.b))) * (sharp * 1.1 + front * body * 0.5)) * fade, body * 0.35 * fade * tail);
    } else if (kind == 4 || kind == 5) { // danger: round, or a box. The filling grows until it strikes
        float inside = kind == 4 ? vBox.z - 3.0 - length(p) : min(vBox.z - 3.0 - abs(p.x), vBox.w - 3.0 - abs(p.y));
        float full = kind == 4 ? vBox.z - 3.0 : min(vBox.z, vBox.w) - 3.0;
        float line = smoothstep(2.4 + pixel, 2.4, abs(inside)), edge = exp(-max(inside, 0.0) / 14.0) * step(0.0, inside);
        float filled = smoothstep(-pixel, pixel, inside - full * (1.0 - progress)), rim = exp(-abs(inside - full * (1.0 - progress)) / 3.5) * step(0.0, inside);
        float stripes = smoothstep(0.42, 0.5, abs(fract((p.x + p.y) / 26.0 - uTime * 0.5) - 0.5)) * step(0.0, inside);
        float near = smoothstep(0.75, 1.0, progress), blink = 1.0 + near * 0.6 * sin(uTime * 45.0);
        float ground = 1.0 - 0.85 * smoothstep(0.2, 0.45, texture(uRelief, vAt).a) * (1.0 - step(0.8, texture(uRelief, vAt).a));
        vec3 light = c * (line * 1.15 + edge * 0.24 + filled * (0.085 + 0.10 * near) + rim * 0.55 + stripes * 0.07) * blink;
        color = vec4(light, (0.20 + 0.12 * filled) * step(0.0, inside)) * ground * smoothstep(0.0, 0.08, progress);
    } else if (kind == 6) { // ring of a heavy blow
        float d = (r - progress) / (0.05 + 0.10 * (1.0 - progress));
        color = vec4(c * exp(-d * d) * (1.0 - progress) * (1.0 - progress) * step(r, 1.0), 0.0);
    } else if (kind == 8) { // shield: a shell of cells that drift around it
        vec2 cell = p / 11.0 + uTime * 0.25;
        cell.x += 0.5 * step(1.0, mod(cell.y, 2.0));
        vec2 q = abs(fract(cell) - 0.5);
        float walls = smoothstep(0.38, 0.49, max(q.x, q.y)), rim = smoothstep(0.70, 0.97, r) * smoothstep(1.0, 0.975, r);
        color = vec4(c * (rim * rim * rim * 1.1 + walls * (0.05 + 0.35 * rim) * step(r, 0.97)), 0.10 * rim);
    } else if (kind == 9) { // beam: from the left to the right end of its box
        float y = abs(p.y), jitter = 0.85 + 0.15 * sin(uTime * 71.0) * sin(uTime * 43.0), ends = smoothstep(-1.0, -0.97, vUV.x) * smoothstep(1.0, 0.985, vUV.x);
        float run = noise(vec2(p.x / 150.0 - uTime * 2.2, 0.3)), body = smoothstep(5.0 + pixel, 5.0 - pixel, y);
        color = vec4((c * (body * (0.55 + 0.5 * run) + exp(-y / 6.5) * 0.45 * smoothstep(1.0, 0.7, abs(vUV.y))) + vec3(2.0, 1.45, 1.2) * smoothstep(2.0, 0.6, y)) * ends * jitter, body * 0.5 * ends);
    } else if (kind == 10) { // a rock on its way down, seen from above
        vec2 lump = texture(uNoise, vUV * 0.16 + dice).rg - 0.5; float bump = noise(vUV * 0.21 + dice * 3.0) - 0.5;
        float far = r + bump * 0.34, dome = sqrt(max(1.0 - far * far, 0.0));
        float sun = clamp(dot(normalize(vec3(vUV * 0.9 + lump * 0.9, dome + 0.2)), normalize(vec3(-0.5, -0.65, 0.6))), 0.0, 1.0), crack = smoothstep(0.03, 0.0, abs(noise(vUV * 0.11 + dice * 7.0) - 0.5));
        color = vec4(c * (0.25 + 1.75 * sun) * (1.0 - 0.6 * crack), 1.0) * smoothstep(0.86, 0.82, far);
    } else if (kind == 11) { // line of an aim: thin, with dashes running along it
        float along = vUV.x * 0.5 + 0.5, y = abs(p.y), dash = smoothstep(0.62, 0.50, abs(fract(p.x / 22.0 - uTime * 1.6) - 0.5) * 2.0);
        color = vec4(c * smoothstep(1.1 + pixel, 0.4, y) * (0.45 + 0.55 * dash) * (1.0 - along * along) + c * exp(-y * 1.1) * 0.15 * (1.0 - along), 0.0);
    } else if (kind == 12) { // lightning from the left to the right end
        float t = floor(uTime * 22.0) * 0.37 + dice, x = vUV.x, ends = 1.0 - x * x;
        float bend = (noise(vec2(x * 0.22 + t, t)) - 0.5) * 1.5 + (noise(vec2(x * 0.9 + t * 2.0, t)) - 0.5) * 0.7;
        float y = abs(vUV.y - bend * ends) * vBox.w;
        color = vec4(c * exp(-y * 0.75) * 0.8 + (c * 0.5 + vec3(0.9)) * smoothstep(1.5 + pixel * 0.5, 0.2, y), 0.0) * smoothstep(1.0, 0.94, abs(x));
    } else if (kind == 13) { // reach of an aura: a ring of short strokes that wander around
        float d = abs(length(p) - (vBox.z - 3.0)), a = atan(p.y, p.x) / 6.2831853;
        float stroke = smoothstep(0.30, 0.22, abs(fract(a * 40.0 + uTime * 0.35) - 0.5));
        color = vec4(c * (smoothstep(1.4 + pixel, 0.6, d) * (0.15 + 0.85 * stroke) + exp(-d / 9.0) * 0.10 * step(length(p), vBox.z - 3.0)), 0.0);
    } else if (kind == 14) { // four corners around whoever is marked
        float a = mod(atan(vUV.y, vUV.x) + 0.7853982, 1.5707963) - 0.7853982, d = abs(r - 0.90) * vBox.z;
        float line = smoothstep(1.6 + pixel, 0.8, d) * smoothstep(0.36, 0.30, abs(a)) + smoothstep(1.6 + pixel, 0.8, abs(a) * r * vBox.z) * step(0.78, r) * step(r, 0.99) * 0.8;
        color = vec4(c * line, 0.0);
    } else if (kind == 15) { // a shock that runs over the ground: the band is as wide as it hurts
        float d = length(p) - (vBox.z - 26.0), a = atan(p.y, p.x), torn = noise(vec2(a * 3.0, length(p) * 0.03 + uTime * 0.6));
        float band = smoothstep(25.0 + pixel, 25.0 - pixel, abs(d)), front = exp(-abs(d - 6.0 + torn * 10.0) / 4.0);
        color = vec4(c * band * (0.10 + 0.30 * torn + front * 1.1), band * 0.16);
    } else { // a burst: rays from the middle, for muzzles and hits
        float a = atan(vUV.y, vUV.x), ray = noise(vec2(a * 0.32 + dice, dice * 3.0));
        float reach = (0.35 + 0.9 * ray) * (0.55 + 0.6 * progress);
        float f = smoothstep(reach, reach * 0.1, r) * (1.0 - progress) * (1.0 - progress);
        color = vec4((c * 1.8 + vec3(1.6) * smoothstep(0.4, 0.0, r)) * f, 0.0);
    }
}
