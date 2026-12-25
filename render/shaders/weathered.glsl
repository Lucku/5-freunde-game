// What the weather leaves on a surface, see weather.js.
uniform vec4 uWeather; // how much of it: snow, water, sand

/** `wide`, `small`: noise over some hundred and some ten units. `flat_`: 1 = level ground, 0 = a wall. */
void weathered(inout Surface s, float wide, float small, vec2 bumps, float flat_) {
    float cold = 1.0 - min(s.glow * 5.0, 1.0), low = wide * 0.72 + small * 0.28;
    if (uWeather.y > 0.0) { // wet stone is darker and shines; water stands where it is low
        float wet = uWeather.y * cold, puddle = smoothstep(0.49, 0.43, low + (1.0 - uWeather.y) * 0.22) * flat_ * cold;
        s.color *= 1.0 - 0.30 * wet;
        s.color = mix(s.color, s.color * 0.55 + vec3(0.012, 0.018, 0.026), puddle);
        s.slope *= 1.0 - 0.88 * puddle;
        s.gloss = mix(s.gloss, max(s.gloss, 0.62 + 0.36 * puddle), wet);
    }
    float snow = uWeather.x, sand = uWeather.z, much = max(snow, sand);
    if (much > 0.0) { // first in patches, then nearly everywhere; not where it is hot
        float edge = mix(0.80, 0.40, much), lies = smoothstep(edge - 0.05, edge + 0.07, low) * mix(0.35, 1.0, flat_) * cold;
        float cover = max(lies, much * 0.30 * cold);
        vec3 white = mix(vec3(0.195, 0.280, 0.390), vec3(0.345, 0.440, 0.540), 0.25 + 0.75 * small), dune = mix(vec3(0.205, 0.140, 0.072), vec3(0.385, 0.275, 0.145), 0.25 + 0.75 * small);
        s.color = mix(s.color, snow > sand ? white : dune, cover * 0.92);
        s.slope = mix(s.slope, bumps * 0.8, lies); s.gloss = mix(s.gloss, 0.12, lies);
    }
}
