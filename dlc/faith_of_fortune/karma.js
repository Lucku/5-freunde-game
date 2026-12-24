// Karma (Spirit + Chance rune): Luck feeds regeneration, regeneration feeds
// Luck. 10 Luck give 0.2 HP per second, 1 HP per second gives 5 Luck.
import { hasRune } from '../../core/systems/statusEffects.js';

export const luckFromRegen = (hpPerSecond) => hpPerSecond * 5;
export const regenFromLuck = (luck) => luck * 0.02;

/** Once per second: heal what `luck` is worth. */
export function karmaHeal(player, luck) {
    if (!hasRune(player, 'cv_s_ch') || player.hp <= 0) return;
    if (typeof isChaosActive === 'function' && isChaosActive('NO_REGEN')) return;
    player.hp = Math.min(player.maxHp, player.hp + regenFromLuck(luck));
}
