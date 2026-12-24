import { menuIcon } from './menuIcons.js';
import { escapeHTML, openPage } from './menuKit.js';

// Title and what the ids start with. What fits nowhere lands in General.
const CATEGORIES = [
    ['Progression', /^(kill_|gold_|wave_|boss_|dmg_|combo_)/],
    ['Mastery', /^(skill_|prestige_|games_|death_)/],
    ['Story', /^(STORY_|MAKUTA_SLAYER|MAKUTA_HM_)/],
    ['Challenges', /^(DAILY_|WEEKLY_|void_)/],
    ['Online', /^online_/],
    ['General', null],
    ['Rise of the Rock', /^rock_/, true],
    ['Tournament of Thunder', /^thunder_/, true],
    ['Champions of Chaos', /^(chaos_|GRAVITY_|GALAXY_|ENTROPY_)/, true],
    ['Waker of Winds', /^(AIR_|wind_|TEMPEST_)/, true],
    ['Faith of Fortune', /^faith_/, true],
    ['Symphony of Sickness', /^sickness_/, true],
    ['Echos of Eternity', /^echo_/, true],
    ['Disciples of Deception', /^dod_/, true],
    ['Radiance of Ruin', /^ror_/, true],
];

class AchievementsUI {
    openAchievements() {
        openPage('achievements-screen');

        const unlocked = new Set(window.gameContext.saveData.global.unlockedAchievements || []);
        const all = window.ACHIEVEMENTS || [];
        const count = list => `${list.filter(a => unlocked.has(a.id)).length} / ${list.length}`;
        document.getElementById('ach-counter').textContent = count(all);

        const groups = CATEGORIES.map(([title, pattern, dlc]) => ({
            title, dlc, list: all.filter(a => pattern ? pattern.test(a.id) : !CATEGORIES.some(c => c[1]?.test(a.id))),
        })).filter(g => g.list.length);
        groups.unshift({ title: 'All', list: groups.flatMap(g => g.list) });

        const nav = document.getElementById('ach-categories'), list = document.getElementById('achievements-list');
        nav.replaceChildren();
        for (const group of groups) {
            if (group.dlc && !nav.querySelector('.m-nav-title')) nav.insertAdjacentHTML('beforeend', '<p class="m-nav-title">DLCs</p>');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.innerHTML = `${group.title}<small>${count(group.list)}</small>`;
            btn.onclick = () => {
                nav.querySelector('.active')?.classList.remove('active');
                btn.classList.add('active');
                list.innerHTML = group.list.map(a => this._row(a, unlocked.has(a.id))).join('');
                list.scrollTop = 0;
            };
            nav.append(btn);
        }
        nav.querySelector('button')?.click();

        if (window.setUIState) window.setUIState('ACHIEVEMENTS');
    }

    _row(ach, unlocked) {
        const secret = ach.hidden && !unlocked;
        return `<div class="achievement-row m-row${unlocked ? ' unlocked' : ''}">
            ${menuIcon(unlocked ? 'trophy' : 'lock')}
            <span class="m-row-text"><b>${secret ? 'Hidden achievement' : escapeHTML(ach.title)}</b><small>${secret ? 'Play on to find out' : escapeHTML(ach.desc)}</small></span>
            ${secret ? '' : `<span class="ach-reward">${escapeHTML(ach.bonus.text)}</span>`}
        </div>`;
    }

    closeAchievements() {
        document.getElementById('achievements-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }
}
const achievementsUI = new AchievementsUI();
window.openAchievements = () => achievementsUI.openAchievements();
window.closeAchievements = () => achievementsUI.closeAchievements();

export { AchievementsUI, achievementsUI };
export default achievementsUI;
