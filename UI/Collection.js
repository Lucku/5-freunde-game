import { computeCollectionBonuses } from '../core/collectionBonuses.js';
import { openPage, sentence } from './menuKit.js';

const TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum'];

class CollectionUI {
    getCollectionBonuses(targetType) {
        return computeCollectionBonuses(_localCollection(), targetType);
    }

    openCollection() {
        openPage('collection-screen');
        this.renderCollection();
        if (window.setUIState) window.setUIState('COLLECTION');
    }

    closeCollection() {
        document.getElementById('collection-screen').style.display = 'none';
        if (window.initMenu) window.initMenu();
    }

    renderCollection() {
        const container = document.getElementById('collection-grid');
        if (!container || typeof COLLECTOR_CARDS === 'undefined') return;

        const allKeys = Object.keys(COLLECTOR_CARDS);
        const has = key => saveData.collection.includes(key);
        document.getElementById('coll-progress-label').textContent = `${allKeys.filter(has).length} / ${allKeys.length}`;

        // One panel per enemy type, in the order of the data.
        const types = [...new Set(allKeys.map(k => k.match(/^(.*)_\d+$/)?.[1]).filter(Boolean))];
        container.innerHTML = types.filter(type => COLLECTOR_CARDS[`${type}_1`]).map(type => {
            const keys = [1, 2, 3, 4].map(i => `${type}_${i}`).filter(key => COLLECTOR_CARDS[key]);
            const found = keys.filter(has).length;
            return `<section class="coll-set m-card">
                <h2 class="m-h2">${sentence(type)}<small class="${found === keys.length ? 'is-gold' : ''}">${found} / ${keys.length}</small></h2>
                ${keys.map(key => {
                    const card = COLLECTOR_CARDS[key], tier = Number(key.at(-1));
                    return `<p class="coll-card${has(key) ? ' unlocked' : ''}" style="--tier: ${card.color}"><b>${TIERS[tier - 1]}</b><span>${has(key) ? card.desc : `Drop chance ${(card.chance * 100).toFixed(2)}%`}</span></p>`;
                }).join('')}
            </section>`;
        }).join('');
    }
}

// Helper for parsing bonus description
function parseBonusDesc(bonus) {
    if (!bonus) return "No Bonus";
    if (bonus.type === 'damage_vs')  return `+${(bonus.val * 100).toFixed(0)}% Dmg vs ${bonus.target}`;
    if (bonus.type === 'defense_vs') return `+${(bonus.val * 100).toFixed(0)}% Def vs ${bonus.target}`;
    if (bonus.type === 'xp_vs')      return `+${(bonus.val * 100).toFixed(0)}% XP vs ${bonus.target}`;
    if (bonus.type === 'crit_vs')    return `+${(bonus.val * 100).toFixed(0)}% Crit vs ${bonus.target}`;
    if (bonus.type === 'special')    return "Special Effect";
    return "Unknown Bonus";
}

const collectionUI = new CollectionUI();

function _localCollection() {
    const sd = window.gameContext.saveData;
    return (sd && sd.collection) || [];
}

// Per-frame memoization: collection data never changes mid-frame, so cache results
// by [frame, targetType] to avoid re-scanning saveData.collection on every collision.
let _gcbFrame = -1;
const _gcbCache = {};
// `player` (whose cards count — the attacker or the one hit) only matters on
// the online server, where each player brings their own collection; here
// every local player shares this save's.
window.getPlayerCollection = (_player) => _localCollection();
window.getCollectionBonuses = (t, _player) => {
    if (typeof frame !== 'undefined' && frame !== _gcbFrame) {
        _gcbFrame = frame;
        for (const k in _gcbCache) delete _gcbCache[k];
    }
    if (_gcbCache[t] === undefined) _gcbCache[t] = collectionUI.getCollectionBonuses(t);
    return _gcbCache[t];
};
window.openCollection = () => collectionUI.openCollection();
window.closeCollection = () => collectionUI.closeCollection();

export { CollectionUI, collectionUI, parseBonusDesc };
export default collectionUI;
