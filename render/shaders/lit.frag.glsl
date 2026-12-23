#version 300 es
precision highp float;
// Drawing + light = picture in HDR.
uniform sampler2D uAlbedo; // the world as drawn
uniform sampler2D uRelief;
uniform sampler2D uMaterial; // gloss, glow
uniform sampler2D uShade;
uniform sampler2D uLight;
uniform sampler2D uNoise;
uniform vec4 uInverse;       // picture → world
uniform vec2 uInverseOffset;
uniform vec2 uSize;
uniform vec3 uAmbient;
uniform vec3 uKey;
uniform vec3 uSun;    // direction to the key light
uniform float uGlow;  // brightness from which a drawing counts as glowing
uniform vec4 uFog;    // colour, density
uniform vec3 uShafts;
uniform float uTime;  // seconds
in vec2 vUV;
out vec4 color;

vec3 toLinear(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }

void main() {
    vec3 drawn = texture(uAlbedo, vUV).rgb;
    vec4 g = texture(uRelief, vUV);
    vec2 slope = g.xy * 2.0 - 1.0;
    vec3 n = vec3(slope, sqrt(max(1.0 - dot(slope, slope), 0.0)));
    vec4 shade = texture(uShade, vUV);
    vec4 points = texture(uLight, vUV);

    float onGround = 1.0 - smoothstep(0.05, 0.4, g.a), low = 1.0 - smoothstep(0.6, 0.9, g.a);
    float sun = 1.0 - max(shade.r * low, shade.b * onGround);
    float key = max(dot(n, uSun), 0.0) / uSun.z;
    vec2 material = texture(uMaterial, vUV).rg;
    key += pow(max(dot(n, normalize(uSun + vec3(0.0, 0.0, 1.0))), 0.0), mix(8.0, 90.0, material.r)) * material.r * 3.0;
    vec3 light = (uAmbient + uKey * key * sun) * (1.0 - 0.55 * shade.g * onGround) + points.rgb;
    // Characters stand out from the ground, unless they are bright already.
    light *= 1.0 + 0.3 * smoothstep(0.2, 0.5, g.a) * low * (1.0 - max(drawn.r, max(drawn.g, drawn.b)));

    // Bright drawings are light sources: shots, eyes, health bars, numbers.
    vec3 surface = toLinear(drawn);
    float glow = smoothstep(uGlow, 1.0, max(drawn.r, max(drawn.g, drawn.b)));
    // Bodies are lit even if they are bright; what shines on them is painted as such.
    float shines = material.g * smoothstep(0.55, 0.95, max(drawn.r, max(drawn.g, drawn.b)));
    glow = max(glow * (1.0 - 0.85 * smoothstep(0.2, 0.5, g.a) * low), shines);
    // All of them by the same amount, or symbols would fade into their background.
    vec3 lit = surface * mix(light, vec3(1.2 + 1.8 * shines), glow);
    // The edges of blocks catch a little light, so black walls show on black ground.
    lit += (0.03 * uAmbient + 0.02 * points.rgb) * (1.0 - low) * dot(slope, slope);

    vec2 p = vUV * uSize, world = uInverse.xy * p.x + uInverse.zw * p.y + uInverseOffset;
    if (uFog.a > 0.0) {
        float a = texture(uNoise, world / 1500.0 + uTime * vec2(0.006, 0.0035)).a;
        float b = texture(uNoise, world.yx / 640.0 - uTime * vec2(0.009, 0.004)).a;
        float density = min(uFog.a * 2.0 * smoothstep(0.35, 0.75, a * 0.6 + b * 0.4), 0.5);
        vec3 air = uFog.rgb * (0.55 * uAmbient + 0.25 * uKey) + points.rgb / max(max(points.r, max(points.g, points.b)), 1e-3) * points.a * 0.12;
        lit = mix(lit, air, density * (1.0 - 0.7 * glow) * (0.4 + 0.6 * onGround)); // over characters less
    }
    if (uShafts.r + uShafts.g + uShafts.b > 0.0) {
        float across = dot(world, vec2(-uSun.y, uSun.x)) / length(uSun.xy);
        float band = texture(uNoise, vec2(across / 1700.0, 0.31 + uTime * 0.0025)).a * texture(uNoise, vec2(across / 610.0, 0.77 - uTime * 0.004)).a;
        lit += uShafts * smoothstep(0.15, 0.6, band) * (0.4 + 0.6 * sun);
    }
    color = vec4(lit, 1.0);
}
