// Industrial night, in the spirit of haunted canal cities: cold blue-grey ink, black
// water, fog-pale streets, a single lamplight amber for accents; typewriter labels.
export default {
  name: 'soot',
  fonts: { label: 'Courier Prime', title: 'Bebas Neue' },
  paper: '#1b1f24', ink: '#d7dde2', inkSoft: '#8c98a3', rule: '#05070a', accent: '#d9a441', halo: '#11151a',
  grain: 0.22,
  relief: 0.8,
  ground: { meadow: [58, 64, 70], dry: [66, 70, 74], lush: [52, 60, 62], wet: [44, 52, 56], sand: [78, 80, 80], earth: [70, 70, 72], forest: [34, 42, 44], forestDeep: [26, 32, 34], scrub: [50, 56, 58] },
  canopy: { forest: [30, 38, 40], forest2: [38, 46, 48], copse: [40, 48, 50], copse2: [48, 56, 58] },
  roles: {
    water: '#0b1216', waterEdge: '#05090b', shoal: '#16222a', flow: '#2a3b46', marsh: '#25302f',
    road: '#8b939a', roadEdge: '#2a3036', rut: '#5f676e',
    roofs: ['#5c6670', '#66707a', '#545c64', '#707a84', '#68707a', '#4e565e', '#76808a', '#5e6870'], roofAccent: '#d9a441', roofLine: '#0a0d10', ridges: '#7d8994', ruin: '#3a3f44',
    shadow: '#000', shadowOpacity: 0.5, tree: '#2b3633', treeLine: '#0b100f', treeLight: '#3e4c48',
    fields: ['#3a423f', '#434a45', '#353d3c', '#4a4c47'], fieldLine: '#1c2224', ditch: '#0f1a20',
    yard: '#4d545a', yardLine: '#22282d', stone: '#6c747b', wood: '#4a3f36', wall: '#07090b', hedge: '#232c29',
    line: '#0e1215', crop: '#5f6366', lamp: '#e8b75a', grass: '#4d5558', accent: '#d9a441', meadow: '#3a4046',
  },
  css: '.map-label{letter-spacing:.05em}',
};
