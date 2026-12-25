#version 300 es
precision highp float;
// The floor of an arena, drawn once for each biome and size:
//   red    distance to the next gap between large plates, 30 units = 1
//   green  distance to the next fine crack, 12 units = 1
//   blue   a random number of each large plate
//   alpha  slow clouds: where it is hot, worn, wet
//#include rock
uniform vec4 uMap; // corner in the world, size in units, plate size
in vec2 vUV;
out vec4 map;

void main() {
    vec2 world = uMap.xy + vUV * uMap.z, p = world / uMap.w;
    p += (vec2(clouds(p * 1.7), clouds(p.yx * 1.7 + 9.0)) - 0.5) * 0.42;
    vec2 large = plates(p), fine = plates(p * 2.6 + 31.0);
    map = vec4(large.x * uMap.w / 30.0, fine.x * uMap.w / 2.6 / 12.0, large.y, smoothstep(0.25, 0.75, clouds(world / 620.0 + 4.0)));
}
