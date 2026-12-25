// ground.js — the floor of an arena: its material, the zones on it, the edge,
// blocks, marks and the small things lying around. What each biome looks like:
// floors.js. Biomes without a floor there keep their Canvas 2D drawing.
//
// The colours go into the page's canvas like sprites; the relief passes give the
// light the same floor as slope, gloss and glow.

import { viewNow } from '../core/viewClock.js';
import { createList } from './list.js';
import { createQuads } from './quads.js';
import { FLOORS, floorOf, TRAPS, ZONES, ZONE_KINDS } from './floors.js';
import { OBSTACLE_HEIGHT } from './scene.js';
import screenVert from './shaders/screen.vert.glsl?raw';
import shapeVert from './shaders/shape.vert.glsl?raw';
import platesFrag from './shaders/plates.frag.glsl?raw';
import floorFrag from './shaders/floor.frag.glsl?raw';
import blockFrag from './shaders/block.frag.glsl?raw';
import trapFrag from './shaders/trap.frag.glsl?raw';
import zoneFrag from './shaders/zone.frag.glsl?raw';
import markFrag from './shaders/mark.frag.glsl?raw';

export const MARGIN = 84;            // how far the camera sees over the edge
const MAP_SIZE = 2048, ROOM = MARGIN + 60;
const POOLS = 16, FLARES = 4, FLARE_TIME = 1700;
const GUEST_TIME = 11000, GUEST_WAY = 1900; // somebody passes below: how long, how far
const DRIFT = 6, DRIFT_WIDTH = 74; // zones/base.glsl: what the wind blows against a wall
const MARK_LIFE = 60000, MARKS = 200;
const BLOOMS = 40, BLOOM_LIFE = 9000, BLOOM_STEP = 74; // flowers that open where a hero has walked
export const SPIKES_WARN = 160, SPIKES_COME = 200; // Trap.update

/** The same as long as the arena has the same layout. Its lists of zones and walls are replaced during play, that of its traps is not. */
export const layoutOf = arena => arena.traps;

const colored = source => source.replace('#version 300 es\n', '#version 300 es\n#define COLOR\n');

export function addGroundPrograms(device, whole) {
    device.addProgram('plates', screenVert, whole(platesFrag));
    device.addProgram('mark', shapeVert, whole(markFrag));
    const both = (name, vert, source, more) => { // once for the drawing, once for the light
        device.addProgram(`${name} color`, vert, whole(colored(source)), more);
        device.addProgram(name, vert, whole(source), more);
    };
    for (const [name, kinds] of Object.entries(ZONE_KINDS)) both(`${name} zone`, shapeVert, zoneFrag.replace('//#include kinds', () => kinds), { later: name !== 'base' });
    both('trap', shapeVert, trapFrag);
    // Most floors compile while the main menu is up: a start with all of them would take seconds.
    for (const [name, { source, first }] of Object.entries(FLOORS)) {
        const own = frame => frame.replace('//#include biome', () => source);
        both(`${name} floor`, screenVert, own(floorFrag), { later: !first });
        both(`${name} block`, shapeVert, own(blockFrag), { later: !first });
    }
}
const programsOf = name => [`${name} floor color`, `${name} floor`, `${name} block color`, `${name} block`];

const fade = t => Math.max(0, Math.min(1, t));

/** What one sees of a trap right now: direction and two numbers, see trap.frag. The times are those of Trap.update. */
export function trapState(t, target) {
    switch (t.type) {
        case 'CONVEYOR': return [Math.atan2(t.vy, t.vx), 0, 0];
        case 'SPIKE': { // they peep out before they come, shoot up, and sink back
            const warn = fade((t.timer - SPIKES_WARN) / (SPIKES_COME - SPIKES_WARN));
            if (t.active) return [0, 0.25 + 0.75 * fade((t.timer + 1) / 5), 1];
            return [0, Math.max(fade(1 - t.timer / 16), warn > 0 ? 0.10 + 0.15 * warn : 0), warn];
        }
        case 'TURRET': return [target ? Math.atan2(target.y - t.y - t.h / 2, target.x - t.x - t.w / 2) : 0, fade(t.timer / 120), fade(1 - t.timer / 14)];
        case 'LASER_BEAM': return [t.angle % (2 * Math.PI), 0, 0];
        case 'TELEPORTER': return [0, t.active ? 1 : 0.98 * fade(1 - t.timer / 180), 0];
        default: return [0, 0, 0];
    }
}

/**
 * Small things for an arena, always the same ones for the same layout: common
 * ones at the foot of walls and at the edge, a few pieces in the open. Clear of
 * walls, traps, zones and the places that are `taken`.
 */
export function scatter(arena, props, taken = []) {
    let seed = 7;
    for (const o of [...arena.obstacles, ...arena.traps, ...arena.biomeZones]) seed = Math.imul(seed ^ Math.round(o.x * 10 + o.y * 7), 0x01000193) >>> 0;
    const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = list => list[Math.floor(random() * list.length)];
    const { width, height } = arena, things = [];
    const free = (x, y, r) => x > r && y > r && x < width - r && y < height - r
        && ![...arena.obstacles, ...arena.traps, ...arena.biomeZones, ...taken].some(o => x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r)
        && !things.some(t => Math.hypot(t.x - x, t.y - y) < 60);
    function put(part, x, y, scale) {
        const r = part.radius * scale * 1.15;
        if (free(x, y, r)) things.push({ part, x, y, angle: random() * 6.283, scale, smokes: part === props.smokes });
    }
    for (const o of arena.obstacles) {
        for (let i = 0; i < 2 + (o.w + o.h) / 130; i++) { // right at the wall
            const side = Math.floor(random() * 4), t = random(), scale = 0.5 + random() * 0.55, gap = 19 * scale;
            put(random() < 0.75 ? pick(props.common) : pick(props.other),
                side === 0 ? o.x - gap : side === 1 ? o.x + o.w + gap : o.x + o.w * t, side === 2 ? o.y - gap : side === 3 ? o.y + o.h + gap : o.y + o.h * t, scale);
        }
    }
    const some = width * height / 62000;
    for (let i = 0; i < some; i++) {
        const r = random(), edge = random() < 0.35;
        let x = random() * width, y = random() * height;
        if (edge) { if (random() < 0.5) x = random() < 0.5 ? 26 : width - 26; else y = random() < 0.5 ? 26 : height - 26; }
        put(r < 0.62 ? pick(props.common) : r < 0.86 ? pick(props.other) : r < 0.94 ? props.special : props.rare, x, y, 0.6 + random() * 0.6);
    }
    return things;
}

const lists = new Map();
const looseOf = floor => { if (!lists.has(floor)) lists.set(floor, [...new Set(Object.values(floor.props).flat())]); return lists.get(floor); };

/** `lies`: what the weather has left on the ground, see weather.js. */
export function createGround(device, forge, lies = [0, 0, 0, 0]) {
    const map = device.createTarget(MAP_SIZE, MAP_SIZE, { mips: true });
    const quadsOf = capacity => ({ list: createList(capacity), quads: createQuads(device) });
    const marks = quadsOf(MARKS), zones = Object.keys(ZONE_KINDS).map(name => ({ name, ...quadsOf(name === 'base' ? 160 : 512) })), traps = quadsOf(64), blocks = new Map(); // blocks: name of a floor, or null = drawn on the canvas → quads
    const pools = new Float32Array(POOLS * 4), flares = new Float32Array(FLARES * 4);
    let baked = '', corner = 0, size = 1, name = null, floor = null, layout = null, things = [], burnt = [], waves = [];
    let guest = null, nextGuest = 0, blooms = [];
    const mood = [0, 0, 0, 0], usable = new Map(); // floor → does this driver take its shaders?
    let felt = viewNow();

    function usableFloor(of) {
        if (!usable.has(of)) usable.set(of, programsOf(of).every(device.works));
        return usable.get(of);
    }
    /** What the rules of a biome know about itself: lists of its zones, wind, beat. */
    const logicOf = arena => globalThis.BIOME_LOGIC?.[arena.biomeType];
    function feel(arena) {
        const now = viewNow(), dt = Math.max(0, Math.min(6, (now - felt) * 60 / 1000));
        felt = now;
        if (floor.mood) floor.mood(mood, logicOf(arena) ?? {}, dt, globalThis.player);
    }

    function bake(arena) {
        const key = `${floor.plate}:${arena.width}x${arena.height}`;
        if (baked === key) return;
        corner = -ROOM; size = Math.max(arena.width, arena.height) + 2 * ROOM;
        device.blend('none');
        device.pass('plates', map, { uMap: [corner, corner, size, floor.plate] });
        device.shrink(map);
        baked = key;
    }

    /** Somebody swims past under the floor now and then, where the player can see it. */
    function guestAt(now, { left, right, top, bottom }) {
        if (!floor.guest) return [0, 0, 0, 0];
        if (guest && (now < guest.born || now > guest.born + GUEST_TIME)) { guest = null; nextGuest = now + floor.guest * 1000 * (0.7 + 0.6 * Math.random()); }
        if (!guest && (now > nextGuest || nextGuest > now + 60000)) guest = { born: now, x: (left + right) / 2, y: (top + bottom) / 2, angle: Math.random() * 6.283 };
        if (!guest) return [0, 0, 0, 0];
        const t = (now - guest.born) / GUEST_TIME, way = (t - 0.5) * GUEST_WAY, angle = guest.angle + 0.5 * Math.sin(t * 5);
        return [guest.x + Math.cos(guest.angle) * way, guest.y + Math.sin(guest.angle) * way, angle, Math.min(1, t * 6, (1 - t) * 6)];
    }

    /** Flowers open behind whoever walks here, stay a while, and close again. */
    function bloom(arena) {
        const now = viewNow(), part = floor.props.bloom;
        blooms = blooms.filter(b => now >= b.born && now - b.born < BLOOM_LIFE);
        const { player, player2, additionalPlayers } = globalThis;
        for (const p of [player, player2, ...(additionalPlayers ?? [])]) {
            if (!p || p.isDead || blooms.length >= BLOOMS || blooms.some(b => Math.hypot(b.wx - p.x, b.wy - p.y) < BLOOM_STEP)) continue;
            for (let i = 0; i < 2; i++) {
                const a = Math.random() * 6.283, d = 12 + Math.random() * 26, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, r = 14;
                if (x < r || y < r || x > arena.width - r || y > arena.height - r || [...arena.obstacles, ...arena.traps, ...arena.biomeZones].some(o => x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r)) continue;
                blooms.push({ part, wx: p.x, wy: p.y, x, y, angle: a, size: 0.55 + Math.random() * 0.5, scale: 0, born: now + i * 180 });
            }
        }
        for (const b of blooms) {
            const t = (now - b.born) / BLOOM_LIFE, open = Math.min(1, t * 14), k = open - 1;
            b.scale = b.size * Math.max(0.01, (1 + 2.7 * k * k * k + 1.7 * k * k) * Math.min(1, (1 - t) * 9)); // a little too far, and back
        }
        return blooms;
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
            uPlates: map, uNoise: noise, uMap: [corner, corner, 1 / size, 0], ...back, uPools: pools, uPoolCount: n, uFlares: flares, uGuest: guestAt(now, visible), uTime: time, uWeather: lies, uDry: floor.dry ? 1 : 0, uMood: mood,
            uArena: [arena.width, arena.height, (visible.left + visible.right) / 2, (visible.top + visible.bottom) / 2],
        };
    }
    const middle = v => [(v.left + v.right) / 2, (v.top + v.bottom) / 2];
    const seen = (o, v) => o.x < v.right && o.x + o.w > v.left && o.y < v.bottom && o.y + o.h > v.top;

    const poolOf = (arena, zone) => zone.type === floor.pool && arena.biomeZones.filter(z => z.type === floor.pool).indexOf(zone) < POOLS;
    const paints = (arena, thing) => !!floor && (thing.type in TRAPS || thing.type in ZONES || poolOf(arena, thing));
    /** What a block is made of: a floor's name, or null when the canvas draws it. */
    function materialOf(o) {
        if (o.solid === false) return null;
        const of = o.biomeType ? floorOf(o.biomeType) : name;
        return of && usableFloor(of) ? of : null;
    }
    /** Which kind of block: 'thorn-hedge' is a hedge. */
    const kindOf = (of, o) => Math.max(0, FLOORS[of]?.blocks?.indexOf(String(o.biomeType).split('-')[1]) ?? 0);

    // Zones on the floor. Those that touch the edge of the arena run over it.
    function drawZones(suffix, uniforms, arena, visible) {
        const over = 14, much = floor.dry ? 0 : Math.max(lies[0], lies[2]), logic = logicOf(arena), counted = new Map();
        const listOf = Object.fromEntries(zones.map(z => [z.name, z.list]));
        for (const { list } of zones) list.count = 0;
        if (much > 0.05) for (const o of arena.obstacles) { // under the zones: those stay as they are
            const w = DRIFT_WIDTH * Math.min(1, o.h / 90), snow = lies[0] > lies[2] ? 1 : 0;
            if (o.solid === false || !seen({ x: o.x - w, y: o.y, w: o.w + 2 * w, h: o.h }, visible)) continue;
            listOf.base.add(o.x - w / 2, o.y + o.h / 2, w / 2, o.h / 2 + 10, DRIFT, snow, much, 0);
            listOf.base.add(o.x + o.w + w * 0.3, o.y + o.h / 2, w * 0.3, o.h / 2, DRIFT, snow, much, 1);
        }
        for (const z of arena.biomeZones) {
            const [set, kind, list, value] = ZONES[z.type] || [], dice = (z.x * 0.013 + z.y * 0.007) % 1;
            if (!set || z.depleted || poolOf(arena, z)) continue;
            if (list) { // round, and the biome's own list says where it works
                const at = counted.get(list) ?? 0, own = logic?.[list]?.[at] ?? { x: z.x + z.w / 2, y: z.y + z.h / 2, radius: z.w / 2 };
                counted.set(list, at + 1);
                const r = own.radius + 24; // room for what surrounds it
                if (seen({ x: own.x - r, y: own.y - r, w: 2 * r, h: 2 * r }, visible)) listOf[set].add(own.x, own.y, r, r, kind, own.radius, value(own), dice);
                continue;
            }
            if (!seen(z, visible)) continue;
            const left = z.x - (z.x < 1 ? over : 0), top = z.y - (z.y < 1 ? over : 0), right = z.x + z.w + (z.x + z.w > arena.width - 1 ? over : 0), bottom = z.y + z.h + (z.y + z.h > arena.height - 1 ? over : 0);
            listOf[set].add((left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2, kind, 0, z.maxHealthYield ? z.healthYielded / z.maxHealthYield : 0, dice);
        }
        if (floor.things && logic) floor.things(logic, (x, y, w, h, kind, a, b, c) => { if (seen({ x: x - w, y: y - h, w: 2 * w, h: 2 * h }, visible)) listOf.dlc.add(x, y, w, h, kind, a, b, c); });
        for (const { name: set, list, quads } of zones) {
            if (!list.count) continue;
            quads.load(list);
            device.use(`${set} zone${suffix}`, uniforms);
            quads.draw();
        }
    }

    function drawTraps(program, uniforms, arena, visible) {
        const { list, quads } = traps;
        list.count = 0;
        for (const t of arena.traps) {
            const [kind, reach] = TRAPS[t.type] || [], x = t.x + t.w / 2, y = t.y + t.h / 2;
            if (kind === undefined || !seen({ x: x - reach, y: y - reach, w: 2 * reach, h: 2 * reach }, visible)) continue;
            list.add(x, y, reach, reach, kind, ...trapState(t, globalThis.player));
        }
        if (!list.count) return;
        quads.load(list);
        device.use(program, uniforms);
        quads.draw();
    }

    // Blocks, sorted by what they are made of.
    function sortBlocks(arena, visible) {
        for (const { list } of blocks.values()) list.count = 0;
        for (const o of arena.obstacles) {
            if (o.solid === false || !seen(o, visible)) continue;
            const of = materialOf(o);
            if (!blocks.has(of)) blocks.set(of, quadsOf(256));
            blocks.get(of).list.add(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, of ? kindOf(of, o) : 0, OBSTACLE_HEIGHT, 0, 0);
        }
        for (const { list, quads } of blocks.values()) if (list.count) quads.load(list);
    }

    return {
        /** Does this arena have a floor of its own? Prepares it. */
        use(arena) {
            name = floorOf(arena.biomeType) ?? null;
            if (name && !usableFloor(name)) name = null;
            floor = name && FLOORS[name];
            if (!floor) return false;
            feel(arena);
            bake(arena);
            forge.lay(looseOf(floor));
            if (layout !== layoutOf(arena)) {
                const taken = [], logic = logicOf(arena);
                if (logic) floor.things?.(logic, (x, y, w, h) => taken.push({ x: x - w, y: y - h, w: 2 * w, h: 2 * h }));
                layout = layoutOf(arena); things = scatter(arena, floor.props, taken); burnt = []; waves = []; blooms = []; guest = null; nextGuest = viewNow() + 5000;
            }
            if (floor.props.bloom) bloom(arena);
            return true;
        },
        get active() { return !!floor; },
        /** Is the edge of this arena something to look at? */
        has: arena => !!floorOf(arena.biomeType),
        get air() { return floor?.air; },
        /** What moves everything in this world, see `mood` in floors.js. */
        mood,
        /** Does the renderer draw the falling pieces and other things of this biome? Then its old decoration stays away. */
        dresses: biome => !!floor && floorOf(biome) === name,
        /** The colour in which this world comes in, see front.frag. */
        get edge() { return floor?.edge ?? [0.9, 0.9, 1.0]; },
        /** Does the floor draw this obstacle? Otherwise the canvas does. */
        ownsBlock: o => !!floor && materialOf(o) !== null,
        get things() { return floor ? things.concat(blooms) : []; },
        /** Does the floor draw this zone or trap? */
        paints: thing => paints(globalThis.arena, thing),

        /** Marks for what is about to strike in this biome. */
        dangers(arena, effects) { floor?.dangers?.(logicOf(arena) ?? {}, arena, effects); },

        /** Soot on the ground. */
        mark(x, y, radius, strength) {
            if (burnt.length === MARKS) burnt.shift();
            burnt.push({ x, y, radius, strength, born: viewNow(), angle: Math.random() * 6.28, dice: Math.random() });
        },
        /** The floor flares up in a wave. */
        flare(x, y) { waves.push({ x, y, born: viewNow() }); },

        /** Floor, zones and marks, into the window. */
        color(noise, arena, view, place, time) {
            const { visible, back } = view, all = values(noise, arena, visible, back, time);
            device.pass(`${name} floor color`, null, all, place.uSize[0], place.uSize[1]);
            const flat = { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 1, uNoise: noise };
            device.blend('over');
            const set = { ...flat, uTime: time, uArena: all.uArena, uMood: mood };
            drawZones(' color', set, arena, visible);
            drawTraps('trap color', set, arena, visible);
            const { list, quads } = marks, now = viewNow();
            list.count = 0;
            for (const m of burnt) {
                const age = (now - m.born) / MARK_LIFE;
                if (age < 0 || age >= 1 || m.x + m.radius < visible.left || m.x - m.radius > visible.right || m.y + m.radius < visible.top || m.y - m.radius > visible.bottom) continue;
                list.add(m.x, m.y, m.radius, m.radius, m.angle, 0, m.strength * Math.min(1, (1 - age) * 3), m.dice);
            }
            if (list.count) {
                quads.load(list);
                device.use('mark', flat);
                quads.draw();
            }
            device.blend('none');
        },

        blockColor(arena, visible, place, time) {
            sortBlocks(arena, visible);
            for (const [of, { list, quads }] of blocks) {
                if (!of || !list.count) continue;
                device.use(`${of} block color`, { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 1, uMiddle: middle(visible), uTime: time, uWeather: lies, uDry: FLOORS[of].dry ? 1 : 0, uMood: mood });
                quads.draw();
            }
        },

        /** Slope, gloss and glow of floor, zones and blocks. `carve`: for blocks that the canvas has drawn, see relief.frag. */
        relief(target, noise, arena, { visible, back, place, time, carve }) {
            const all = values(noise, arena, visible, back, time), flat = { ...place, uSweep: [0, 0], uMargin: 0, uFlip: 0 };
            device.pass(`${name} floor`, target, all);
            const set = { ...flat, uNoise: noise, uTime: time, uArena: all.uArena, uMood: mood };
            drawZones('', set, arena, visible);
            drawTraps('trap', set, arena, visible);
            sortBlocks(arena, visible);
            for (const [of, { list, quads }] of blocks) {
                if (!list.count) continue;
                if (of) device.use(`${of} block`, { ...flat, uMiddle: middle(visible), uTime: time, uWeather: lies, uDry: FLOORS[of].dry ? 1 : 0, uMood: mood });
                else device.use('relief', { ...flat, ...carve });
                quads.draw();
            }
        },

        warmUp() { for (const f of Object.values(FLOORS)) if (f.first) forge.lay(looseOf(f)); },
    };
}
