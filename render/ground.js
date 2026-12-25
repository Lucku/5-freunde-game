// ground.js — the floor of a biome that has its own material: plates, pools, the
// cliff around the arena, blocks, marks and the small things lying around.
// Biomes without one keep their Canvas 2D drawing.
//
// The colours go into the page's canvas like sprites; `relief` gives the light
// the same floor as slope, gloss and glow.

import { viewNow } from '../core/viewClock.js';
import { createList } from './list.js';
import { createQuads } from './quads.js';
import { VOLCANO_PROPS } from './parts/props.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import shapeVert from './shaders/shape.vert.glsl?raw';
import platesFrag from './shaders/plates.frag.glsl?raw';
import volcanoFrag from './shaders/volcano.frag.glsl?raw';
import obsidianFrag from './shaders/obsidian.frag.glsl?raw';
import markFrag from './shaders/mark.frag.glsl?raw';

export const MARGIN = 84;            // how far the camera sees over the edge
const MAP_SIZE = 2048, ROOM = MARGIN + 60;
const POOLS = 16, FLARES = 4, FLARE_TIME = 1700;
const MARK_LIFE = 60000, MARKS = 200;

/** The biomes with a material of their own. */
const FLOORS = {
    fire: { program: 'volcano', blocks: 'obsidian', plate: 138, pool: 'LAVA', props: VOLCANO_PROPS },
};

/** The same as long as the arena has the same layout. Its lists of zones and walls are replaced during play, that of its traps is not. */
export const layoutOf = arena => arena.traps;

const colored = source => source.replace('#version 300 es\n', '#version 300 es\n#define COLOR\n');

export function addGroundPrograms(device, whole) {
    device.addProgram('plates', screenVert, whole(platesFrag));
    device.addProgram('volcanoColor', screenVert, whole(colored(volcanoFrag)));
    device.addProgram('volcano', screenVert, whole(volcanoFrag));
    device.addProgram('obsidianColor', shapeVert, whole(colored(obsidianFrag)));
    device.addProgram('obsidian', shapeVert, whole(obsidianFrag));
    device.addProgram('mark', shapeVert, whole(markFrag));
}

/**
 * Small things for an arena, always the same ones for the same layout: rubble at
 * the foot of walls and at the edge, a few pieces in the open. Clear of walls,
 * traps and zones.
 */
export function scatter(arena, props) {
    let seed = 7;
    for (const o of [...arena.obstacles, ...arena.traps, ...arena.biomeZones]) seed = Math.imul(seed ^ Math.round(o.x * 10 + o.y * 7), 0x01000193) >>> 0;
    const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = list => list[Math.floor(random() * list.length)];
    const { width, height } = arena, things = [];
    const free = (x, y, r) => x > r && y > r && x < width - r && y < height - r
        && ![...arena.obstacles, ...arena.traps, ...arena.biomeZones].some(o => x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r)
        && !things.some(t => Math.hypot(t.x - x, t.y - y) < 60);
    function put(part, x, y, scale) {
        const r = part.radius * scale * 1.15;
        if (free(x, y, r)) things.push({ part, x, y, angle: random() * 6.283, scale, smokes: part === props.vent });
    }
    for (const o of arena.obstacles) {
        for (let i = 0; i < 2 + (o.w + o.h) / 130; i++) { // right at the wall
            const side = Math.floor(random() * 4), t = random(), scale = 0.5 + random() * 0.55, gap = 19 * scale;
            put(random() < 0.75 ? pick(props.rubble) : pick(props.shards),
                side === 0 ? o.x - gap : side === 1 ? o.x + o.w + gap : o.x + o.w * t, side === 2 ? o.y - gap : side === 3 ? o.y + o.h + gap : o.y + o.h * t, scale);
        }
    }
    const some = width * height / 62000;
    for (let i = 0; i < some; i++) {
        const r = random(), edge = random() < 0.35;
        let x = random() * width, y = random() * height;
        if (edge) { if (random() < 0.5) x = random() < 0.5 ? 26 : width - 26; else y = random() < 0.5 ? 26 : height - 26; }
        put(r < 0.62 ? pick(props.rubble) : r < 0.86 ? pick(props.shards) : r < 0.94 ? props.vent : props.skull, x, y, 0.6 + random() * 0.6);
    }
    return things;
}

export function createGround(device, forge) {
    const map = device.createTarget(MAP_SIZE, MAP_SIZE, { mips: true });
    const blocks = createList(256), marks = createList(MARKS), quads = { blocks: createQuads(device), marks: createQuads(device) };
    const pools = new Float32Array(POOLS * 4), flares = new Float32Array(FLARES * 4);
    let baked = '', corner = 0, size = 1, floor = null, layout = null, things = [], burnt = [], waves = [], allBlocks = false;

    function bake(key, arena) {
        if (baked === key) return;
        corner = -ROOM; size = Math.max(arena.width, arena.height) + 2 * ROOM;
        device.blend('none');
        device.pass('plates', map, { uMap: [corner, corner, size, floor.plate] });
        device.shrink(map);
        baked = key;
    }

    // What both passes of the floor read.
    function values(noise, arena, visible, back, time) {
        let n = 0;
        for (const z of arena.biomeZones) if (z.type === floor.pool && n < POOLS) pools.set([z.x + z.w / 2, z.y + z.h / 2, z.w / 2, z.h / 2], n++ * 4);
        flares.fill(0);
        const now = viewNow();
        waves = waves.filter(w => now - w.born < FLARE_TIME && now >= w.born);
        waves.slice(-FLARES).forEach((w, i) => { const t = (now - w.born) / FLARE_TIME; flares.set([w.x, w.y, 60 + 900 * t, 1.2 * (1 - t)], i * 4); });
        return {
            uPlates: map, uNoise: noise, uMap: [corner, corner, 1 / size, 0], ...back, uPools: pools, uPoolCount: n, uFlares: flares, uTime: time,
            uArena: [arena.width, arena.height, (visible.left + visible.right) / 2, (visible.top + visible.bottom) / 2],
        };
    }
    const middle = v => [(v.left + v.right) / 2, (v.top + v.bottom) / 2];

    return {
        /** Does this arena have a floor of its own? Prepares it. */
        use(arena) {
            floor = FLOORS[arena.biomeType] || null;
            if (!floor) return false;
            bake(`${arena.biomeType}:${arena.width}x${arena.height}`, arena);
            if (layout !== layoutOf(arena)) { layout = layoutOf(arena); things = scatter(arena, floor.props); burnt = []; waves = []; }
            allBlocks = arena.obstacles.every(o => o.biomeType === arena.biomeType && o.solid !== false);
            return true;
        },
        get active() { return !!floor; },
        /** Are all obstacles drawn here? Otherwise the canvas draws them all. */
        get ownsBlocks() { return !!floor && allBlocks; },
        get things() { return floor ? things : []; },
        /** Zones that are part of the floor. */
        paints: zone => !!floor && zone.type === floor.pool && globalThis.arena.biomeZones.filter(z => z.type === floor.pool).indexOf(zone) < POOLS,

        /** Soot on the ground. */
        mark(x, y, radius, strength) {
            if (burnt.length === MARKS) burnt.shift();
            burnt.push({ x, y, radius, strength, born: viewNow(), angle: Math.random() * 6.28, dice: Math.random() });
        },
        /** The gaps between the plates flare up in a wave. */
        flare(x, y) { waves.push({ x, y, born: viewNow() }); },

        /** Floor and marks, into the window. */
        color(noise, arena, view, place, time) {
            const { visible, back } = view;
            device.pass(`${floor.program}Color`, null, values(noise, arena, visible, back, time), place.uSize[0], place.uSize[1]);
            marks.count = 0;
            const now = viewNow();
            for (const m of burnt) {
                const age = (now - m.born) / MARK_LIFE;
                if (age < 0 || age >= 1 || m.x + m.radius < visible.left || m.x - m.radius > visible.right || m.y + m.radius < visible.top || m.y - m.radius > visible.bottom) continue;
                marks.add(m.x, m.y, m.radius, m.radius, m.angle, 0, m.strength * Math.min(1, (1 - age) * 3), m.dice);
            }
            if (!marks.count) return;
            device.blend('over');
            quads.marks.load(marks);
            device.use('mark', { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 1, uNoise: noise });
            quads.marks.draw();
            device.blend('none');
        },

        blockColor(arena, visible, place, time) {
            blocks.count = 0;
            for (const o of arena.obstacles) if (o.x < visible.right && o.x + o.w > visible.left && o.y < visible.bottom && o.y + o.h > visible.top) blocks.add(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, 0, 0, 0, 0);
            if (!blocks.count) return;
            quads.blocks.load(blocks);
            device.use(`${floor.blocks}Color`, { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 1, uMiddle: middle(visible), uTime: time });
            quads.blocks.draw();
        },

        /** Slope, gloss and glow of the floor. */
        relief(target, noise, arena, visible, back, time) { device.pass(floor.program, target, values(noise, arena, visible, back, time)); },
        /** … and of the blocks, drawn by the caller. */
        useBlocks(place, visible, time) { device.use(floor.blocks, { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 0, uMiddle: middle(visible), uTime: time }); },

        warmUp() {
            for (const { props } of Object.values(FLOORS)) for (const p of Object.values(props).flat()) forge.cell(p);
        },
    };
}
