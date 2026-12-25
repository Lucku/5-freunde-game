// color.js — CSS colours as numbers, read back from a canvas once per colour.

const bytes = new Map(), linear = new Map();
let probe = null;

/** RGBA, 0..255 each. */
export function rgba(css) {
    let c = bytes.get(css);
    if (c) return c;
    if (!probe) {
        const el = document.createElement('canvas');
        el.width = el.height = 1;
        probe = el.getContext('2d', { willReadFrequently: true });
    }
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = '#000';
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    c = probe.getImageData(0, 0, 1, 1).data.slice();
    bytes.set(css, c);
    return c;
}

/** RGB as on the screen, 0..1 each. */
export const srgb = css => Array.from(rgba(css).slice(0, 3), v => v / 255);

/** RGB as amounts of light (what lighting calculates with), 0..1 each. */
export function linearRgb(css) {
    let c = linear.get(css);
    if (!c) {
        c = Array.from(rgba(css).slice(0, 3), v => {
            v /= 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        linear.set(css, c);
    }
    return c;
}
