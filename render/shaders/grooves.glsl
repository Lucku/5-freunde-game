
// Fine relief of flat art, taken from the drawing itself: dark lines are
// grooves, bright ones ridges. What glows has no relief.
uniform sampler2D uAlbedo;
uniform vec2 uTexel;  // one pixel of the relief buffer, 0..1
uniform float uGlow;  // brightness from which a drawing counts as glowing

float brightness(vec2 uv) {
    vec3 c = texture(uAlbedo, uv).rgb;
    return min(max(c.r, max(c.g, c.b)) * 0.5 + dot(c, vec3(0.1, 0.3, 0.1)), uGlow);
}

vec2 grooves(vec2 uv) {
    vec2 d = vec2(brightness(uv + vec2(uTexel.x, 0.0)) - brightness(uv - vec2(uTexel.x, 0.0)),
                  brightness(uv + vec2(0.0, uTexel.y)) - brightness(uv - vec2(0.0, uTexel.y)));
    return -clamp(d * 1.6, -0.45, 0.45);
}
