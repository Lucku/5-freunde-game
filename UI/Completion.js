import { CompletionMenu } from '../CompletionMenu.js';
import { openPage } from './menuKit.js';

class CompletionUI {
    open() {
        openPage('completion-screen');
        window.completionMenu = new CompletionMenu();
        window.completionMenu.resetFilter();
        window.completionMenu.render();
        if (window.setUIState) window.setUIState('COMPLETION');
    }

    close() {
        document.getElementById('completion-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }
}

const completionUI = new CompletionUI();

window.openCompletion = () => completionUI.open();
window.closeCompletion = () => completionUI.close();

export { CompletionUI, completionUI };
export default completionUI;
