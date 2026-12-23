// noise.js — one tiling texture of smooth noise, the same on every start.
// Red, green: slope (0.5 = flat). Blue: unused. Alpha: clouds.

export const NOISE_SIZE = 256;

export function createNoise(size = NOISE_SIZE) {
    let seed = 20261223;
    const random = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    // Layers of value noise, each twice as fine and `fade` as strong as the last.
    function field(cells, layers, fade) {
        const out = new Float32Array(size * size);
        let total = 0;
        for (let l = 0, n = cells, k = 1; l < layers; l++, n *= 2, k *= fade) {
            const grid = Float32Array.from({ length: n * n }, random);
            total += k;
            for (let y = 0; y < size; y++) {
                const gy = y * n / size, y0 = Math.floor(gy), y1 = (y0 + 1) % n;
                let ty = gy - y0; ty *= ty * (3 - 2 * ty);
                for (let x = 0; x < size; x++) {
                    const gx = x * n / size, x0 = Math.floor(gx), x1 = (x0 + 1) % n;
                    let tx = gx - x0; tx *= tx * (3 - 2 * tx);
                    const top = grid[y0 * n + x0] * (1 - tx) + grid[y0 * n + x1] * tx;
                    const low = grid[y1 * n + x0] * (1 - tx) + grid[y1 * n + x1] * tx;
                    out[y * size + x] += k * (top * (1 - ty) + low * ty);
                }
            }
        }
        for (let i = 0; i < out.length; i++) out[i] /= total;
        return out;
    }
    const height = field(8, 4, 0.55), clouds = field(4, 5, 0.5);
    const bytes = new Uint8Array(size * size * 4), slope = v => Math.max(0, Math.min(255, Math.round(127.5 + v * 1400)));
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = y * size + x, right = y * size + (x + 1) % size, below = ((y + 1) % size) * size + x;
            bytes[i * 4] = slope(height[i] - height[right]);
            bytes[i * 4 + 1] = slope(height[i] - height[below]);
            bytes[i * 4 + 3] = Math.round(clouds[i] * 255);
        }
    }
    return bytes;
}
