/** Slow lava: crust islands drift on it. 0 = crust, 1 = hottest. */
float lava(vec2 p) {
    vec2 bend = (texture(uNoise, p / 520.0 + uTime * vec2(0.004, -0.003)).rg - 0.5) * 130.0;
    float a = noise((p + bend) / 330.0 + uTime * vec2(0.006, 0.004)), b = noise((p - bend).yx / 140.0 - uTime * vec2(0.008, 0.005));
    return smoothstep(0.34, 0.72, a * 0.62 + b * 0.38);
}
vec3 hot(float h) { return mix(mix(vec3(0.20, 0.035, 0.02), vec3(0.93, 0.27, 0.05), smoothstep(0.0, 0.55, h)), vec3(1.0, 0.80, 0.34), smoothstep(0.55, 1.0, h)); }
/** A pool: dark crust drifts on it, bright where it tears. 1 = in a tear. */
float torn(vec2 p) {
    vec2 bend = (texture(uNoise, p / 610.0 + uTime * vec2(0.003, -0.002)).rg - 0.5) * 150.0;
    float a = abs(noise((p + bend) / 460.0 + uTime * vec2(0.004, 0.003)) - 0.5), b = abs(noise((p - bend).yx / 290.0 - uTime * vec2(0.005, 0.003)) - 0.5);
    return max(exp(-a * 70.0), 0.7 * exp(-b * 95.0));
}
/** Colour of a pool (rgb) and how much it glows. `edge`: 1 = at its shore, where it is hottest. */
vec4 pool(vec2 p, float edge) {
    float h = max(torn(p) * 0.85, edge * 0.7);
    return vec4(mix(vec3(0.085, 0.022, 0.016), vec3(0.235, 0.048, 0.018), noise(p / 190.0)) + (hot(0.18 + 0.66 * h) - vec3(0.15, 0.03, 0.02)) * smoothstep(0.10, 0.75, h), 0.05 + 0.30 * h * h);
}
