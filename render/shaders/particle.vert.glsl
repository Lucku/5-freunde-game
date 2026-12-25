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
uniform vec2 uMiddle;   // of the view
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

    float drag = kind < 0.5 ? 0.06 : kind < 1.5 ? 0.015 : kind < 2.5 ? 0.04 : kind < 3.5 ? 0.05 : kind < 4.5 ? 0.10 : 0.0001;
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
    } else if (kind < 4.5) {                // ball of fire
        size *= 0.35 + 0.9 * sqrt(t);
        turn += age * 0.03 * (dice - 0.5) * 4.0;
    } else if (kind < 5.5) {                // flake: sways, and is smaller the nearer it is to the ground
        at += vec2(sin(age * 0.030 + dice * 40.0), cos(age * 0.023 + dice * 70.0)) * 8.0;
        size *= (1.25 - 0.5 * t) * vec2(1.0, 0.45 + 0.55 * abs(sin(age * 0.045 * (0.6 + dice) + dice * 9.0))); // it tumbles
        turn += age * 0.05 * (dice - 0.5);
    } else if (kind < 6.5) {                // bubble: comes nearer until it bursts
        at += vec2(sin(age * 0.05 + dice * 40.0) * 3.0, 0.0);
        size *= 0.55 + 0.45 * t + 0.5 * smoothstep(0.95, 1.0, t);
        turn = 0.0;
    } else if (kind < 7.5) {                // mote: wanders about
        at += vec2(sin(age * 0.017 + dice * 40.0), cos(age * 0.013 + dice * 90.0)) * 26.0 + vec2(sin(age * 0.041 + dice * 70.0), cos(age * 0.047 + dice * 30.0)) * 7.0;
    } else if (kind < 8.5) {                // rain: comes down on its place, then a ring runs from there
        float left = max(0.55 - t, 0.0) * aLife.y;
        at = aStart.xy - aStart.zw * left;
        if (t < 0.55) { size *= vec2(9.0, 0.7); turn = atan(aStart.w, aStart.z); } else { size *= 0.8 + (t - 0.55) * 9.0; turn = 0.0; }
    } else {                                // sand: blown along
        at.y += sin(age * 0.08 + dice * 40.0) * 5.0;
        size *= vec2(7.0 + 5.0 * dice, 0.8);
        turn = atan(aStart.w, aStart.z);
    }
    if (kind > 4.5 && kind < 5.5 || kind > 8.5) { // some of it is near the eye: larger, and it moves past faster
        float near = step(0.80, fract(dice * 13.7)) * 0.45;
        at += (at - uMiddle) * near; size *= 1.0 + near * 3.2; vColor.rgb *= 1.0 - near * 0.5;
    }
    vec2 arm = vUV * size, world = at + vec2(arm.x * cos(turn) - arm.y * sin(turn), arm.x * sin(turn) + arm.y * cos(turn));
    vec2 pixel = uMatrix.xy * world.x + uMatrix.zw * world.y + uOffset;
    vAt = pixel / uSize;
    gl_Position = vec4(vAt * 2.0 - 1.0, 0.0, 1.0);
}
