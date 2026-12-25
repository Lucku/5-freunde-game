// materials.js — what the parts are made of. See render/forge.js for the fields.
// Shared by all characters, so that the world looks like one world.

// The helmets of the friends: in the corners, on the dome, the light edges.
const HELMETS = {
    water: ['#08245c', '#2c7cf0', '#a6d4ff'], ice: ['#5a708c', '#f0f7ff', '#8fd0ff'], plant: ['#0a3a16', '#2fbe4c', '#b4f08c'], metal: ['#2b2a2c', '#9c9a98', '#e4e2de'], black: ['#08070c', '#403b4c', '#9a78d8'],
    earth: ['#3a2014', '#a0663f', '#ecc090'], lightning: ['#6a4404', '#ffcc1c', '#fff2a8'], gravity: ['#220a40', '#7c3ecc', '#d0a8ff'], void: ['#05070c', '#2a3342', '#4ce8ff'], air: ['#06474a', '#2ccabc', '#c0fff2'],
    spirit: ['#5c3c08', '#f0b83c', '#fff0b4'], chance: ['#3c0626', '#b41c6c', '#ffa0cc'], sound: ['#1c4468', '#74bdf0', '#e0f4ff'], poison: ['#2c4606', '#9edc1e', '#ecffa8'], time: ['#3a2410', '#b8803c', '#ffdc9c'],
    love: ['#5c1234', '#f06a9c', '#ffd4e2'], psycho: ['#043c38', '#22b09c', '#a0ffe8'], mirror: ['#123058', '#6cb4ec', '#e8f8ff'], smoke: ['#26282c', '#888c92', '#d4d8de'],
    light: ['#8a6a28', '#fff0c0', '#ffffff'], thorn: ['#2c0408', '#9c1626', '#ff9488'], dream: ['#2c1a58', '#9a78e8', '#ece0ff'],
};
const helmets = {};
for (const [hero, [low, high, edge]] of Object.entries(HELMETS)) {
    helmets[`${hero}Helm`] = { low, high, gloss: 0.3, grain: [3, 0.012] };
    helmets[`${hero}Edge`] = { low: high, high: edge, gloss: 0.8, grain: [3, 0.01] };
}

export const MATERIALS = {
    ...helmets,
    glass:    { low: '#030409', high: '#141a28', gloss: 0.95, grain: [2, 0] },
    // The armour of the friends
    tide:     { low: '#0a2a58', high: '#3f8ad4', gloss: 0.85, grain: [2, 0.05], cracks: [2.0, 0.03, '#a0e4ff', 0.5] },
    frostplate: { low: '#5c7896', high: '#eaf4fd', gloss: 0.6, grain: [3, 0.03] },
    bark:     { low: '#23150b', high: '#80593a', gloss: 0.15, grain: [6, 0.10], cracks: [2.2, 0.07, '#6fdc3c', 0.8] },
    nightplate: { low: '#0a0812', high: '#453d5e', gloss: 0.75, grain: [2.4, 0.03], cracks: [2.0, 0.03, '#8a4cff', 0.7] },
    rockplate: { low: '#33200f', high: '#a4764f', gloss: 0.12, grain: [3, 0.11], cracks: [1.7, 0.07, '#ffae3a', 0.9] },
    volt:     { low: '#1f2230', high: '#6f7890', gloss: 0.7, grain: [4, 0.02], cracks: [2.3, 0.035, '#ffe04a', 1] },
    nebula:   { low: '#170a2c', high: '#65449c', gloss: 0.5, grain: [2.6, 0.06], cracks: [2.3, 0.03, '#c47cff', 0.8] },
    etched:   { low: '#070910', high: '#35404f', gloss: 0.85, grain: [3, 0.02], cracks: [2.5, 0.03, '#2ff0ff', 1] },
    zephyr:   { low: '#0c4a50', high: '#74d8cc', gloss: 0.5, grain: [3, 0.03] },
    monk:     { low: '#54290a', high: '#e29a3a', gloss: 0.25, grain: [4, 0.03] },
    croupier: { low: '#260416', high: '#86204f', gloss: 0.65, grain: [3, 0.02] },
    amplifier: { low: '#162a40', high: '#5f8cb8', gloss: 0.6, grain: [4, 0.02] },
    hazmat:   { low: '#1b2b0b', high: '#6f962c', gloss: 0.5, grain: [4, 0.05], cracks: [2.3, 0.04, '#c0ff3c', 0.8] },
    roseplate: { low: '#5a1c38', high: '#ee96b8', gloss: 0.6, grain: [3, 0.02] },
    splinter: { low: '#0a524a', high: '#a4ffec', gloss: 0.95, glow: 0.12, grain: [1.6, 0.03] },
    ash:      { low: '#1e2024', high: '#71757c', gloss: 0.15, grain: [4, 0.07] },
    dawn:     { low: '#74562a', high: '#f7e2ac', gloss: 0.7, grain: [2, 0.02], cracks: [1.9, 0.03, '#fffbe0', 1] },
    bramble:  { low: '#200609', high: '#7a2230', gloss: 0.4, grain: [4, 0.05] },
    dusk:     { low: '#1d1440', high: '#7a64bc', gloss: 0.4, grain: [3, 0.03] },
    // Their cloth
    stream:   { low: '#1659b8', high: '#a8e2ff', gloss: 1, glow: 0.22, grain: [2, 0.05] },
    nightcloth: { low: '#07050b', high: '#322a4a', gloss: 0.1, grain: [3, 0.05] },
    starcloth: { low: '#150c34', high: '#5c46a0', gloss: 0.15, grain: [3, 0.04] },
    windcloth: { low: '#0c5c5a', high: '#96ecde', gloss: 0.15, grain: [3, 0.04] },
    ivorycloth: { low: '#7a5c30', high: '#fbe9c0', gloss: 0.12, grain: [3, 0.04] },
    wine:     { low: '#30051c', high: '#9c1f5c', gloss: 0.2, grain: [3, 0.04] },
    bluecloth: { low: '#173a5e', high: '#7fb8e6', gloss: 0.12, grain: [3, 0.04] },
    umber:    { low: '#2a180a', high: '#8a6034', gloss: 0.1, grain: [3, 0.05] },
    pinkcloth: { low: '#661738', high: '#f884ac', gloss: 0.15, grain: [3, 0.04] },
    jade:     { low: '#05403a', high: '#3cc0aa', gloss: 0.3, grain: [3, 0.04] },
    greycloth: { low: '#24262b', high: '#8b9098', gloss: 0.1, grain: [4, 0.05] },
    // Rock
    stone:    { low: '#3b3431', high: '#b3a898', gloss: 0.18, grain: [3.4, 0.10], cracks: [2.6, 0.07, '#241c1a', 0] },
    boulder:  { low: '#2f211a', high: '#a67c58', gloss: 0.15, grain: [2.6, 0.12], cracks: [1.9, 0.09, '#1c110b', 0] },
    basalt:   { low: '#1d1a20', high: '#6a6168', gloss: 0.3, grain: [3, 0.10], cracks: [2.2, 0.05, '#0e0b0e', 0] },
    magma:    { low: '#1c1110', high: '#6b4236', gloss: 0.3, grain: [3, 0.07], cracks: [2.7, 0.08, '#ff8a2a', 1] },
    obsidian: { low: '#15101c', high: '#5b4a68', gloss: 0.95, grain: [1.4, 0.04] },
    ice:      { low: '#1c4a66', high: '#b4def0', gloss: 0.95, grain: [1.6, 0.04], cracks: [1.6, 0.02, '#dff4ff', 0] },
    snow:     { low: '#5c7894', high: '#d4e4f2', gloss: 0.1, grain: [4, 0.05] },
    reef:     { low: '#12303a', high: '#5d8a8c', gloss: 0.4, grain: [3, 0.08] },
    monolith: { low: '#0c0914', high: '#564a78', gloss: 0.9, grain: [2, 0.03] },
    runes:    { low: '#3c1f78', high: '#a884f0', gloss: 0.5, grain: [3, 0] },
    sandstone: { low: '#48291a', high: '#b98456', gloss: 0.12, grain: [3, 0.10], cracks: [1.8, 0.05, '#2a170d', 0] },
    slate:    { low: '#1b1f30', high: '#4e5872', gloss: 0.2, grain: [4, 0.06] },
    asteroid: { low: '#1c1428', high: '#77658a', gloss: 0.2, grain: [3, 0.12] },
    amethyst: { low: '#2a1048', high: '#9066c4', gloss: 0.95, grain: [1.4, 0.04] },
    marble:   { low: '#4a5468', high: '#a4abb8', gloss: 0.25, grain: [2, 0.03], cracks: [1.6, 0.02, '#4c566c', 0] },
    ivory:    { low: '#5a4830', high: '#d2bf98', gloss: 0.5, grain: [2, 0.03] },
    moonstone: { low: '#2f2a4c', high: '#8278ac', gloss: 0.25, grain: [2, 0.05] },
    tile:     { low: '#27312b', high: '#83937f', gloss: 0.5, grain: [4, 0.05] },
    brick:    { low: '#34190f', high: '#94573a', gloss: 0.12, grain: [5, 0.08] },
    // Living
    fungus:   { low: '#333d14', high: '#a3b45c', gloss: 0.4, grain: [4, 0.04] },
    thorn:    { low: '#1e0a0a', high: '#74302a', gloss: 0.3, grain: [5, 0.05] },
    rose:     { low: '#360612', high: '#a83a4c', gloss: 0.3, grain: [4, 0.04] },
    blossom:  { low: '#642838', high: '#d08090', gloss: 0.3, grain: [3, 0.03] },
    moss:     { low: '#14290c', high: '#5f8a2e', gloss: 0.08, grain: [7, 0.10] },
    fern:     { low: '#0f2a10', high: '#4f8a38', gloss: 0.2, grain: [5, 0.05] },
    cap:      { low: '#3a1c12', high: '#a86a44', gloss: 0.4, grain: [3, 0.03] }, // of a mushroom; not red: it is no danger
    petal:    { low: '#6d5a9a', high: '#f2ecff', gloss: 0.3, grain: [3, 0.03] },
    pollen:   { low: '#a8842a', high: '#fff0a0', gloss: 0.2, grain: [8, 0.1] },
    shell:    { low: '#7a6a70', high: '#e8dcd8', gloss: 0.6, grain: [5, 0.03] },
    starfish: { low: '#5a3a5a', high: '#c08ab0', gloss: 0.3, grain: [6, 0.08] },
    coralPink: { low: '#5a2440', high: '#c87090', gloss: 0.35, grain: [6, 0.08] },
    coralPale: { low: '#5c4a2c', high: '#d0b080', gloss: 0.35, grain: [6, 0.08] },
    bone:     { low: '#7d6847', high: '#f6ead0', gloss: 0.35, grain: [2.2, 0.03], cracks: [1.5, 0.05, '#3a2718', 0] },
    mask:     { low: '#9c7f58', high: '#fff3da', gloss: 0.5, grain: [2, 0.02] },
    horn:     { low: '#2a1c16', high: '#d8b98a', gloss: 0.5, grain: [7, 0.04] },
    white:    { low: '#b58d62', high: '#fff4d8', gloss: 0.95, grain: [2, 0.01], cracks: [2.4, 0.01, '#d0503a', 0] }, // of an eye
    flesh:    { low: '#5a1f24', high: '#d87a5c', gloss: 0.6, grain: [4, 0.04] },
    chitin:   { low: '#260913', high: '#94364c', gloss: 0.7, grain: [4, 0.03] },
    carapace: { low: '#170a2c', high: '#8450bc', gloss: 0.95, grain: [3, 0.02] },
    toad:     { low: '#12290f', high: '#669c44', gloss: 0.55, grain: [6, 0.09] },
    goblin:   { low: '#1f3d10', high: '#86bf42', gloss: 0.3, grain: [4, 0.03] },
    fur:      { low: '#2a1a12', high: '#94694a', gloss: 0.1, grain: [12, 0.10] },
    plume:    { low: '#0a3844', high: '#48b6c4', gloss: 0.25, grain: [10, 0.05] }, // feathers
    manta:    { low: '#34465a', high: '#c2d4e0', gloss: 0.7, grain: [3, 0.02] },
    leather:  { low: '#2c1a10', high: '#8a5c38', gloss: 0.3, grain: [6, 0.05] },
    membrane: { low: '#141a30', high: '#56689a', gloss: 0.3, grain: [5, 0.04] },   // of a wing
    scales:   { low: '#0a2a1e', high: '#3f9e68', gloss: 0.6, grain: [9, 0.09] },
    belly:    { low: '#4a4a1c', high: '#c4bc6c', gloss: 0.4, grain: [5, 0.04] },
    hide:     { low: '#2c2624', high: '#8a7a70', gloss: 0.2, grain: [7, 0.10] },
    crow:     { low: '#0b1018', high: '#46566e', gloss: 0.45, grain: [11, 0.05] },
    beard:    { low: '#6c7890', high: '#f4f8ff', gloss: 0.2, grain: [9, 0.09] },
    skin:     { low: '#6a3c22', high: '#e8ae80', gloss: 0.3, grain: [4, 0.02] },
    // Cloth and cloud
    thunderhead: { low: '#141a2e', high: '#6a7cac', gloss: 0.15, grain: [3, 0.14] },
    robe:     { low: '#0b1a3a', high: '#417cc0', gloss: 0.1, grain: [6, 0.04] },
    tabard:   { low: '#141a34', high: '#4e5f9c', gloss: 0.1, grain: [5, 0.04] },
    veil:     { low: '#4f6176', high: '#e4eef6', gloss: 0.15, grain: [5, 0.05] },
    chaos:    { low: '#1b0a2b', high: '#8442ac', gloss: 0.1, grain: [5, 0.05] },
    cloud:    { low: '#27314b', high: '#96a8cc', gloss: 0.15, grain: [3, 0.12] },
    // Made
    iron:     { low: '#1a1c22', high: '#767f8b', gloss: 0.6, grain: [5, 0.02] },
    steel:    { low: '#2c323c', high: '#a3acb8', gloss: 0.75, grain: [6, 0.01] },
    rust:     { low: '#2a1810', high: '#8a5636', gloss: 0.25, grain: [3, 0.09] },
    brass:    { low: '#5e3a10', high: '#ffd070', gloss: 0.9, grain: [5, 0.02] },
    armor:    { low: '#4a1410', high: '#d9533a', gloss: 0.6, grain: [3, 0.03] }, // painted plates, worn
    crimson:  { low: '#5a0a0c', high: '#f0281c', gloss: 0.3, grain: [3, 0.012] }, // the red of the Fire hero
    glint:    { low: '#b8432c', high: '#ffc4a0', gloss: 0.8, grain: [3, 0.01] },   // its light edges
    visor:    { low: '#0c0204', high: '#30080a', gloss: 0.95, grain: [2, 0] },         // dark glass
    wood:     { low: '#3c2112', high: '#b97e44', gloss: 0.25, grain: [4, 0.05] },
    rope:     { low: '#5a4426', high: '#d9b878', gloss: 0.1, grain: [10, 0.06] },
    cloth:    { low: '#3d0a0c', high: '#c8361c', gloss: 0.12, grain: [2.4, 0.04] },
    singed:   { low: '#1a0708', high: '#5a1a10', gloss: 0.1, grain: [4, 0.05], cracks: [3.4, 0.03, '#ff7a22', 1] }, // the burning end of the cloth
    dark:     { low: '#050406', high: '#15121a', gloss: 0.1, grain: [3, 0] }, // holes
    bronze:   { low: '#3a220e', high: '#c4904e', gloss: 0.85, grain: [5, 0.03] },
    chrome:   { low: '#141c26', high: '#d8e6f2', gloss: 1, grain: [1.4, 0.01] },
    nightmetal: { low: '#0a0f1e', high: '#40527e', gloss: 0.8, grain: [3, 0.02], cracks: [2.2, 0.03, '#5a8cff', 0.9] },
    sealed:   { low: '#0c0a12', high: '#4c4658', gloss: 0.9, grain: [1.8, 0.05], cracks: [2.0, 0.05, '#050308', 0] }, // obsidian, whole …
    molten:   { low: '#120a0c', high: '#4a3434', gloss: 0.6, grain: [2.4, 0.06], cracks: [2.1, 0.10, '#ff7a1e', 1] },  // … and broken open
    voidplate: { low: '#0c0618', high: '#54397c', gloss: 0.9, grain: [2, 0.02] },
    copper:   { low: '#43200f', high: '#b87446', gloss: 0.8, grain: [5, 0.02] },
    gold:     { low: '#452c0a', high: '#c99a40', gloss: 0.9, grain: [4, 0.02] },
    casing:   { low: '#0f1c24', high: '#3a5c6a', gloss: 0.4, grain: [5, 0.01] },
    mirror:   { low: '#18283e', high: '#a4c0d6', gloss: 1, grain: [1, 0.01] },
    ruby:     { low: '#360614', high: '#b03c58', gloss: 0.95, grain: [1.4, 0.03] },
    lacquer:  { low: '#26083a', high: '#8a3c9a', gloss: 0.9, grain: [3, 0.01] },
    teal:     { low: '#08303a', high: '#3f8f98', gloss: 0.7, grain: [3, 0.02] },
    paper:    { low: '#544a3e', high: '#c2b7a0', gloss: 0.05, grain: [4, 0.03] },
    ink:      { low: '#0b0912', high: '#38324a', gloss: 0.9, grain: [2, 0] },
    wax:      { low: '#66502f', high: '#d8c698', gloss: 0.4, grain: [3, 0.02] },
    bottle:   { low: '#142416', high: '#5c8a50', gloss: 0.95, grain: [2, 0.01] },
    // Shining
    ember:    { low: '#ff5a12', high: '#ffd884', glow: 1, grain: [3, 0.02] },
    hot:      { low: '#ffb040', high: '#fff6d8', glow: 1, grain: [3, 0] },
    amber:    { low: '#ff9a20', high: '#ffe39a', glow: 1, grain: [3, 0] },
    arcane:   { low: '#2f8cff', high: '#c8ecff', glow: 1, grain: [3, 0] },
    spectre:  { low: '#4cc4e8', high: '#e8ffff', glow: 1, grain: [3, 0] },
    slime:    { low: '#4fc81c', high: '#dcff94', glow: 0.8, grain: [3, 0.02] },
    bolt:     { low: '#ffc830', high: '#fffbd0', glow: 1, grain: [3, 0] },
    rift:     { low: '#8a3cff', high: '#f0d4ff', glow: 1, grain: [3, 0] },
    magenta:  { low: '#ff1cb4', high: '#ffc4f2', glow: 0.9, grain: [3, 0] },
    cyan:     { low: '#0cc4e8', high: '#ccffff', glow: 0.9, grain: [3, 0] },
    spirit:   { low: '#a860f0', high: '#f4e0ff', glow: 0.9, grain: [3, 0] },
    gleam:    { low: '#c4d4ff', high: '#ffffff', glow: 1, grain: [3, 0] },
    heal:     { low: '#28d070', high: '#d0ffd8', glow: 1, grain: [3, 0] },
};
