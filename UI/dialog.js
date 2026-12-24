// Messages and questions in the game's own look. They replace alert() and confirm(),
// which a controller cannot operate. The box is #message-dialog in game.html.

let last = Promise.resolve();

/**
 * Shows a box and resolves with the `value` of the button that was pressed.
 * Further boxes wait until this one is closed.
 * Escape and B on the controller press the button marked `back`.
 */
function show(title, text, buttons) {
    last = last.then(() => new Promise(resolve => {
        const dialog = document.getElementById('message-dialog');
        const before = document.activeElement;
        dialog.querySelector('h2').textContent = title;
        dialog.querySelector('p').textContent = text;
        dialog.querySelector('p').hidden = !text;

        const onKey = e => {
            e.stopPropagation(); // the game behind must not react
            if (e.key === 'Escape') dialog.querySelector('[data-back]').click();
        };
        const close = value => {
            dialog.style.display = 'none';
            window.removeEventListener('keydown', onKey, true);
            before?.focus?.();
            resolve(value);
        };
        dialog.querySelector('.dialog-actions').replaceChildren(...buttons.map(({ label, value, look = '', back, focus }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `m-btn ${look}`;
            btn.textContent = label;
            btn.toggleAttribute('data-back', !!back);
            btn.toggleAttribute('data-focus', !!focus);
            btn.onclick = () => close(value);
            return btn;
        }));
        window.addEventListener('keydown', onKey, true);
        dialog.style.display = 'flex';
        dialog.querySelector('[data-focus]').focus();
    }));
    return last;
}

/** Something the player should know. */
export function showMessage(title, text = '') {
    return show(title, text, [{ label: 'OK', look: 'is-primary', back: true, focus: true }]);
}

/**
 * A yes-or-no question. Resolves to true or false.
 * @param {{ yes: string, no?: string, danger?: boolean }} options button texts;
 *   `danger` for what cannot be undone: "no" is preselected
 */
export function askConfirm(title, text, { yes, no = 'Cancel', danger = false }) {
    return show(title, text, [
        { label: yes, value: true, look: danger ? 'is-danger' : 'is-primary', focus: !danger },
        { label: no, value: false, back: true, focus: danger },
    ]);
}
