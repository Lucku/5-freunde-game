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
        float shell = smoothstep(1.62, 1.25, q), ball = smoothstep(1.06, 0.88, q + swirl * 0.35), core = smoothstep(0.62, 0.18, q + swirl * 0.3);
        vec3 light = c * (ball * 1.5 + exp(-q * 1.7) * 0.9 * (1.0 - ball)) + vec3(1.5, 1.25, 0.95) * core;
        color = vec4(light * smoothstep(1.0, 0.75, r), shell * 0.80);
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
    } else { // a burst: rays from the middle, for muzzles and hits
        float a = atan(vUV.y, vUV.x), ray = noise(vec2(a * 0.32 + dice, dice * 3.0));
        float reach = (0.35 + 0.9 * ray) * (0.55 + 0.6 * progress);
        float f = smoothstep(reach, reach * 0.1, r) * (1.0 - progress) * (1.0 - progress);
        color = vec4((c * 1.8 + vec3(1.6) * smoothstep(0.4, 0.0, r)) * f, 0.0);
    }
}
