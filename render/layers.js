// layers.js — the canvas for art that is still drawn with Canvas 2D.
//
// Drawing code works in view units (core/view.js) and knows nothing about the
// real pixel size. A layer hides the difference: `canvas.width/height` report
// view units, and the few context members that ignore the transform (absolute
// transforms, shadows, filters) are scaled here. DLC code runs unchanged.

import { view } from '../core/view.js';

const inherited = (proto, name) => Object.getOwnPropertyDescriptor(proto, name);

export function createLayer(canvas) {
    const ctx = canvas.getContext('2d');
    const canvasProto = Object.getPrototypeOf(canvas);
    const ctxProto = Object.getPrototypeOf(ctx);
    const realWidth = inherited(canvasProto, 'width'), realHeight = inherited(canvasProto, 'height');
    const setTransform = ctxProto.setTransform;
    let unit = 1, blurs = true;

    // `canvas.width = …` is the old idiom for "clear"; the size is ours to set.
    Object.defineProperty(canvas, 'width',  { configurable: true, get: () => view.width,  set() { clear(); } });
    Object.defineProperty(canvas, 'height', { configurable: true, get: () => view.height, set() { clear(); } });

    ctx.setTransform = (a, b, c, d, e, f) => {
        if (typeof a === 'object') ({ a, b, c, d, e, f } = a);
        else if (a === undefined) { a = d = 1; b = c = e = f = 0; }
        setTransform.call(ctx, a * unit, b * unit, c * unit, d * unit, e * unit, f * unit);
    };
    ctx.resetTransform = () => setTransform.call(ctx, unit, 0, 0, unit, 0, 0);
    for (const name of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) {
        const real = inherited(ctxProto, name);
        Object.defineProperty(ctx, name, {
            configurable: true,
            get: () => real.get.call(ctx) / unit,
            set: name === 'shadowBlur' ? v => { real.set.call(ctx, blurs ? v * unit : 0); } : v => { real.set.call(ctx, v * unit); },
        });
    }
    const filter = inherited(ctxProto, 'filter');
    if (filter) Object.defineProperty(ctx, 'filter', {
        configurable: true,
        get: () => filter.get.call(ctx),
        set(v) { filter.set.call(ctx, String(v).replace(/([\d.]+)px/g, (_, n) => `${n * unit}px`)); },
    });

    /** Empty the layer and forget all drawing state. */
    function clear() {
        ctx.reset();
        ctx.resetTransform();
    }

    return {
        canvas, ctx,
        /** Take over the view's size. Clears the layer. */
        resize() {
            unit = view.unit;
            realWidth.set.call(canvas, view.pixelWidth);
            realHeight.set.call(canvas, view.pixelHeight);
            ctx.resetTransform();
        },
        /** Off while the lit world is drawn: real light and bloom replace the slow glows. */
        allowBlur(on) { blurs = on; if (!on) ctx.shadowBlur = 0; },
        /** World → pixels, as set up by the drawing code. */
        matrix: () => ctx.getTransform(),
        setMatrix(m) { setTransform.call(ctx, m.a, m.b, m.c, m.d, m.e, m.f); },
    };
}
