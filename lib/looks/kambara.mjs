// Snow at night, derived from a reference: Hiroshige, "Evening Snow at Kambara" (public domain).
// `atlas palette <image> 8` gave: snow paper #dbd3c9, warm greys #c4b8a8 #a0958b #807870 #5e5953,
// ink #2b2b27, and a rare prussian blue #1e3956 (the travellers' clothes) kept for accents.
// Snow lies on every roof and field; trees are ink with snow caps; the brush title stays.
export default {
  name: 'kambara',
  fonts: { label: 'IM FELL English', title: 'Ma Shan Zheng' },
  paper: '#dbd3c9', ink: '#2b2b27', inkSoft: '#5e5953', rule: '#2b2b27', accent: '#1e3956', halo: '#e6e0d6',
  grain: 0.24,
  relief: 1.6,
  ground: { meadow: [226, 220, 210], dry: [232, 226, 216], lush: [214, 208, 198], wet: [196, 190, 182], sand: [220, 212, 200], earth: [200, 192, 180], forest: [94, 89, 83], forestDeep: [64, 62, 57], scrub: [176, 168, 156] },
  canopy: { forest: [64, 62, 57], forest2: [94, 89, 83], copse: [94, 89, 83], copse2: [128, 120, 112] },
  roles: {
    water: '#5e5953', waterEdge: '#2b2b27', shoal: '#807870', flow: '#a0958b', marsh: '#a0958b',
    road: '#c4b8a8', roadEdge: '#807870', rut: '#a0958b',
    roofs: ['#ece7df', '#e4ded5', '#f2eee8', '#dbd3c9'], roofAccent: '#1e3956', roofLine: '#2b2b27', ridges: '#807870', ruin: '#a0958b',
    shadow: '#2b2b27', shadowOpacity: 0.35, tree: '#cfc8bd', treeLine: '#2b2b27', treeLight: '#f4f1ec',
    fields: ['#e8e3da', '#e2dcd2', '#ebe6de', '#dcd5ca'], fieldLine: '#c4b8a8', ditch: '#807870',
    yard: '#e0d9ce', yardLine: '#a0958b', stone: '#a0958b', wood: '#5e5953', wall: '#2b2b27', hedge: '#413e39',
    line: '#807870', grass: '#a0958b', accent: '#1e3956', crop: '#e4ded5', meadow: '#e2dcd2',
  },
};
