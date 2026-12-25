# Art guide: living relief

**Draft of 2026-12-24.** It describes the look of the Phase 4 slice (Fire hero, Volcano, BASIC, SHOOTER, BRUTE, BOMBER, TANK, HUD). It becomes binding once Lucas has approved the slice (Gate 4 in [tasks/graphics-overhaul.md](tasks/graphics-overhaul.md)). Until then nothing else is built in this look.

Seen from above, the arena is a carved, physical diorama. Stone, bone, iron and brass have height, catch light and throw shadows. The world is dark and calm. The elements are the light.

See it: `npm run slice` (play), `npm run forge` (one thing at a time), `npm run visual -- --only scene/` (pictures).

## 1. What comes first

1. **Readability beats beauty.** If an effect hides a hero, a shot or a danger mark, the effect loses.
2. **Order of brightness:** danger, player, enemies, pickups, terrain.
3. **Silhouette first.** Every character is recognisable as a black shape at game size, about 40 to 60 pixels on a Steam Deck. The forge viewer shows this (key 5, then Z).
4. **The picture never lies.** Blocks stand exactly on their hitbox, danger marks have their real radius, and wind-ups follow the real timers.

## 2. Light

- **Elements are light, everything else is material.** Fire, shots, blades, magma, eyes and fuses are added to the picture as light. Stone, cloth, bone and metal are only lit.
- Light colours are linear and may be above 1; that is what makes them glow. Paint colours are plain CSS colours.
- Fire is orange (`FLAME` in [render/effects.js](render/effects.js)), white only in its core.
- Each biome has its own ambient light, sun and fog in [render/looks.js](render/looks.js). Volcano: a slightly warm grey ambient light, a pale orange sun, thin red-brown fog.
- Shadows and the contact shadow come from the height of a thing. Never paint them into the art.

## 3. Colour

| Use | Colour |
|---|---|
| Danger: marks on the ground and every enemy shot | one red-orange (`DANGER` in [render/effects.js](render/effects.js)), with a white rim or core |
| Volcano, plates | cool dark brown-grey basalt, magma `#ed450d` to `#ffcc57` in the joints |
| Volcano, blocks | violet obsidian, so that walls never look like floor |
| Enemies | bone and pale stone: light on dark ground |
| Fire hero | red cloth, white mask, brass |
| HUD | text `#f0f2f9`, muted `#b1b9cf`, gold `#f0c25a`, panel `rgba(9, 10, 20, 0.66)`, plus the hero's own colour |

- **Danger red belongs to danger.** The HUD uses it for low health only. Pickups never use it.
- **Never colour alone.** Danger marks also have a white rim, hatching and a ring that fills up. Enemy shots are round, the hero's fire is a comet with a tail. Checked in simulations of red, green and blue blindness.

## 4. Materials

All materials are in [render/parts/materials.js](render/parts/materials.js): two colours (corners and worn edges), gloss, grain, cracks and glow.

- Rock: stone, boulder, basalt, magma, obsidian
- Living: bone, mask, horn, white (eyes), flesh
- Made: iron, steel, brass, armor, wood, rope, cloth, singed, dark (holes)
- Shining: ember, hot, amber

Use what is there before you add one. At most 8 materials and 48 shapes per part. A character has two or three main materials and one shining accent.

## 5. Characters

Characters are built from **parts** ([render/parts/](render/parts/)) and moved by a **pose** ([render/rigs.js](render/rigs.js)).

- The body has a radius of 1, x points where the character looks, heights run from 0 to 1. The body fills the hitbox; hands, horns and capes may reach out.
- 4 to 8 parts are enough. Large, simple forms first, then one surprising detail: the fuse of the BOMBER, the turning gun ring of the TANK, the burning hem of the hero's cape.
- Every character has a job you can see: imps run on all fours, the eye hovers, the golem swings from foot to foot, the keg waddles.
- Every character needs these states: idle, move, wind-up, attack, hurt (white, squashed), frozen (stands still, pale blue), poisoned (green), death (falls apart).
- The front is the brightest part, so that you see where it looks.
- Poses only read what online snapshots carry too. An enemy online is a plain object in `runState.bossInstances`, not an entry in the enemy table.

## 6. Ground, blocks and edge

- The floor is quiet: large plates of 80 to 160 units, low contrast, no regular grid. What glows does so in the joints and in large, slow patches.
- Blocks stand out by colour, height and shadow. Their top shifts with the view but never leaves the hitbox.
- The arena ends in something real (Volcano: a cliff over a sea of magma), not in a line.
- Small things on the ground have no collision, are smaller than a pickup, do not glow like one, and stay clear of walls, traps and zones.
- Marks of the fight (scorches, cracks) fade and are gone with the next wave.

## 7. Effects

- One hit is small: a few sparks and a short light. Fire clouds, smoke and a ring in the air are for blasts of size 20 and up.
- **A blast on a hero's own spot opens in the middle.** Flames of a form burn around the body, not on it.
- Smoke is dark and thin. Only light may be bright.
- Reduced motion switches off rings, haze and flicker. Light and colour stay.

## 8. HUD and screens

- Same font (Archivo) and colours as the menus. Flat dark panels, rounded corners, no blur, no frames, no glow.
- Corners: run (top left), map (top right), hero (bottom left), partner (bottom right). The middle column at the top holds boss, objective, weather and messages.
- One number per fact, large. Icons instead of words wherever the icon is clear.
- Everything has to fit at text size 1.5 and in 1280×800. `npm run visual:check` tests that.

## 9. Do and don't

| Do | Don't |
|---|---|
| Build form with height and let the light do the shading | Paint highlights and shadows |
| Give light only to what burns, shines or threatens | Put a glow around everything |
| Keep the floor calm and the fight bright | Use strong contrast on the ground |
| Make one strong silhouette | Add small details that nobody sees at game size |
| Check at game size and with both players | Judge only the enlarged picture |

## 10. Checklist for something new

1. Black silhouette at game size: do you know what it is?
2. On every biome it can appear in: does it stand out from the floor?
3. All states there, wind-up from the real timer?
4. Same picture online? Run two clients: `npm run online:test -- --hidden --duration 45`. The run fails if drawing throws an error.
5. Hero still visible in the middle of it?
6. Colour vision views in the forge viewer (key B).
7. `npm run visual:check`, `npm run visual:diff`, and the frame time with 150 enemies.
