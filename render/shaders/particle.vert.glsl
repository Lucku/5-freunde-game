#version 300 es
// One instance = one particle. The table holds how it started; where it is now
// follows from its age, so a particle costs the CPU nothing after its birth.
layout(location = 0) in vec4 aStart; // x, y, speed x, y per step
layout(location = 1) in vec4 aLife;  // born, lifetime in steps, size, kind
layout(location = 2) in vec4 aColor; // light, or paint for the kinds that are lit; random number
uniform vec4 uMatrix;   // world → picture: a, b, c, d
uniform vec2 uOffset;   //                  e, f
uniform vec2 uSize;     // size of the picture
uniform float uNow;     // steps
out vec2 vUV;
out vec2 vAt;           // place in the picture, 0..1
flat out vec4 vColor;
flat out float vKind;
flat out float vAge;    // 0..1

void main() {
    float age = uNow - aLife.x, t = age / aLife.y, kind = aLife.w, dice = aColor.a;
    vUV = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
    vColor = aColor; vKind = kind; vAge = t; vAt = vec2(0.0);
    if (age < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

    float drag = kind < 0.5 ? 0.06 : kind < 1.5 ? 0.015 : kind < 2.5 ? 0.04 : kind < 3.5 ? 0.05 : 0.10;
    float slow = exp(-drag * age);
    vec2 speed = aStart.zw * slow, at = aStart.xy + aStart.zw * (1.0 - slow) / drag;
    vec2 size = vec2(aLife.z);
    float turn = dice * 6.283;
    if (kind < 0.5) {                       // spark: a streak along its way
        float v = length(speed);
        size *= vec2(1.0 + v * 1.1, 1.0) * (1.0 - 0.6 * t);
        turn = atan(speed.y, speed.x);
    } else if (kind < 1.5) {                // ember: rises and dances
        at += vec2(sin(age * 0.07 + dice * 20.0) * 7.0 * t, -0.35 * age) + vec2(cos(age * 0.031 + dice * 40.0) * 9.0 * t, 0.0);
        size *= 1.0 - 0.5 * t;
    } else if (kind < 2.5) {                // smoke: rises, spreads
        at.y -= 0.30 * age;
        size *= 0.6 + 1.7 * sqrt(t);
        turn += age * 0.01 * (dice - 0.5) * 4.0;
    } else if (kind < 3.5) {                // chip of rock: hops
        float hop = abs(sin(min(t * 2.4, 1.0) * 3.1416)) * (0.4 + 0.6 * dice) * 16.0;
        at.y -= hop;
        size *= smoothstep(1.0, 0.75, t) * (1.0 + hop * 0.02);
        turn += age * 0.25 * (dice - 0.5) * exp(-age * 0.05);
    } else {                                // ball of fire
        size *= 0.35 + 0.9 * sqrt(t);
        turn += age * 0.03 * (dice - 0.5) * 4.0;
    }
    vec2 arm = vUV * size, world = at + vec2(arm.x * cos(turn) - arm.y * sin(turn), arm.x * sin(turn) + arm.y * cos(turn));
    vec2 pixel = uMatrix.xy * world.x + uMatrix.zw * world.y + uOffset;
    vAt = pixel / uSize;
    gl_Position = vec4(vAt * 2.0 - 1.0, 0.0, 1.0);
}
