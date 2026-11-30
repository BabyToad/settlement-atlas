// Dark fantasy: a war map on dark vellum. Bruised earth, black water, charcoal and rust
// roofs, blood-red accents, blackletter title.
export default {
  name: 'grim',
  symbols: 'grim',
  fonts: { label: 'IM FELL English', title: 'Pirata One' },
  paper: '#2b2620', ink: '#e4d8bc', inkSoft: '#a89878', rule: '#0f0c09', accent: '#9e1b14', halo: '#1a1612',
  grain: 0.28,
  relief: 1.5,
  ground: { meadow: [86, 84, 68], dry: [98, 90, 72], lush: [70, 78, 60], wet: [58, 66, 56], sand: [110, 100, 82], earth: [92, 78, 64], forest: [40, 50, 38], forestDeep: [30, 38, 30], scrub: [66, 70, 52] },
  canopy: { forest: [32, 42, 30], forest2: [44, 54, 38], copse: [48, 58, 40], copse2: [58, 64, 44] },
  roles: {
    water: '#121c1e', waterEdge: '#0a1012', shoal: '#24302f', flow: '#3a4a48', marsh: '#3c4434',
    road: '#6e6352', roadEdge: '#2a231b', rut: '#4e4436',
    roofs: ['#3d3532', '#4a3f38', '#352d2a', '#54463c', '#5a4d3a', '#2e2b2b', '#433a33', '#3a3330'], roofAccent: '#7a1712', roofLine: '#0e0b09', ridges: '#8a7a64', ruin: '#4a4540',
    shadow: '#000', shadowOpacity: 0.45, tree: '#2f3d2c', treeLine: '#0f140e', treeLight: '#4c5a40',
    fields: ['#4d5236', '#56583a', '#3e4a40', '#5e553c', '#4b4a36'], fieldLine: '#2a2a1e', ditch: '#1c2626',
    yard: '#5c5242', yardLine: '#2b241c', stone: '#77705f', wood: '#4a3524', wall: '#120e0b', hedge: '#1f2a1a',
    line: '#16120e', crop: '#6e6044', grass: '#6c6a4c', accent: '#7a1712', meadow: '#56523f',
  },
};
