// viewer.js — the forge viewer: any character or pickup of the game under a
// light that follows the mouse. Started with the launch option `--forge`
// (`npm run forge`). For judging art; loaded only when asked for.
//
// The settings used here are never saved.

import { view, clientToView, screenToWorld } from '../core/view.js';
import { clearStage, enterStage } from './stage.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import inspectFrag from './shaders/inspect.frag.glsl?raw';

const VIEWS = ['Lit', 'Clay', 'Slope', 'Height', 'Silhouette', 'Gloss (red), glow (green)']; // inspect.frag
const EYES = ['none', 'deuteranopia', 'protanopia', 'tritanopia'];
const COLORS = ['#ffffff', '#ffb060', '#70b0ff', '#ff5040'];
const BIOMES = ['metal', 'fire', 'ice', 'plant', 'water', 'black'];

const BASE_BOSSES = ['TANK', 'SPEEDSTER', 'SUMMONER', 'NOVA', 'RHINO', 'HYDRA', 'MAKUTA', 'GREEN_GOBLIN',
    'ZEUS', 'CLOUD_GOLEM', 'STORM_CROW', 'TORNADO_MACHINA', 'AIR_CLONE', 'TEMPEST', 'SHADOW_CLONE'];

const still = e => { Object.assign(e, { x: 1500, y: 1500, speed: 0, hp: 1e9, maxHp: 1e9 }); return e; };

function spawnPickups() {
    const rs = window.runState, x = i => 1400 + i * 50;
    for (let i = 0; i < 3; i++) { rs.goldDropX[i] = x(i); rs.goldDropY[i] = 1440; rs.goldDropTier[i] = i; rs.goldDropAngle[i] = 0; }
    for (let i = 0; i < 5; i++) { rs.powerUpX[i] = x(i); rs.powerUpY[i] = 1500; rs.powerUpType[i] = i; rs.powerUpTimer[i] = 1e9; }
    for (let i = 0; i < 2; i++) { rs.holyMaskX[i] = x(i) + 20; rs.holyMaskY[i] = 1570; rs.holyMaskIsTrueGolden[i] = i; }
    rs.cardDropX[0] = x(3); rs.cardDropY[0] = 1570; rs.cardDropScale[0] = 1; rs.cardDropKey[0] = Object.keys(COLLECTOR_CARDS)[0];
    rs.goldDropCount = 3; rs.powerUpCount = 5; rs.holyMaskCount = 2; rs.cardDropCount = 1;
}

// Everything there is: [name, function that puts it on the stage, hero].
// DLC heroes that were never bought have no save entry and cannot start.
function catalogue() {
    const bosses = [...new Set([...BASE_BOSSES, ...Object.keys(window._DLC_BOSS_REGISTRY || {})])];
    return [
        ...window.ENEMY_TYPES.map(t => [`Enemy ${t}`, () => { TestingGrounds.spawnEnemy(t); still(enemies[enemies.length - 1]); }]),
        ...window.ELITE_TYPES.map(t => [`Elite ${t.id}`, () => { TestingGrounds.spawnElite(t.id); still(enemies[enemies.length - 1]); }]),
        ...bosses.map(t => [`Boss ${t}`, () => { TestingGrounds.spawnBoss(t); still(enemies[0]); }]),
        ['Pickups', spawnPickups],
        ...Object.keys(BASE_HERO_STATS).filter(h => window.saveData[h]).map(h => [`Hero ${h}`, () => { player.y = 1500; }, h]),
    ];
}

export async function runViewer() {
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:100000;margin:0;padding:12px 16px;background:rgba(8,10,16,.85);color:#e8eef8;font:13px/1.5 monospace;border-radius:8px;pointer-events:none;';
    document.body.appendChild(box);
    document.body.classList.add('forge');
    document.head.insertAdjacentHTML('beforeend', '<style>body.forge > :not(canvas, pre) { visibility: hidden !important; }</style>'); // HUD, messages
    try {
        Object.assign(gameConfig, { lighting: 'ultra', postFX: true, pauseOnFocusLoss: false });
        const { device, lighting } = gameRenderer;
        device.addProgram('inspect', screenVert, inspectFrag);
        await device.programsReady();
        const things = catalogue(), glCanvas = document.getElementById('glCanvas');
        const state = { thing: 0, biome: 0, view: 0, eyes: 0, color: 0, zoom: 3 };
        let lamp = null, hero = null, mouse = { x: innerWidth * 0.62, y: innerHeight * 0.35 };

        async function show() {
            const [, put, wanted = 'fire'] = things[state.thing];
            if (hero !== wanted) await enterStage(hero = wanted);
            clearStage(BIOMES[state.biome]);
            const rs = window.runState;
            rs.currentWeather = null;
            rs.goldDropCount = rs.powerUpCount = rs.holyMaskCount = rs.cardDropCount = 0;
            arena.obstacles.length = arena.traps.length = arena.biomeZones.length = 0;
            // Hold the camera on the middle, wherever the hero stands.
            arena.updateCamera = () => Object.assign(arena.camera, { x: 1500 - view.width / 2, y: 1500 - view.height / 2, width: view.width, height: view.height });
            player.y = 1720; // outside the zoomed picture
            put();
        }
        function apply() {
            lighting.inspect = state.view;
            gameConfig.colorblindMode = EYES[state.eyes];
            // Really render more pixels, and show the middle of them.
            gameConfig.renderScale = state.zoom;
            glCanvas.style.transform = `scale(${state.zoom})`;
            box.textContent = `${things[state.thing][0]}   (${state.thing + 1}/${things.length})\n`
                + `← →  thing      ↑ ↓  biome: ${BIOMES[state.biome]}\n1–${VIEWS.length}  view: ${VIEWS[state.view]}\n`
                + `Z  zoom: ${state.zoom === 1 ? 'game size' : `${state.zoom}×`}      C  light colour      B  colour vision: ${EYES[state.eyes]}\nMouse moves the light. Esc: menu`;
        }
        const next = (key, list, by = 1) => { state[key] = (state[key] + by + list.length) % list.length; };

        addEventListener('mousemove', e => { mouse = { x: e.clientX, y: e.clientY }; });
        addEventListener('keydown', e => {
            e.preventDefault(); e.stopImmediatePropagation(); // the game must not react
            if (e.code === 'Escape') { location.href = location.pathname; return; } // a fresh page
            if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { next('thing', things, e.code === 'ArrowRight' ? 1 : -1); show(); }
            else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { next('biome', BIOMES, e.code === 'ArrowDown' ? 1 : -1); show(); }
            else if (e.code === 'KeyC') next('color', COLORS);
            else if (e.code === 'KeyB') next('eyes', EYES);
            else if (e.code === 'KeyZ') state.zoom = state.zoom === 3 ? 1 : 3;
            else if (VIEWS[Number(e.key) - 1]) state.view = Number(e.key) - 1;
            apply();
        }, true);

        window.forgeViewer = { things: things.map(t => t[0]), async set(changes) { Object.assign(state, changes); await show(); apply(); }, light(x, y) { mouse = { x, y }; } }; // for tests
        await show();
        apply();
        (function follow() {
            const middle = { x: innerWidth / 2, y: innerHeight / 2 };
            const at = clientToView(middle.x + (mouse.x - middle.x) / state.zoom, middle.y + (mouse.y - middle.y) / state.zoom);
            const world = screenToWorld(at.x, at.y, arena.camera);
            lamp ||= gameLights.add({ radius: 420, z: 70, intensity: 3, shadow: true, priority: 0, ttl: Infinity });
            Object.assign(lamp, world, { color: COLORS[state.color] });
            requestAnimationFrame(follow);
        })();
    } catch (e) {
        box.textContent = `Forge viewer stopped: ${e.message}`;
    }
}
