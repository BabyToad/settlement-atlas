// __NAME__ — a look (how maps are painted). Made with `atlas add look __NAME__`.
// Use it: `useLook('__NAME__')` before the world builds, or `--look __NAME__` on frames that read lookArg().
// Fill in what you want to change; anything left out keeps the atlas look. Check the
// legibility warnings after a render (label/halo, roofs/ground, water/ground, roads/ground).
// Worked examples: lib/looks/grim.mjs (dark fantasy), lib/looks/kambara.mjs (from a reference image).
export default {
  name: '__NAME__',
  fonts: { label: 'IM FELL English', title: 'Ma Shan Zheng' },   // families in lib/fonts.mjs
  paper: '#efe4c6', ink: '#2f2517', inkSoft: '#6b5c42', rule: '#362d1e', accent: '#a63b23', halo: '#efe4c6',
  grain: 0.16,                 // paper texture, 0 = none
  relief: 1,                   // hillshade strength
  // symbols: 'grim',          // a symbol set to draw with this look (lib/symbols/<name>.mjs)
  ground: { meadow: [214, 212, 166], dry: [222, 210, 160], lush: [194, 204, 148], wet: [176, 188, 146], sand: [220, 206, 162], earth: [206, 190, 150], forest: [104, 128, 82] },
  roles: {
    // water: '#476d68', road: '#e9dcbd', roadEdge: '#b9a57e', roofs: ['#c69a6f', '#ba8c63', '#ad835e', '#ceb087'], roofLine: '#523c26',
    // tree: '#6c8754', treeLine: '#3f5230', fields: ['#9fb977', '#b2c68a', '#a6bfb3', '#cbbf86'], yard: '#e2d4ae', stone: '#b9b2a3', accent: '#c76c4a',
  },
  css: '',                     // any class the roles miss, e.g. '.arch-stupa .s1{fill:#888}'
};
