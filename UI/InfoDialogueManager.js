import { menuIcon } from './menuIcons.js';

class InfoDialogueManager {
    constructor() {
        this._queue = [];
        this._current = null;
        this._dontShowAgain = false;
    }

    // Register a dialogue to show at menu launch. Skipped if already dismissed.
    // dialogue: { id, title, body (HTML string), checkboxLabel (optional) }
    register(dialogue) {
        if (!gameConfig.dismissedDialogues) gameConfig.dismissedDialogues = [];
        if (!gameConfig.dismissedDialogues.includes(dialogue.id)) {
            this._queue.push(dialogue);
        }
    }

    // Call at end of initMenu(). On first launch (tutorial not yet seen) the
    // tutorial prompt is shown FIRST and everything else — the info-dialogue queue
    // and the post-queue startup modals (what's-new, telemetry opt-in) — is
    // deferred, so the very-first-open screen isn't cluttered.
    // acceptTutorialPrompt()/skipTutorialPrompt() set saveData.tutorial.seen and
    // re-enter this (skip calls startQueue directly; accept returns to the menu via
    // initMenu after the tutorial), at which point the queue drains normally.
    startQueue() {
        if (this._tutorialPending()) {
            this._showTutorialPrompt();
            return;
        }
        if (this._queue.length > 0) {
            this._showNext();
        } else {
            this._onQueueEmpty();
        }
    }

    _tutorialPending() {
        return typeof saveData !== 'undefined' && saveData.tutorial && !saveData.tutorial.seen;
    }

    _showTutorialPrompt() {
        const overlay = document.getElementById('tutorial-welcome-overlay');
        if (overlay) overlay.style.display = 'flex';
        setUIState('TUTORIAL_PROMPT');
        setTimeout(() => {
            const btn = document.getElementById('tutorial-accept-btn');
            if (btn) btn.focus();
        }, 50);
    }

    _showNext() {
        this._current = this._queue.shift();
        this._dontShowAgain = false;
        this._render();
        document.getElementById('info-dialogue-screen').style.display = 'flex';
        setUIState('INFO_DIALOGUE');
    }

    _render() {
        document.getElementById('info-dialogue-title').textContent = this._current.title;
        document.getElementById('info-dialogue-body').innerHTML = this._current.body;
        document.getElementById('info-dialogue-body').scrollTop = 0;
        const checkbox = document.getElementById('info-dialogue-checkbox');
        checkbox.textContent = this._current.checkboxLabel || '';
        checkbox.hidden = !this._current.checkboxLabel;
        this._updateCheckbox();
    }

    toggleCheckbox() {
        this._dontShowAgain = !this._dontShowAgain;
        this._updateCheckbox();
    }

    _updateCheckbox() {
        document.getElementById('info-dialogue-checkbox')?.setAttribute('aria-checked', this._dontShowAgain);
    }

    showNow(title, body, returnState = 'MENU') {
        this._current = { id: null, title, body };
        this._immediateReturnState = returnState;
        this._dontShowAgain = false;
        this._render();
        document.getElementById('info-dialogue-screen').style.display = 'flex';
        setUIState('INFO_DIALOGUE');
    }

    close() {
        if (!this._current) return;
        if (this._dontShowAgain && this._current.id) {
            if (!gameConfig.dismissedDialogues) gameConfig.dismissedDialogues = [];
            if (!gameConfig.dismissedDialogues.includes(this._current.id)) {
                gameConfig.dismissedDialogues.push(this._current.id);
                saveConfig();
            }
        }
        document.getElementById('info-dialogue-screen').style.display = 'none';
        this._current = null;

        if (this._immediateReturnState) {
            setUIState(this._immediateReturnState);
            this._immediateReturnState = null;
            return;
        }

        setUIState('MENU');
        if (this._queue.length > 0) {
            setTimeout(() => this._showNext(), 80);
        } else {
            this._onQueueEmpty();
        }
    }

    // Runs when the info queue is exhausted. The tutorial prompt is shown up-front
    // by startQueue() on first launch, so by now it's already resolved — hand off
    // to the deferred startup modals (what's-new, telemetry opt-in).
    _onQueueEmpty() {
        if (typeof window._runPostInfoStartupModals === 'function') {
            window._runPostInfoStartupModals();
        }
    }
}

window.infoDialogueManager = new InfoDialogueManager();

// ── Built-in dialogues ────────────────────────────────────────────────────────

const ULTIMATES = [
    ['fire', 'Fire', 'Inferno Incarnate'], ['water', 'Water', 'Ocean Form'], ['ice', 'Ice', 'Absolute Zero'],
    ['plant', 'Plant', 'Ancient Grove'], ['metal', 'Metal', 'Iron Fortress'], ['lightning', 'Lightning', 'Absolute Discharge'],
    ['gravity', 'Gravity', 'Dark Star'], ['void', 'Void', 'System Collapse'], ['spirit', 'Spirit', 'Divine Radiance'],
    ['chance', 'Chance', 'All In'], ['air', 'Air', 'Storm Incarnate'], ['sound', 'Sound', 'Grand Finale'],
    ['poison', 'Poison', 'Pandemic Protocol'],
];

infoDialogueManager.register({
    id: 'patch_notes_1_1_0',
    title: 'Version 1.1.0 patch notes',
    body: `
        <p class="m-note">April 2026</p>
        <h3>Ultimate forms</h3>
        <p>Every hero now has a unique <strong>Level 10 Ultimate</strong>. When you reach level 10, pick the transform card to unleash it:</p>
        <ul class="ultimates">${ULTIMATES.map(([icon, hero, name]) => `<li>${menuIcon(icon)}<span>${hero}: <em>${name}</em></span></li>`).join('')}</ul>
        <h3>Game feel</h3>
        <ul>
            <li>Hit flash on every enemy hit, directional death burst on kill</li>
            <li>Hit stop on heavy melee &amp; crits for satisfying impact</li>
            <li>Combo milestone animation at ×10 / ×25 / ×50 / ×100</li>
            <li>Low-HP heartbeat pulse on health bar &amp; screen vignette</li>
            <li>Poison-stacked enemies now show a visible toxic glow</li>
        </ul>
        <h3>Bug fixes</h3>
        <ul>
            <li>Void Hero ultimate (ENTROPY) now works correctly</li>
            <li>Void biome obstacles now render with the correct cyberpunk style</li>
            <li>Void special icon now shows 👻 as intended</li>
            <li>Memory shards now glow in each hero's correct color</li>
            <li>Time &amp; Love heroes now appear in correct colors in the Museum</li>
            <li>Hero voice lines are now clearly audible over music</li>
            <li>DLC menu no longer plays the battle theme</li>
        </ul>
    `,
    checkboxLabel: "Don't show this again"
});

infoDialogueManager.register({
    id: 'dlc_available_v1',
    title: 'DLCs available',
    body: `
        <p>New DLC expansions are waiting in the <strong>DLCs</strong> section of the main menu.</p>
        <p>Each expansion adds a new hero, biome, enemies, and story chapter. Head to <strong>DLCs</strong> to enable them.</p>
    `,
    checkboxLabel: "Don't show this again"
});

infoDialogueManager.register({
    id: 'cloud_save_v1',
    title: 'Cloud save',
    body: `
        <p>Your progress can now be synced across devices using a personal cloud save server.</p>
        <h3>How it works</h3>
        <p>Run the included server on any machine on your network — a Raspberry Pi works great.
            Once it's up, head to <strong>Options → Server &amp; account</strong>, enter the server address,
            create an account, and turn on <strong>Cloud sync</strong> under <strong>Cloud save</strong>.</p>
        <p>From that point on your save is uploaded automatically after every game and loaded
            fresh each time you start — on any device that can reach the server.</p>
        <h3>Conflict handling</h3>
        <p>If saves on two devices have diverged, the game will ask you which version to keep
            before the menu loads. The other copy is overwritten, so you're always in control.</p>
        <p class="m-note">The server files are in the <em>server/</em> folder of the game directory.
            See <em>server/README.md</em> for setup instructions.</p>
    `,
    checkboxLabel: "Don't show this again"
});

export { InfoDialogueManager };
export default window.infoDialogueManager;
// Class shim retired. Only the singleton
// `window.infoDialogueManager` is referenced externally; the class itself has
// zero callers outside this file.
