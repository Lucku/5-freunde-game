// materials.js — what the parts are made of. See render/forge.js for the fields.
// Shared by all characters, so that the world looks like one world.

export const MATERIALS = {
    // Rock
    stone:    { low: '#3b3431', high: '#b3a898', gloss: 0.18, grain: [3.4, 0.10], cracks: [2.6, 0.07, '#241c1a', 0] },
    boulder:  { low: '#2f211a', high: '#a67c58', gloss: 0.15, grain: [2.6, 0.12], cracks: [1.9, 0.09, '#1c110b', 0] },
    basalt:   { low: '#1d1a20', high: '#6a6168', gloss: 0.3, grain: [3, 0.10], cracks: [2.2, 0.05, '#0e0b0e', 0] },
    magma:    { low: '#1c1110', high: '#6b4236', gloss: 0.3, grain: [3, 0.07], cracks: [2.7, 0.08, '#ff8a2a', 1] },
    obsidian: { low: '#15101c', high: '#5b4a68', gloss: 0.95, grain: [1.4, 0.04] },
    // Living
    bone:     { low: '#7d6847', high: '#f6ead0', gloss: 0.35, grain: [2.2, 0.03], cracks: [1.5, 0.05, '#3a2718', 0] },
    mask:     { low: '#9c7f58', high: '#fff3da', gloss: 0.5, grain: [2, 0.02] },
    horn:     { low: '#2a1c16', high: '#d8b98a', gloss: 0.5, grain: [7, 0.04] },
    white:    { low: '#b58d62', high: '#fff4d8', gloss: 0.95, grain: [2, 0.01], cracks: [2.4, 0.01, '#d0503a', 0] }, // of an eye
    flesh:    { low: '#5a1f24', high: '#d87a5c', gloss: 0.6, grain: [4, 0.04] },
    // Made
    iron:     { low: '#1a1c22', high: '#767f8b', gloss: 0.6, grain: [5, 0.02] },
    steel:    { low: '#2c323c', high: '#a3acb8', gloss: 0.75, grain: [6, 0.01] },
    brass:    { low: '#5e3a10', high: '#ffd070', gloss: 0.9, grain: [5, 0.02] },
    armor:    { low: '#4a1410', high: '#d9533a', gloss: 0.6, grain: [3, 0.03] }, // painted plates, worn
    wood:     { low: '#3c2112', high: '#b97e44', gloss: 0.25, grain: [4, 0.05] },
    rope:     { low: '#5a4426', high: '#d9b878', gloss: 0.1, grain: [10, 0.06] },
    cloth:    { low: '#3d0a0c', high: '#c8361c', gloss: 0.12, grain: [2.4, 0.04] },
    singed:   { low: '#1a0708', high: '#5a1a10', gloss: 0.1, grain: [4, 0.05], cracks: [3.4, 0.03, '#ff7a22', 1] }, // the burning end of the cloth
    dark:     { low: '#050406', high: '#15121a', gloss: 0.1, grain: [3, 0] }, // holes
    // Shining
    ember:    { low: '#ff5a12', high: '#ffd884', glow: 1, grain: [3, 0.02] },
    hot:      { low: '#ffb040', high: '#fff6d8', glow: 1, grain: [3, 0] },
    amber:    { low: '#ff9a20', high: '#ffe39a', glow: 1, grain: [3, 0] },
};
