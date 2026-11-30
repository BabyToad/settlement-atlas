// Modern topographic sheet: white paper, flat fills, no shadows or ridges, blue water
// with a darker edge, cased white roads, orange-brown contours, a clean sans-serif.
export default {
  name: 'survey',
  fonts: { label: 'Fira Sans', title: 'Fira Sans' },
  paper: '#fbfaf6', ink: '#1d2a33', inkSoft: '#5b6b75', rule: '#1d2a33', accent: '#d6402b', halo: '#ffffff',
  grain: 0,
  relief: 0.35,
  ground: { meadow: [246, 244, 234], dry: [244, 240, 226], lush: [232, 240, 220], wet: [220, 234, 226], sand: [246, 238, 210], earth: [238, 234, 226], forest: [200, 226, 190], forestDeep: [186, 216, 176], scrub: [226, 236, 210] },
  canopy: { forest: [184, 214, 170], forest2: [196, 222, 182], copse: [196, 222, 182], copse2: [206, 228, 192] },
  roles: {
    water: '#a9d2ee', waterEdge: '#5d9cc7', shoal: '#c6e2f4', flow: '#8cbfe2', marsh: '#cfe5d6',
    road: '#ffffff', roadEdge: '#7a838a',
    roofs: ['#c9bba9', '#c4b5a2', '#cfc2b0', '#bfb09c'], roofAccent: '#b8a58d', roofLine: '#7d6e5e', ridges: 'none', ruin: '#d6d0c8',
    shadow: '#000', shadowOpacity: 0, tree: '#b9dba8', treeLine: '#7fb06a',
    fields: ['#eef3dc', '#e6efd2', '#f0f2e0', '#e9edd6'], fieldLine: '#c5cfae', ditch: '#8cbfe2',
    yard: '#f1ede4', yardLine: '#d6cfc2', stone: '#d9d4cc', wood: '#cbb79a', wall: '#6d6258', hedge: '#9cc48a',
    line: '#d9b38c', crop: '#e3d6b4', accent: '#e07a5f', meadow: '#f6f4ea',
  },
  css: '.contour{stroke:#d9a06b;stroke-opacity:.7}.contour-major{stroke:#c98a52}.plot-fence{stroke-dasharray:none;stroke:#ddd6ca}'
    + '.road-rut,.grass-tuft,.tree-hi,.arch-haystack,.marsh-symbol,.river-flow,.bridge-shadow,.v-shadow{display:none}.tree-canopy{stroke-opacity:0}',
};
