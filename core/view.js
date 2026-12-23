// view.js — how big the picture is, in three units.
//
//   view units   what gameplay and drawing code use (`canvas.width`, mouse, HUD
//                positions). Independent of display and render resolution.
//   pixels       what is really rendered: view units × `view.unit`.
//   CSS pixels   the window (`innerWidth`, `event.clientX`).
//
// Every window shows the same height of the arena (GAMEPLAY.VIEW_HEIGHT), so a
// large monitor shows it larger instead of showing more of it.
//
// Node-safe: PlayerController imports this on the server, where nothing draws.

export const view = {
    width: 1280, height: 800,         // view units
    pixelWidth: 1280, pixelHeight: 800,
    unit: 1,                          // pixels per view unit
    scale: 1,                         // pixels per CSS pixel
    cssWidth: 1280, cssHeight: 800,
    shakeX: 0, shakeY: 0,             // this step's screen shake, set by Camera.js
};

/** Follow the window. `fixedHeight` in view units, 0 = one unit per CSS pixel. */
export function setViewSize(cssWidth, cssHeight, scale = view.scale, fixedHeight = 0) {
    const zoom = fixedHeight > 0 ? cssHeight / fixedHeight : 1; // CSS pixels per unit
    view.cssWidth = cssWidth;
    view.cssHeight = cssHeight;
    view.width = Math.round(cssWidth / zoom);
    view.height = Math.round(cssHeight / zoom);
    view.scale = scale;
    view.pixelWidth = Math.max(1, Math.round(cssWidth * scale));
    view.pixelHeight = Math.max(1, Math.round(cssHeight * scale));
    view.unit = view.pixelWidth / view.width;
}

/** Window position (`event.clientX/Y`) → view units. */
export function clientToView(clientX, clientY) {
    return { x: clientX * view.width / view.cssWidth, y: clientY * view.height / view.cssHeight };
}

/** View position → world position, through shake, co-op zoom and camera. */
export function screenToWorld(x, y, camera, zoom = 1) {
    return {
        x: (x - view.shakeX) / zoom + (camera ? camera.x : 0),
        y: (y - view.shakeY) / zoom + (camera ? camera.y : 0),
    };
}
