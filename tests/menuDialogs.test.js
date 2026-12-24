import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';

// The few parts of a page the menus need: ids, classes, attributes and one level of selectors.
class El {
    constructor(tag, attrs = {}, children = []) {
        this.tag = tag; this.attrs = { ...attrs }; this.children = [];
        this.style = { display: attrs.display || '', setProperty() {} };
        this.textContent = ''; this.isConnected = true;
        this.append(...children);
    }
    append(...els) { for (const el of els) { el.parent = this; this.children.push(el); } }
    replaceChildren(...els) { this.children = []; this.append(...els); }
    get classes() { return (this.className ?? this.attrs.class ?? '').split(' '); }
    get classList() {
        const set = names => { this.className = names.join(' '); };
        return {
            contains: c => this.classes.includes(c),
            add: c => set([...this.classes, c]), remove: c => set(this.classes.filter(x => x !== c)), toggle() {},
        };
    }
    toggleAttribute(name, on) { if (on) this.attrs[name] = ''; else delete this.attrs[name]; }
    matches(selector) {
        return selector.split(',').map(s => s.trim()).some(s => {
            if (s.startsWith('.')) return s.slice(1).split('.').every(c => this.classes.includes(c));
            if (s.startsWith('[')) return s.slice(1, -1) in this.attrs;
            if (s.startsWith(':not')) return true;
            return s.replace(/:not\(.*\)/, '') === this.tag;
        });
    }
    all() { return this.children.flatMap(el => [el, ...el.all()]); }
    querySelectorAll(selector) { return this.all().filter(el => el.matches(selector)); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    /** A screen is closed until something sets its display. */
    get offsetParent() {
        for (let el = this; el; el = el.parent) if (el.style.display === 'none' || (el.attrs.id && !el.style.display)) return null;
        return body;
    }
    scrollIntoView() {}
    focus() { document.activeElement = this; }
    click() { this.onclick?.(); }
}

let body, keyListeners;
const button = (label, attrs) => Object.assign(new El('button', attrs), { textContent: label });
const press = key => { const e = { key, stopPropagation: vi.fn() }; [...keyListeners].forEach(fn => fn(e)); return e; };
const settle = () => new Promise(resolve => setTimeout(resolve));

function page() {
    keyListeners = new Set();
    body = new El('body');
    vi.stubGlobal('document', {
        body, activeElement: null, documentElement: new El('html'),
        createElement: tag => new El(tag),
        getElementById: id => body.all().find(el => el.attrs.id === id) || null,
        getElementsByClassName: name => body.all().filter(el => el.classes.includes(name)),
        querySelectorAll: selector => body.querySelectorAll(selector),
    });
    vi.stubGlobal('window', {
        addEventListener: (type, fn) => keyListeners.add(fn), removeEventListener: (type, fn) => keyListeners.delete(fn),
        selectedHeroType: 'fire',
    });
    body.append(
        new El('div', { id: 'options-screen', display: 'flex' }, [
            button('Back', { 'data-back': '' }), button('Music'), button('Sound'), button('Server'),
        ]),
        new El('div', { id: 'server-config-modal', class: 'menu-dialog' }, [button('Save', { 'data-focus': '' }), button('Cancel', { 'data-back': '' })]),
        new El('div', { id: 'message-dialog', class: 'menu-dialog' }, [new El('h2'), new El('p'), new El('div', { class: 'dialog-actions' })]),
    );
}

page();
const { showMessage, askConfirm } = await import('../UI/dialog.js');
const { UIManager } = await import('../Managers/UIManager.js');
const $ = id => document.getElementById(id);
const box = () => $('message-dialog');
const labels = () => box().querySelectorAll('button').map(b => b.textContent);
const pressButton = label => box().querySelectorAll('button').find(b => b.textContent === label).click();

beforeEach(page);
afterAll(() => vi.unstubAllGlobals());

describe('messages and questions in the game', () => {
    it('a question answers with the button that was pressed', async () => {
        const yes = askConfirm('Delete map?', 'Gone for good.', { yes: 'Delete map', no: 'Keep it' });
        await settle();
        expect(box().style.display).toBe('flex');
        expect(box().querySelector('h2').textContent).toBe('Delete map?');
        expect(labels()).toEqual(['Delete map', 'Keep it']);
        pressButton('Delete map');
        expect(await yes).toBe(true);
        expect(box().style.display).toBe('none');

        const no = askConfirm('Delete map?', '', { yes: 'Delete map' });
        await settle();
        expect(box().querySelector('p').hidden).toBe(true);
        pressButton('Cancel');
        expect(await no).toBe(false);
    });

    it('preselects the harmless answer when something would be lost', async () => {
        const answer = askConfirm('Delete map?', '', { yes: 'Delete map', no: 'Keep it', danger: true });
        await settle();
        expect(document.activeElement.textContent).toBe('Keep it');
        press('Escape');
        expect(await answer).toBe(false);
    });

    it('keeps keys from the game behind while it is open, and only then', async () => {
        const message = showMessage('Saved');
        await settle();
        expect(press('w').stopPropagation).toHaveBeenCalled();
        press('Escape');
        await message;
        expect(press('w').stopPropagation).not.toHaveBeenCalled();
    });

    it('gives the focus back to the control that opened it', async () => {
        const opener = $('options-screen').children[2];
        opener.focus();
        const message = showMessage('Saved');
        await settle();
        expect(document.activeElement.textContent).toBe('OK');
        pressButton('OK');
        await message;
        expect(document.activeElement).toBe(opener);
    });

    it('shows two messages one after the other', async () => {
        const first = showMessage('First'), second = showMessage('Second');
        await settle();
        expect(box().querySelector('h2').textContent).toBe('First');
        pressButton('OK');
        await first;
        await settle();
        expect(box().querySelector('h2').textContent).toBe('Second');
        expect(box().style.display).toBe('flex');
        pressButton('OK');
        await second;
    });
});

describe('the controller and dialogs', () => {
    const marked = ui => ui._marked?.textContent;
    const start = () => { const ui = new UIManager(); ui.setUIState('OPTIONS'); return ui; };

    it('starts a dialog on its marked button', () => {
        const ui = start();
        ui.focusControl($('options-screen').children[1]);
        expect(marked(ui)).toBe('Music');
        $('server-config-modal').style.display = 'flex';
        ui.syncFocusRoot();
        expect(marked(ui)).toBe('Save');
    });

    it('stays inside the top dialog and returns to where it was', () => {
        const ui = start();
        ui.focusControl($('options-screen').children[3]);
        $('server-config-modal').style.display = 'flex';
        ui.syncFocusRoot();
        expect(ui.getFocusables().map(b => b.textContent)).toEqual(['Save', 'Cancel']);
        $('server-config-modal').style.display = 'none';
        ui.syncFocusRoot();
        expect(marked(ui)).toBe('Server');
    });

    it('a question over a dialog comes first', async () => {
        const ui = start();
        $('server-config-modal').style.display = 'flex';
        const answer = askConfirm('Sure?', '', { yes: 'Yes', no: 'No' });
        await settle();
        ui.syncFocusRoot();
        expect(ui.getTopDialog()).toBe(box());
        ui.getBackButton().click(); // B on the controller
        expect(await answer).toBe(false);
        ui.syncFocusRoot();
        expect(ui.getTopDialog()).toBe($('server-config-modal'));
        expect(marked(ui)).toBe('Save');
    });

    it('B finds the back button of the screen, and none where there is no way back', () => {
        const ui = start();
        expect(ui.getBackButton().textContent).toBe('Back');
        $('options-screen').children[0].style.display = 'none';
        expect(ui.getBackButton()).toBe(null);
    });

    it('marks the new control when a list was built anew', () => {
        const ui = start();
        const screen = $('options-screen');
        ui.focusControl(screen.children[2]);
        screen.children[2].isConnected = false;
        screen.replaceChildren(button('Back', { 'data-back': '' }), button('Music'), button('Sound, new'), button('Server'));
        ui.syncFocusRoot();
        expect(marked(ui)).toBe('Sound, new');
        expect(document.querySelectorAll('.selected')).toHaveLength(1);
    });
});
