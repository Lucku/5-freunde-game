/**
 * A part of a character or prop for the forge. `radius` of the body in world
 * units, `half` the size of the picture in radii, `detail` texels per unit.
 */
export const part = (name, { radius, half, detail = 5, seed = 0 }, build) => ({ name, radius, half, detail, seed, build });
