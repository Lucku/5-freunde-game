import { SKILL_TREE_SIZE } from '../Constants.js';
import { generateHeroSkillTree } from '../core/skillTree.js';
import { askConfirm } from './dialog.js';
import { getHeroProfile } from './heroRoster.js';
import { menuIcon } from './menuIcons.js';
import { heroSymbol, openPage, sentence } from './menuKit.js';

// What a skill improves → symbol. ULT_DAMAGE and ULT_SPEED share one.
const ICONS = {
    HEALTH: 'heart', SPEED: 'shoe', COOLDOWN: 'time', ARMOR: 'shield', PIERCE: 'arrows', SPLIT: 'arrows',
    KNOCK: 'burst', MELEE: 'fist', EXPLODE_CHANCE: 'bomb', BLAST: 'bomb', CRIT: 'target', CHARM: 'love', CHANCE_LUCK: 'clover',
};

class SkillTreeUI {
    openSkillTree() {
        if (typeof audioManager !== 'undefined') audioManager.play('menu');
        openPage('skill-tree-screen');
        this.renderSkillTree();
        document.querySelector('#skill-tree-container .is-next')?.scrollIntoView({ block: 'center' });
        if (window.setUIState) window.setUIState('SKILLTREE');
    }

    closeSkillTree() {
        document.getElementById('skill-tree-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }

    renderSkillTree() {
        const heroType = window.selectedHeroType || 'fire';
        const heroData = window.gameContext.saveData[heroType];
        const points = heroData.level - heroData.unlocked;

        document.getElementById('skill-tree-symbol').innerHTML = heroSymbol(heroType);
        document.getElementById('skill-tree-title').textContent = getHeroProfile(heroType).name
            + (heroData.prestige > 0 ? `, hard mode ${heroData.prestige}` : '');
        document.getElementById('skill-tree-progress').textContent = `${heroData.unlocked} / ${SKILL_TREE_SIZE}`;
        document.getElementById('skill-points-display').textContent = Math.max(0, points);
        document.getElementById('skill-points-fact').classList.toggle('is-gold', points > 0);

        document.getElementById('skill-tree-container').replaceChildren(...generateHeroSkillTree(heroType).map((node, index) => {
            const next = index === heroData.unlocked;
            const available = next && points > 0;
            const el = document.createElement('button');
            el.type = 'button';
            el.className = `skill-node ${index < heroData.unlocked ? 'unlocked' : available ? 'available' : 'locked'}`;
            el.classList.toggle('is-next', next);
            el.classList.toggle('milestone', (index + 1) % 10 === 0);
            el.setAttribute('aria-disabled', !available);
            el.innerHTML = `
                <span class="skill-head">${menuIcon(ICONS[node.type] || (node.type.includes('ULT') ? 'sparkle' : 'sword'))}<small>${index + 1}</small></span>
                <span>${node.desc.replace(/^MAJOR:\s*/i, '') || sentence(node.type)}</span>
            `;
            if (available) el.onclick = () => this._unlock(heroData, index);
            return el;
        }));

        // All skills unlocked: on to the next hard mode, once this one is beaten.
        const complete = heroData.unlocked >= SKILL_TREE_SIZE;
        const beaten = (heroData.maxWinPrestige ?? -1) >= heroData.prestige;
        const btn = document.querySelector('#prestige-container button');
        document.getElementById('prestige-container').style.display = complete ? '' : 'none';
        btn.disabled = !beaten;
        btn.textContent = beaten ? `Unlock hard mode ${heroData.prestige + 1}`
            : `First win story mode${heroData.prestige ? ` in hard mode ${heroData.prestige}` : ''}`;
    }

    _unlock(heroData, index) {
        heroData.unlocked++;
        if (window.saveGame) window.saveGame();
        this.renderSkillTree();
        // On to the next skill, for keyboard and controller.
        const nodes = document.getElementById('skill-tree-container').children;
        const next = nodes[Math.min(index + 1, nodes.length - 1)];
        next.focus({ preventScroll: true });
        window.focusControl?.(next);
    }

    async prestigeHero() {
        const heroType = window.selectedHeroType || 'fire';
        const heroData = window.gameContext.saveData[heroType];
        const sure = await askConfirm(`Unlock hard mode ${heroData.prestige + 1}?`,
            `The skill tree and level of ${getHeroProfile(heroType).name} go back to 0. Base stats rise for good, and enemies get harder.`,
            { yes: 'Reset and unlock', no: 'Not yet', danger: true });
        if (!sure) return;
        heroData.level = 0;
        heroData.unlocked = 0;
        heroData.prestige++;
        if (window.saveGame) window.saveGame();
        this.renderSkillTree();
    }
}

const skillTreeUI = new SkillTreeUI();
window.openSkillTree = () => skillTreeUI.openSkillTree();
window.closeSkillTree = () => skillTreeUI.closeSkillTree();
window.prestigeHero = () => skillTreeUI.prestigeHero();

// Pure generator lives in core/skillTree.js (shared with the server
// simulation, which needs the same tree to compute online heroes' stats).
window.generateHeroSkillTree = generateHeroSkillTree;

export { SkillTreeUI, skillTreeUI };
export default skillTreeUI;
