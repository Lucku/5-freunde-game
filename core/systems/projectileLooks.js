// What the packs' shots and fields look like, by projectile type: a note, a
// die, the Miasma cloud, the CRESCENDO ring.
//
// A look belongs to the type and not to the single projectile, so that it is
// the same everywhere: online every projectile is a copy that the client makes
// from the snapshot, and a `draw` set where the hero fires never reached it.
//
//   draw(p, ctx)   draws it. May read x, y, velocity, color, radius, life and
//                  the fields in `sent`; what turns or fades follows from life.
//   sent: [...]    further fields that draw and step need, fixed at the start
//   step(p)        what else happens per step (it turns, it leaves a trail); the
//                  hero's own update does the same
//   onPlayer       it stays on the player who made it
//
// `p._grow` is how much the radius grows per step.
//
// Node-safe: the server uses `sent`, only clients draw and step.

const looks = new Map();

export function registerLooks(table) {
    for (const [type, look] of Object.entries(table)) looks.set(type, look);
}

export const lookOf = (type) => looks.get(type);

const round = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v ?? null);

/** Server: what a client needs once to go on with this look by itself, or undefined. */
export function packLook(p) {
    const look = looks.get(p.type);
    return look && [p.life, p._grow, ...(look.sent || []).map(field => p[field])].map(round);
}

/** Client: the copy gets what the server sent. */
export function applyLook(p, [life, grow, ...fields]) {
    const look = looks.get(p.type);
    p.life = life;
    p._grow = grow;
    (look?.sent || []).forEach((field, i) => { p[field] = fields[i]; });
    look?.step?.(p); // it has already made its first step on the server
}

/** Client: an own shot, shown before the server had fired it, takes over what was rolled there. */
export function adoptLook(own, copy) {
    own.color = copy.color;
    own.isCrit = copy.isCrit;
    if (!copy._grow) own.radius = copy.radius;
    for (const field of looks.get(copy.type)?.sent || []) own[field] = copy[field];
}

/** Client: one step of the copy; `maker` is the player who made it. */
export function tickLook(p, maker) {
    const look = looks.get(p.type);
    if (!look) return;
    if (p.life > 0) p.life--;
    if (p._grow) p.radius += p._grow;
    if (look.onPlayer && maker) { p.x = maker.x; p.y = maker.y; }
    look.step?.(p);
}
