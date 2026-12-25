// quads.js — instances made of vec4s, one square each.

import { FIELDS } from './list.js';

export function createQuads(device, fields = FIELDS) {
    const { gl } = device, vao = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let index = 0; index < fields / 4; index++) {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, 4, gl.FLOAT, false, fields * 4, index * 16);
        gl.vertexAttribDivisor(index, 1);
    }
    gl.bindVertexArray(null);
    let count = 0;
    return {
        load(list) {
            count = list.count;
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ARRAY_BUFFER, list.data.subarray(0, count * fields), gl.STREAM_DRAW);
        },
        draw() {
            if (!count) return;
            gl.bindVertexArray(vao);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
            gl.bindVertexArray(null);
        },
    };
}
