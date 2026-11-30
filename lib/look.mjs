// ============================================================================
// LOOK — how a map is painted, kept apart from what is on it. A look is plain data:
//   fonts      label and title families (TTF files in fonts/; resvg loads every file there)
//   paper/ink  page, text, rules, accent and label halo colours
//   grain      paper texture strength; neatline, compass and cartouche follow paper/ink
//   ground     semantic ground colours a world's cover() mixes (meadow, dry, lush, wet,
//              sand, earth, forest, forestDeep, scrub); worlds name types, the look paints them
//   canopy     crown colours for region-scale woods
//   relief     multiplier on hillshade strength
//   roles      ~25 named colours (water, road, roofs[], fields[], tree, yard, stone, ...) that
//              rolesCss() spreads over every class: the quick way to repaint everything
//   css        rules appended after the roles (recolour any single class, hide ridges, ...)
//   filter     optional SVG filter primitives applied to the whole drawing under the labels
//   symbols    optional symbol set to use with this look (lib/symbols/<name>.mjs)
// Use: useLook('grim') (or a look object) BEFORE building the world, because ground colours
// are sampled while the terrain raster is made. finishMap reads the same current look.
// Built-in looks live in lib/looks/*.mjs; a new look is one small file.
// ============================================================================

import { useSymbols } from './symbols.mjs';
import { importExtension } from './extension.mjs';

export const ATLAS = {
  name: 'atlas',
  fonts: { label: 'IM FELL English', title: 'Ma Shan Zheng' },
  paper: '#efe4c6', ink: '#2f2517', inkSoft: '#6b5c42', rule: '#362d1e', accent: '#a63b23', halo: '#efe4c6',
  grain: 0.16,
  ground: {
    meadow: [214, 212, 166], dry: [222, 210, 160], lush: [194, 204, 148], wet: [176, 188, 146],
    sand: [220, 206, 162], earth: [206, 190, 150], forest: [104, 128, 82], forestDeep: [84, 106, 66], scrub: [168, 176, 118],
  },
  canopy: { forest: [82, 108, 62], forest2: [100, 124, 72], copse: [104, 130, 76], copse2: [120, 140, 82] },
  relief: 1,
  css: '',
  filter: null,
};

let current = ATLAS;
const registry = new Map([['atlas', ATLAS]]);

export function registerLook(look) {
  const full = { ...ATLAS, ...look, ground: { ...ATLAS.ground, ...look.ground }, canopy: { ...ATLAS.canopy, ...look.canopy } };
  full.css = `${rolesCss(look.roles)}\n${look.css || ''}`;            // roles first, raw css can refine them
  registry.set(look.name, full);
  return full;
}
export async function loadLook(name) {
  // validated and contained before anything is imported (lib/extension.mjs)
  if (!registry.has(name)) { const mod = await importExtension('look', name); registerLook(mod.default); }
  return registry.get(name);
}
// Set the current look by name (built-in) or object. Returns it.
// The look and its symbol set change together: if either fails to load, both stay as they were.
export async function useLook(nameOrLook = 'atlas') {
  const next = typeof nameOrLook === 'string' ? await loadLook(nameOrLook) : registerLook(nameOrLook);
  await useSymbols(next.symbols ?? 'atlas');                           // a look brings its symbol set, or the base one
  current = next;
  return current;
}
export const look = () => current;
// Ground colour by type, from the current look: cover(x, y, h) => mix(ground('meadow'), ground('dry'), t)
export const ground = (type) => current.ground[type] || ATLAS.ground[type] || [200, 200, 180];
export const canopyColor = (type) => current.canopy[type] || ATLAS.canopy[type];
// A look name from the command line: node map.mjs --look grim
export const lookArg = () => { const i = process.argv.indexOf('--look'); return i > 0 ? process.argv[i + 1] : 'atlas'; };

// --- Roles: a look's palette in ~25 named colours, expanded onto every class ----------
// Any role left out keeps the atlas colour. roofs and fields are ramps (4-8 colours) that
// are spread over the roof tones and field kinds; ridges: a colour or 'none'.
const ROOF_SLOTS = ['roofA', 'roofB', 'roofC', 'roofD', 'thatch', 'slate', 'godown', 'godown2', 'inner', 'inner2', 'indigo', 'verdigris', 'vault', 'tannery'];
const FIELD_SLOTS = ['paddy', 'paddy2', 'paddy-water', 'stubble', 'fallow', 'bed', 'bed2', 'garden-plot', 'garden'];
export function rolesCss(r = {}) {
  const out = [];
  const rule = (sel, body) => out.push(`${sel}{${body}}`);
  if (r.water) { rule('.water-river,.water-canal,.water-lake,.floor-pond,.lotus-water', `fill:${r.water}`); rule('.water-lake', `stroke:${r.waterEdge || r.water}`); }
  if (r.shoal) rule('.water-shoal', `fill:${r.shoal}`), rule('.lake-rim', `stroke:${r.shoal}`);
  if (r.flow) rule('.river-flow', `stroke:${r.flow}`);
  if (r.marsh) rule('.marsh,.brook-reeds,.floor-reeds,.mere-reeds', `fill:${r.marsh}`), rule('.marsh-symbol', `stroke:${r.marsh}`);
  if (r.road) rule('.village-road', `stroke:${r.road}`);
  if (r.roadEdge) rule('.village-road-edge', `stroke:${r.roadEdge}`);
  if (r.rut) rule('.road-rut', `stroke:${r.rut}`);
  if (r.roofs) ROOF_SLOTS.forEach((t, i) => rule(`.roof-${t}`, `fill:${r.roofs[i % r.roofs.length]}${r.roofLine ? `;stroke:${r.roofLine}` : ''}`));
  if (r.roofAccent) rule('.roof-shrine', `fill:${r.roofAccent}${r.roofLine ? `;stroke:${r.roofLine}` : ''}`);
  if (r.ruin) rule('.roof-ruin', `fill:${r.ruin}`);
  if (r.ridges) rule('.roof-ridges', r.ridges === 'none' ? 'display:none' : `stroke:${r.ridges}`);
  if (r.shadow) rule('.roof-shadows path,.tree-shadow,.bridge-shadow,.v-shadow', `fill:${r.shadow}`);
  if (r.shadowOpacity !== undefined) rule('.roof-shadows path,.tree-shadow', `fill-opacity:${r.shadowOpacity}`);
  if (r.tree) rule('.tree-canopy', `fill:${r.tree}`), rule('.arch-bamboo circle', `fill:${r.tree}`);
  if (r.treeLine) rule('.tree-outline', `fill:${r.treeLine};stroke:${r.treeLine}`), rule('.tree-canopy', `stroke:${r.treeLine}`);
  if (r.treeLight) rule('.tree-hi', `fill:${r.treeLight}`);
  if (r.fields) FIELD_SLOTS.forEach((k, i) => rule(`.floor-${k}`, `fill:${r.fields[i % r.fields.length]}${r.fieldLine ? `;stroke:${r.fieldLine}` : ''}`));
  if (r.ditch) rule('.field-ditch', `stroke:${r.ditch}`);
  if (r.yard) rule('.floor-farmyard,.floor-beaten-earth,.floor-plaza,.floor-granary-yard,.floor-kiln-yard,.floor-lane,.floor-wat,.floor-cremation', `fill:${r.yard}${r.yardLine ? `;stroke:${r.yardLine}` : ''}`);
  if (r.stone) rule('.floor-stone,.floor-cobbles,.floor-basalt-court,.floor-rampart,.arch-steps rect,.arch-well .w0,.arch-tower .t1,.bridge-deck', `fill:${r.stone}`);
  if (r.wood) rule('.floor-deck,.floor-planks,.v-hull,.arch-crate rect,.arch-crate circle,.arch-cart rect,.arch-barrels circle', `fill:${r.wood}`);
  if (r.wall) rule('.compound-wall,.town-wall,.bridge-parapet', `stroke:${r.wall}`), rule('.floor-palisade-wall', `fill:${r.wall}`);
  if (r.hedge) rule('.floor-thorn-wall,.thorn-bramble', `fill:${r.hedge}`);
  if (r.line) rule('.plot-fence,.contour,.contour-major,.palisade-spikes,.thorn-spikes', `stroke:${r.line}`);
  if (r.grass) rule('.grass-tuft', `stroke:${r.grass}`);
  if (r.accent) rule('.floor-stall,.market-stall,.v-sail,.v-cabin,.arch-silo .si1', `fill:${r.accent}`);
  if (r.meadow) rule('.floor-meadow', `fill:${r.meadow}`);
  if (r.crop) rule('.arch-haystack circle,.arch-silo .si1,.arch-lime-heap .l0', `fill:${r.crop}`);
  if (r.lamp) rule('.arch-lamp .glow,.arch-lamp .glow2', `fill:${r.lamp}`);
  return out.join('\n');
}

// --- Legibility check for a look (run by the audit) ------------------------------------
// WCAG contrast ratios between the pairs a map reader relies on. A new look should pass
// these before anyone paints a whole map with it.
const toRgb = (c) => (Array.isArray(c) ? c : c.length === 4 ? [...c.slice(1)].map((h) => parseInt(h + h, 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lumOf = (c) => { const [r, g, b] = toRgb(c); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export function lookWarnings(L = current) {
  const w = [], r = L.roles || {}, meadow = L.ground.meadow;
  const avg = (cs) => cs.map(toRgb).reduce((a, c) => a.map((v, i) => v + c[i] / cs.length), [0, 0, 0]);
  // a fill may sit close to the ground if its outline stands out (line contrast >= 3)
  const check = (name, a, b, min, line) => { const c = contrast(a, b); if (c < min && !(line && contrast(line, b) >= 3)) w.push(`look '${L.name}': ${name} contrast ${c.toFixed(2)} < ${min} and no outline to carry it (hard to read)`); };
  check('label ink on halo', L.ink, L.halo, 4.5);
  if (r.roofs) check('roofs on ground', avg(r.roofs), meadow, 1.25, r.roofLine);
  if (r.water) check('water on ground', r.water, meadow, 1.4);
  if (r.road) check('roads on ground', r.road, meadow, 1.12, r.roadEdge);
  return w;
}
