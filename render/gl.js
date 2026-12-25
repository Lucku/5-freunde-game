// gl.js — the WebGL2 device: context, state cache, programs, textures, render
// targets and GPU timers. Knows nothing about the game.

// `alpha`: sprite batches are copied to the page's canvas from here.
const ATTRIBUTES = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };

/** @returns the device, or null when WebGL2 is not available */
export function createDevice(canvas, { onLost, onRestored } = {}) {
    const gl = canvas.getContext('webgl2', ATTRIBUTES);
    if (!gl) return null;

    let parallel, timerExt, hdr, bound; // rebuilt with every new context
    const programs = new Map();         // name → { vert, frag, later, handle, uniforms, units }

    function reset() {
        parallel = gl.getExtension('KHR_parallel_shader_compile');
        timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        hdr = !!gl.getExtension('EXT_color_buffer_float');
        bound = { program: null, unit: 0, textures: [], target: undefined, blend: 'none' };
        timer.reset();
    }

    // ── Programs ────────────────────────────────────────────────────────────

    function startProgram(p) {
        p.handle = gl.createProgram();
        p.uniforms = new Map();
        p.units = 0; // texture units given out
        for (const [type, source] of [[gl.VERTEX_SHADER, p.vert], [gl.FRAGMENT_SHADER, p.frag]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(p.handle, shader);
            gl.deleteShader(shader); // freed together with the program
        }
        gl.linkProgram(p.handle);
    }

    /** `later`: compile at its first use, or before that with compileNext(). */
    function addProgram(name, vert, frag, { later = false } = {}) {
        const p = { vert, frag, later, handle: null, uniforms: null };
        programs.set(name, p);
        if (!later) startProgram(p);
    }

    const pending = p => !!parallel && !gl.getProgramParameter(p.handle, parallel.COMPLETION_STATUS_KHR);
    /** What is wrong with a compiled program, or null. */
    function faultOf(name, p) {
        if (gl.getProgramParameter(p.handle, gl.LINK_STATUS)) return null;
        const logs = gl.getAttachedShaders(p.handle).map(s => gl.getShaderInfoLog(s)).filter(Boolean);
        return `shader "${name}": ${logs.join('\n') || gl.getProgramInfoLog(p.handle)}`;
    }

    /** All programs compile side by side; asking for a status earlier would block. */
    async function programsReady() {
        const started = [...programs].filter(([, p]) => p.handle);
        while (!gl.isContextLost() && started.some(([, p]) => pending(p))) await new Promise(r => setTimeout(r, 4));
        if (gl.isContextLost()) throw new Error('context lost while compiling');
        const broken = started.map(([name, p]) => faultOf(name, p)).filter(Boolean);
        if (broken.length) throw new Error(broken.join('\n'));
    }

    /** Compile one of the programs that were added for later, unless the last one is still at it. False: none are left. */
    let compiling = null;
    function compileNext() {
        if (compiling?.handle && pending(compiling)) return true;
        compiling = [...programs.values()].find(p => !p.handle);
        if (!compiling) return false;
        startProgram(compiling);
        return true;
    }

    /** Can this program be used? Waits for it. A driver may refuse one that others take. */
    function works(name) {
        const p = programs.get(name);
        if (!p.handle) startProgram(p);
        const fault = faultOf(name, p);
        if (fault) console.error('[render]', fault);
        return !fault;
    }

    /**
     * Select a program and set its uniforms: numbers are floats, arrays are
     * vectors, a Float32Array is an array of vec4, textures go to a unit each.
     */
    function use(name, values) {
        const p = programs.get(name);
        if (!p.handle) startProgram(p);
        if (bound.program !== p) { gl.useProgram(p.handle); bound.program = p; }
        for (const key in values) {
            let at = p.uniforms.get(key);
            const v = values[key];
            if (at === undefined) {
                at = { location: gl.getUniformLocation(p.handle, key), unit: 0 };
                p.uniforms.set(key, at);
                if (v.handle) { at.unit = p.units++; gl.uniform1i(at.location, at.unit); }
            }
            if (v.handle) { bindTexture(v, at.unit); continue; }
            at = at.location;
            if (typeof v === 'number') gl.uniform1f(at, v);
            else if (v instanceof Float32Array) gl.uniform4fv(at, v);
            else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
            else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
            else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
        }
    }

    // ── Textures and targets ────────────────────────────────────────────────

    const FORMATS = {
        rgba8:   [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
        rgba16f: [gl.RGBA16F],        // light with a fourth value
        rgb11f:  [gl.R11F_G11F_B10F], // light, half the size
        rg16f:   [gl.RG16F],          // distances, offsets (signed)
        rg8:     [gl.RG8],            // two fractions
    };

    function bindTexture(texture, unit = 0) {
        if (bound.textures[unit] === texture) return;
        if (bound.unit !== unit) { gl.activeTexture(gl.TEXTURE0 + unit); bound.unit = unit; }
        gl.bindTexture(gl.TEXTURE_2D, texture.handle);
        bound.textures[unit] = texture;
    }
    // Calls that change a texture work on the active unit.
    function editTexture(texture) {
        if (bound.unit !== 0) { gl.activeTexture(gl.TEXTURE0); bound.unit = 0; }
        bindTexture(texture);
    }

    /** `bytes`: RGBA content of an rgba8 texture. `mips`: with smaller copies, see shrink(). */
    function createTexture(width, height, { format = 'rgba8', filter = gl.LINEAR, wrapS = gl.CLAMP_TO_EDGE, wrapT = wrapS, bytes = null, mips = false } = {}) {
        const texture = { handle: gl.createTexture(), width, height };
        const [internal, layout, type] = FORMATS[format];
        editTexture(texture);
        gl.texStorage2D(gl.TEXTURE_2D, mips ? 1 + Math.floor(Math.log2(Math.max(width, height))) : 1, internal, width, height);
        if (bytes) {
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, layout, type, bytes);
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
        return texture;
    }

    /** Copy the top left `width` × `height` of a canvas into a texture (premultiplied). */
    function upload(texture, canvas, x = 0, y = 0, width = texture.width, height = texture.height) {
        editTexture(texture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    }

    /** Bring the smaller copies of a texture with `mips` up to date. */
    function shrink(texture) {
        editTexture(texture);
        gl.generateMipmap(gl.TEXTURE_2D);
    }

    /** `second`: format of another texture that shaders fill at the same time, as `target.second`. */
    function createTarget(width, height, { second, ...options } = {}) {
        const target = createTexture(width, height, options);
        if (second) target.second = createTexture(width, height, { format: second, mips: options.mips });
        target.framebuffer = gl.createFramebuffer();
        bindTarget(target);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.handle, 0);
        if (second) {
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, target.second.handle, 0);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        }
        return target;
    }

    /** Draw into `target`, or with null into the window's top left `width` × `height`. */
    function bindTarget(target, width = target ? target.width : canvas.width, height = target ? target.height : canvas.height) {
        if (bound.target !== target) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null);
            bound.target = target;
        }
        gl.viewport(0, target ? 0 : canvas.height - height, width, height); // the window counts from below
    }

    function free(texture) {
        if (!texture) return;
        free(texture.second);
        if (texture.framebuffer) gl.deleteFramebuffer(texture.framebuffer);
        gl.deleteTexture(texture.handle);
        bound.textures = bound.textures.map(t => (t === texture ? null : t));
        if (bound.target === texture) bound.target = undefined;
    }

    /** 'none' | 'over' (premultiplied) | 'add' | 'max'. */
    function blend(mode) {
        if (bound.blend === mode) return;
        if (mode === 'none') gl.disable(gl.BLEND);
        else {
            gl.enable(gl.BLEND);
            gl.blendEquation(mode === 'max' ? gl.MAX : gl.FUNC_ADD);
            gl.blendFunc(gl.ONE, mode === 'over' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
        }
        bound.blend = mode;
    }

    /** Fill `target` (null: the window's top left `width` × `height`) with a shader. */
    function pass(name, target, values, width, height) {
        bindTarget(target, width, height);
        use(name, { uFlip: target ? 0 : 1, ...values });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ── GPU time ────────────────────────────────────────────────────────────
    // Results arrive some frames later, so a few queries are in flight.

    const timer = {
        free: [], waiting: [], running: null,
        ms: 0, samples: 0, // latest result; how many so far
        reset() { this.free = []; this.waiting = []; this.running = null; },
        begin() {
            if (!timerExt || this.running) return;
            while (this.waiting.length && gl.getQueryParameter(this.waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
                const q = this.waiting.shift();
                if (!gl.getParameter(timerExt.GPU_DISJOINT_EXT)) {
                    this.ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
                    this.samples++;
                }
                this.free.push(q);
            }
            if (this.waiting.length > 3) return;
            this.running = this.free.pop() || gl.createQuery();
            gl.beginQuery(timerExt.TIME_ELAPSED_EXT, this.running);
        },
        end() {
            if (!this.running) return;
            gl.endQuery(timerExt.TIME_ELAPSED_EXT);
            this.waiting.push(this.running);
            this.running = null;
        },
    };

    canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault(); // or it never comes back
        onLost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
        reset();
        for (const p of programs.values()) { p.handle = null; if (!p.later) startProgram(p); }
        onRestored?.();
    });

    reset();
    return {
        gl, get hdr() { return hdr; }, // can draw into float targets
        addProgram, programsReady, compileNext, works, use, createTexture, createTarget, upload, shrink, free, bindTexture, bindTarget, blend, pass, timer,
    };
}
