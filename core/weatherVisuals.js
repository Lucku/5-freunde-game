// weatherVisuals.js — what weather looks like: snow, embers, rain, sand, mist,
// wind streaks, lightning shape and flash.
//
// Client only, one call per simulation step. The rules of the weather (duration,
// projectile drag and drift, strike damage, acid damage) stay in
// core/updateGameplayPre.js; nothing here may touch gameplay state or draw from
// `runState.rng`, or changing an effect would change the run. The server never
// calls this module. Drawing: core/drawGameplayPost.js.

const rand = () => Math.random();
const FADE_IN_FRAMES = 120;
const BOLT_FRAMES = 10;

// One entry per weather: spawn this step's particles. `k` = fade-in 0..1.
const SPAWN = {
    BLIZZARD(out, W, H, k) {
        const n = Math.floor(4 * k) + 1;
        for (let i = 0; i < n; i++) out.push(snowflake(W));
    },
    HEATWAVE(out, W, H, k) {
        if (rand() >= 0.35 * k) return;
        out.push({
            x: rand() * W, y: H + 5,
            vx: (rand() - 0.5) * 0.8, vy: -(0.6 + rand() * 1.4),
            r: 1.2 + rand() * 2.5, alpha: 0.3 + rand() * 0.35,
            wobble: rand() * Math.PI * 2, ember: true,
        });
    },
    THUNDERSTORM(out, W, H, k) {
        const n = Math.floor(6 * k) + 1;
        for (let i = 0; i < n; i++) {
            out.push({
                x: rand() * (W + 100) - 50, y: -10,
                vx: -1.5, vy: 14 + rand() * 6,
                len: 12 + rand() * 10, alpha: 0.25 + rand() * 0.25,
                wobble: 0, rain: true,
            });
        }
    },
    SANDSTORM(out, W, H, k) {
        const n = Math.floor(8 * k) + 2;
        for (let i = 0; i < n; i++) {
            out.push({
                x: -20, y: rand() * H,
                vx: 8 + rand() * 6, vy: (rand() - 0.5) * 1.5,
                len: 18 + rand() * 20, alpha: 0.2 + rand() * 0.3,
                wobble: 0, sand: true,
                color: `hsl(${30 + rand() * 20}, 70%, ${50 + rand() * 20}%)`,
            });
        }
    },
    ACIDIC_FOG(out, W, H, k) {
        if (rand() >= 0.25 * k) return;
        out.push({
            x: rand() * W, y: rand() * H,
            vx: (rand() - 0.5) * 0.4, vy: (rand() - 0.5) * 0.4,
            r: 30 + rand() * 40, alpha: 0.04 + rand() * 0.06,
            wobble: rand() * Math.PI * 2, fog: true,
        });
    },
    GALE(out, W, H, k) {
        if (rand() < 0.4 * k) out.push(windStreak(H));
    },
};

// The stacked second weather (wave 30+) is a thinner layer over the first.
const SPAWN_SECOND = {
    GALE: SPAWN.GALE,
    BLIZZARD(out, W, H, k) { if (rand() < 0.5 * k) out.push(snowflake(W)); },
};

function snowflake(W) {
    return {
        x: rand() * W, y: -8,
        vx: (rand() - 0.5) * 1.2 - 0.5, vy: 1.2 + rand() * 2.0,
        r: 1.0 + rand() * 2.2, alpha: 0.55 + rand() * 0.4,
        wobble: rand() * Math.PI * 2, snow: true,
    };
}

function windStreak(H) {
    return {
        x: -10, y: rand() * H,
        vx: 12 + rand() * 8, vy: rand() - 0.5,
        len: 30 + rand() * 30, alpha: 0.1 + rand() * 0.15,
        wobble: 0, gale: true,
    };
}

/** Jagged line from the top of the screen down to the struck point. */
function boltShape(tx, ty) {
    const segs = [];
    let bx = tx + (rand() - 0.5) * 200;
    const steps = 8 + Math.floor(rand() * 5);
    for (let i = 0; i < steps; i++) {
        segs.push({ x: bx + (rand() - 0.5) * 60, y: (i / steps) * ty });
        bx += (tx - bx) * 0.25;
    }
    segs.push({ x: tx, y: ty });
    return segs;
}

const fadeIn = (weather, left) => Math.min(1, (weather.duration - left) / FADE_IN_FRAMES);

/** One step of weather visuals. `rs` = runState, `W`/`H` = canvas size. */
export function updateWeatherVisuals(rs, W, H) {
    const parts = rs.weatherParticles;
    const w1 = rs.currentWeather, w2 = rs.currentWeather2;
    if (globalThis.gameEffects?.on) parts.length = 0; // the renderer has its own, see render/weather.js
    else {
        if (w1 && rs.weatherDuration > 0) SPAWN[w1.id]?.(parts, W, H, fadeIn(w1, rs.weatherDuration));
        if (w2 && rs.weatherDuration2 > 0) SPAWN_SECOND[w2.id]?.(parts, W, H, fadeIn(w2, rs.weatherDuration2));
    }

    for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.wobble += 0.05;
        p.x += p.vx + Math.sin(p.wobble) * 0.5;
        p.y += p.vy;
        if (p.y > H + 10 || p.y < -10 || p.x > W + 60) parts.splice(i, 1);
    }

    // Lightning: the rules record a strike ({ x, y } on screen, or none for a
    // miss); its shape, flash and fade are made here.
    rs._weatherFlash = Math.max(0, rs._weatherFlash - 0.04);
    const bolts = rs._weatherBolts;
    for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        if (!b.segs) {
            b.segs = boltShape(b.x ?? rand() * W, b.y ?? rand() * H);
            b.life = b.maxLife = BOLT_FRAMES;
            rs._weatherFlash = 0.55;
        }
        if (--b.life <= 0) bolts.splice(i, 1);
    }
}
