
// Reading one cell of the form sheet.
uniform sampler2D uSheet;
in vec2 vWorld;
flat in vec4 vPlace; // see form.vert
flat in vec4 vCell;
flat in vec4 vLook;
flat in vec3 vTurn; // cosine, sine, half the cell in texels (sculpted)

/** World offset from the centre → texels from the middle of the cell. Mirrored when the scale is negative. */
vec2 toCell(vec2 p) {
    return vec2(p.x * vTurn.x + p.y * vTurn.y, p.y * vTurn.x - p.x * vTurn.y) * vCell.z / vec2(vCell.w, 1.0);
}

/** The sheet at `t` texels from the middle, softened over `width` texels. Fades out
 *  towards the rim of the cell, so that a wide aura does not end in a square. */
vec4 cell(vec2 t, float width) {
    if (vLook.z > 1.5) // sculpted: has room around it, up to the corners
        return max(abs(t.x) / vLook.y, abs(t.y)) < vTurn.z ? textureLod(uSheet, (vCell.xy + t) / vec2(textureSize(uSheet, 0)), log2(max(width, 1.0))) : vec4(0.0);
    float rim = length(t) / (vPlace.z * vCell.z);
    if (rim >= 1.0) return vec4(0.0);
    return textureLod(uSheet, (vCell.xy + t) / vec2(textureSize(uSheet, 0)), log2(max(width, 1.0))) * smoothstep(1.0, 0.88, rim);
}
