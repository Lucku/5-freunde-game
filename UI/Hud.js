// The HUD of a run: life, level, abilities, wave, score, gold, combo, boss.
// Its look is in hud.css. Reads the run and changes nothing in it. Writes to the
// page only what is different from the last time: this runs every step.

import { CHAOS_EFFECTS } from '../Constants.js';
import { emojiIcon, menuIcon } from './menuIcons.js';
import { heroColor, sentence } from './menuKit.js';

const LOW = 25, VERY_LOW = 10;       // percent of life
const COMBO_STEPS = [10, 25, 50, 100];

const BUFFS = { speed: ['shoe', 'Speed'], multi: ['arrows', 'More shots'], autoaim: ['target', 'Auto-aim'] };
const CHAOS = {
    INVERTED: '↔️', SLIPPERY: '🧊', GIANT_ENEMIES: '👹', TINY_PLAYER: '🐜', EXPLOSIVE_STEPS: '💣',
    DRUNK_CAM: '😵', SPEED_DEMON: '⏩', GHOST_TOWN: '👻', MELEE_ONLY: '⚔️',
};

const found = {}, shown = {};
const $ = id => found[id] ??= document.getElementById(id);

/** Calls `write` when `value` is not what was written under this name before. */
function put(name, value, write) {
    if (shown[name] === value) return;
    const before = shown[name];
    shown[name] = value;
    write(value, before);
}
const text = (id, value) => put(id, value, v => { $(id).textContent = v; });
const width = (id, percent) => put(id, Math.round(percent * 10), v => { $(id).style.width = `${v / 10}%`; });

/** Plays the CSS animation `name` once more from its start. */
function play(el, name) {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
}

/** Heroes, also those of DLCs, name their symbol by emoji: draw it like all others. */
function symbol(el) {
    if (!el.firstElementChild && el.textContent) el.innerHTML = emojiIcon(el.textContent.trim());
}

const share = (value, max) => Math.max(0, Math.min(100, value / max * 100 || 0));

// `p` = '' for player 1, 'p2-' for player 2.
function player(p, who) {
    const life = share(who.hp, who.maxHp);
    put(`${p}color`, who.type, type => { for (const el of document.querySelectorAll(p ? '#p2-hud' : '.hud:not(#p2-hud)')) el.style.setProperty('--hero', heroColor(type)); });
    width(`${p}health-fill`, life);
    width(`${p}health-ghost`, life);
    put(`${p}health-text`, `${Math.max(0, Math.ceil(who.hp))}/${who.maxHp}`, v => {
        const [now, max] = v.split('/');
        $(`${p}health-text`).innerHTML = `<b>${now}</b> / ${max}`;
    });
    put(`${p}danger`, life < VERY_LOW ? 2 : life < LOW ? 1 : 0, v => {
        const bar = $(`${p}health-fill`).parentElement.classList;
        bar.toggle('is-low', v > 0);
        bar.toggle('is-very-low', v > 1);
    });
    width(`${p}xp-fill`, share(who.xp, who.maxXp));
    text(`${p}xp-text`, `Level ${who.level}`);
    width(`${p}melee-fill`, 100 - share(who.meleeCooldown, who.meleeMaxCooldown));
    put(`${p}melee-ready`, who.meleeCooldown <= 0, v => $(`${p}melee-fill`).closest('.hud-row').classList.toggle('is-ready', v));
    // Rounded: half a degree less is nothing to repaint for.
    const seal = $(`${p}special-container`);
    put(`${p}special`, Math.round(share(who.specialCooldown, who.specialMaxCooldown)), v => seal.style.setProperty('--left', `${v}%`));
    put(`${p}special-ready`, who.specialCooldown <= 0, v => seal.classList.toggle('is-ready', v));
    symbol($(`${p}special-icon`));
}

function stats(who) {
    const values = [
        ['sword', `${who.damageMultiplier.toFixed(2)}×`, 'Damage'], ['shoe', `${who.speedMultiplier.toFixed(2)}×`, 'Speed'],
        ['timer', `${who.cooldownMultiplier.toFixed(2)}×`, 'Cooldown'], ['burst', `${(who.critChance * 100).toFixed(0)}%`, 'Critical hits'],
    ];
    put('stats', values.map(v => v[1]).join(), () => {
        $('stats-row').innerHTML = values.map(([icon, value, name]) => `<span title="${name}">${menuIcon(icon)}${value}</span>`).join('');
    });
}

function buffs(who, chaos) {
    const active = Object.keys(BUFFS).filter(id => who.buffs[id] > 0);
    put('buffs', [...active, ...chaos].join(), () => {
        $('buff-container').innerHTML = active.map(id => `<div class="buff-icon" title="${BUFFS[id][1]}">${menuIcon(BUFFS[id][0])}</div>`).join('')
            + chaos.map(id => CHAOS_EFFECTS.find(e => e.id === id)).filter(Boolean)
                .map(e => `<div class="buff-icon chaos-icon" style="--chaos:${e.color}" title="${e.name}">${emojiIcon(CHAOS[e.id] || '🌀')}</div>`).join('');
    });
}

function combo(count) {
    const el = $('combo-display');
    put('combo', count, (now, before) => {
        el.classList.toggle('is-on', now > 0);
        if (!now) return; // keeps its number while it fades
        el.innerHTML = `<b>${now}</b> combo`;
        el.style.setProperty('--size', 1 + Math.min(0.5, now / 100));
        if (now > (before || 0)) play(el, COMBO_STEPS.includes(now) ? 'is-step' : 'is-hit');
    });
}

function boss(b) {
    put('boss-on', !!b, on => { $('boss-hp-container').style.display = on ? 'block' : 'none'; });
    if (!b) return;
    text('boss-label', sentence(b.type || 'Boss'));
    const life = share(b.hp, b.maxHp);
    width('boss-hp-fill', life);
    width('boss-hp-ghost', life);
    put('boss-immune', !!b.immune, v => $('boss-hp-container').classList.toggle('is-immune', v));
}

/**
 * Show the state of the run.
 * `prestige`: hard mode level, `chaos`: active chaos effects, `foe`: the boss or null.
 */
export function updateHud(run, { prestige = 0, chaos = [], foe = null }) {
    const { player: p1, player2: p2 } = run;
    text('scoreVal', run.score);
    text('waveVal', run.wave);
    put('gold', p1.gold, (now, before) => {
        $('goldVal').textContent = now;
        if (now > before) play($('gold-display'), 'is-more');
    });
    put('prestige', prestige, v => {
        $('hm-indicator').hidden = !v;
        $('hm-indicator').textContent = `Hard mode ${v}`;
    });
    text('special-key', p1.usingGamepad ? 'Y' : 'E');
    player('', p1);
    stats(p1);
    buffs(p1, chaos);
    combo(p1.combo);
    boss(foe);

    if (!(run.isCoopMode || run.isAICompanionMode) || !p2) return;
    const p2display = p2.isDead ? 'none' : 'flex'; // game.js hides it too
    if ($('p2-hud').style.display !== p2display) $('p2-hud').style.display = p2display;
    if (!p2.isDead) player('p2-', p2);
}
