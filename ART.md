# Art guide: living relief

**Binding since 2026-12-25**, when Lucas approved the Phase 4 slice (Fire hero, Volcano, BASIC, SHOOTER, BRUTE, BOMBER, TANK, HUD; Gate 4 in [tasks/graphics-overhaul.md](tasks/graphics-overhaul.md)). Everything that follows is built in this look.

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
| Fire hero | bright red helmet with light edges, darker red cloth, brass |
| HUD | text `#f0f2f9`, muted `#b1b9cf`, gold `#f0c25a`, panel `rgba(9, 10, 20, 0.66)`, plus the hero's own colour |

- **Danger red belongs to danger.** The HUD uses it for low health only. Pickups never use it.
- **Never colour alone.** Danger marks also have a white rim, hatching and a ring that fills up. Enemy shots are round, the hero's fire is a comet with a tail. Checked in simulations of red, green and blue blindness.

## 4. Materials

All materials are in [render/parts/materials.js](render/parts/materials.js): two colours (corners and worn edges), gloss, grain, cracks and glow.

- Rock: stone, boulder, basalt, magma, obsidian
- Living: bone, mask, horn, white (eyes), flesh
- Made: iron, steel, brass, armor, wood, rope, cloth, singed, dark (holes)
- Armour of the heroes: crimson (Fire), glint (light edges), visor (dark glass)
- Shining: ember, hot, amber, gleam (clean white; `white` is an eyeball with red veins)
- Each friend has their own plate, trim and visor, named after them, and each pack of enemies and bosses a few more. Look there before you mix a new one.

Use what is there before you add one. At most 8 materials and 48 shapes per part. A character has two or three main materials and one shining accent.

## 5. Characters

Characters are built from **parts** ([render/parts/](render/parts/)) and moved by a **pose** ([render/poses/](render/poses/)).

- The body has a radius of 1, x points where the character looks, heights run from 0 to 1. The body fills the hitbox; hands, horns and capes may reach out. Measured as a circle of the same area, a boss covers 0.8 to 1.15 of the circle that hits. A thin one gets a `size` in its pose.
- **Heroes look like their title pictures** ([images/title.png](images/title.png), `images/title_evil.png`, `dlc/*/images/title.png`). All friends wear the same closed helmet in their own colour: dome with a ridge, **one** dark visor from side to side, jaw plates with a slit between them. No eyes: the two bright spots in the picture are reflections on the visor. Nothing on the helmet may look like a pair of eyes. Pattern: the head in [render/parts/fire.js](render/parts/fire.js). Masks and horns belong to the Golden Mask, Makuta and the enemies.
- **A hero has to stand out at game size, also in the biome of the same colour.** The helmet is brighter than the cape, a dark gap keeps them apart, and ridge and brow are light. Check it in `scene/volcano` and `scene/slam`.
- **One suit for all friends** (`suit` in [render/parts/friends.js](render/parts/friends.js)): helmet, plates, gloves, boots and cape are shared, colour and material are their own, and one signature piece makes the silhouette. The thin bright edge around heroes comes from the rig.
- **An elite is told by shape**: banner, cross with wreath, shards, plates ([render/parts/crests.js](render/parts/crests.js)). It is a crest on any body, never a body of its own.
- **A state lies on the body** and leaves its silhouette alone: flames, ice, bubbles, stars, hearts, brackets.
- **A boss** has one idea that can be said in two words (siege machine, living star), arrives, shows its phase by what breaks or opens, and marks whatever hurts. The renderer hides its old drawing, so a danger without a mark in `around` is invisible.
- **A hero without a picture in the game is a draft** (`draft` in [render/poses/heroes.js](render/poses/heroes.js)) and keeps the old art until it is approved.
- 4 to 8 parts are enough. Large, simple forms first, then one surprising detail: the fuse of the BOMBER, the turning gun ring of the TANK, the burning hem of the hero's cape.
- Every character has a job you can see: imps run on all fours, the eye hovers, the golem swings from foot to foot, the keg waddles.
- Every character needs these states: idle, move, wind-up, attack, hurt (white, squashed), frozen (stands still, pale blue), poisoned (green), death (falls apart).
- The front is the brightest part, so that you see where it looks.
- Poses only read what online snapshots carry too. New fields: `packBoss` for bosses, `STATUS` for states, `netView` for heroes. [tests/characters.test.js](tests/characters.test.js) compares both screens. An enemy online is a plain object in `runState.bossInstances`, not an entry in the enemy table.

## 6. Ground, blocks and edge

- The floor is quiet: large plates of 80 to 160 units, low contrast, no regular grid. What glows does so in the joints and in large, slow patches.
- Blocks stand out by colour, height and shadow. Their top shifts with the view but never leaves the hitbox.
- The arena ends in something real (Volcano: a cliff over a sea of magma), not in a line.
- Small things on the ground have no collision, are smaller than a pickup, do not glow like one, and stay clear of walls, traps and zones.
- Marks of the fight (scorches, cracks) fade and are gone with the next wave.
- **Every biome is known from a blurred thumbnail.** One main colour, one kind of block, one thing that moves:

| Biome | Ground | Blocks | Edge | In the air | Its moment |
|---|---|---|---|---|---|
| Volcano | basalt plates, magma in the joints | obsidian | cliff over a sea of magma | embers | the magma breathes |
| Tundra | packed snow on old, cracked ice | clear ice with a cap of snow | dark sea with floes far below | flakes | aurora moves over the snow |
| Ocean | a sandbank with drowned pavement, moving light | reef | drop into the deep | bubbles | something large swims below |
| Forest | moss and fallen leaves over old roots | giant stumps with rings | crowns of the trees far below | fireflies | flowers where the hero walks |
| Factory | riveted plates, grates over the furnace hall | machines with turning gears | drop into the furnace hall | sparks | the line starts up and its lamps run past |
| Abyss | polished black stone with faint runes | monoliths with a ring of light | nothing, and stars | motes | eyes open in the dark, look, and close |
| Canyon | ledges of clay, an old mine railway | sandstone held by timber | coloured layers down to a river | dust | rocks fall |
| Cloud Kingdom | six-sided plates of dark glass over a storm | charged stones with a copper coil | the storm below | wisps and flashes | a bolt runs through the joints |
| Gravity Rift | broken slabs that float over stars | asteroids with crystals | nebula and drifting rocks | debris | everything falls the way gravity pulls |
| Fractured Reality | dark glass with a grid of light | wire models | circuits far below | bits | a region is drawn wrong, and corrected |
| Sky Palace | marble, lapis and gold | plinths with a star | a sea of clouds | wisps | shadows of clouds pass |
| Temple | worn slabs with mandalas of gold | shrines with a lotus | mountains in mist, lanterns | incense | the mandala lights up ring by ring |
| Casino | lacquered tiles with suits, thin neon | slot machines | the city at night | glitter | all tiles show one suit |
| Harmonic Plains | keys of a piano | loudspeakers | strings that swing | notes | a wave of light on every beat |
| Poison Bog | dark mud, roots, fungi | overgrown stones | the swamp in fumes | spores | bubbles rise in the sludge |
| Halls of Time | sand over brass clockwork | clocks | giant wheels in a violet haze | sand | the clockwork stops, and catches up |
| Garden of Hearts | rose marble with inlaid hearts | cut rubies | pink clouds | petals | petals gather to one large heart |
| Mindscape | old paper with veins of ink | drawings that cannot exist | a dark maze with eyes in it | scraps | a strip of the paper slips |
| Hall of Mirrors | dark mirrors held by silver | mirrors in frames | the hall repeats | glints | a beam of light breaks into colours |
| Smog | wet cobbles, gutters, manholes | houses with lit windows | a canal in the fog | soot | the light of a train sweeps over the street |
| Reliquary | ivory and brown marble, gold | shrines of glass | the nave below | gold dust | the colours of tall windows on the floor |
| Thorn Garden | cracked tiles, crimson roots | hedges of thorns, planters | iron frames, a red glow | rose petals | the Mother Rose breathes |
| Dreamspace | still water with stars in it | floating stones, moons with a face | the same night, without end | dreams | the water ripples around the hero |

- **Zones** are ground of another kind: a clear edge in their own colour, exactly on the area that works. The inside is calmer than the edge, because fights happen in it. A round effect gets a round zone.
- **A biome shows its rules in its ground:** the direction of wind or gravity, the beat, a tile that is about to fall. Whatever can hurt uses the danger marks of section 7 and nothing else.
- **Red belongs to danger.** Biomes that are red by nature (Garden of Hearts, Thorn Garden) stay with rose and dark crimson, without orange and without a glow.
- **Traps** are steel machines in every biome, so that they are known everywhere. What they are about to do shows in the machine itself, with the real timer.
- **Weather** has a near and a far layer, colours the light and leaves something on the ground (`weathered.glsl`). It never hides a danger mark.
- **Enemy shots** need a contrast of 3 to 1 against every ground, with their white core or their dark rim. The bright part of a floor, such as cracks and frost, is what fails first. `npm run visual:check` measures it.
- Noise made of squares shows on large quiet areas. Turn it (`bumpy`, `clouds` in [render/shaders/rock.glsl](render/shaders/rock.glsl)) and mix two sizes.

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

1. Black silhouette at game size: do you know what it is? `npm run visual -- --only 'lineup/.*shapes'`
2. On every biome it can appear in: does it stand out from the floor? For heroes `--only home/`.
3. All states there, wind-up from the real timer?
4. Same picture online? Run two clients: `npm run online:test -- --hidden --duration 45`. The run fails if drawing throws an error.
5. Hero still visible in the middle of it?
6. Colour vision views in the forge viewer (key B).
7. `npm run visual:check`, `npm run visual:diff`, and the frame time with 150 enemies.
