// ============================================================================
// RENDERER — SVG for roofs, props, trees, floors, bridges and boats. Pure string
// builders; classes are styled by lib/style.mjs, so every map shares one look.
// ============================================================================
import { fmt, add, sub, mul, len, lerp, ringToPath, buildRoofRidge, ensureCW } from './geom.mjs';
export { MAP_CSS } from './style.mjs';

// Roof tones in paint order; each has a .roof-<tone> class in style.mjs. A look or symbol set
// adds a tone just by giving it a .roof-<tone> CSS rule: tones not listed here paint after these.
export const ROOF_TONES = ['inner', 'inner2', 'godown', 'godown2', 'roofA', 'roofB', 'roofC', 'roofD', 'thatch', 'slate', 'indigo', 'vault', 'verdigris', 'tannery', 'shrine', 'ruin'];

// roofs: [{ pts, tone, ridgePath?, hipped? }] -> drop shadows, tone layers, ridge lines.
export function roofsSvg(roofs) {
  const tones = [...ROOF_TONES, ...new Set(roofs.map((r) => r.tone).filter((t) => t && !ROOF_TONES.includes(t)))];
  const buckets = Object.fromEntries(tones.map((t) => [t, []]));
  const ridges = [];
  for (const r of roofs) {
    (buckets[r.tone] || buckets.roofA).push(ringToPath(r.pts));
    const rp = r.ridgePath === undefined ? buildRoofRidge(ensureCW(r.pts), !!r.hipped) : r.ridgePath;
    if (rp) ridges.push(rp);
  }
  return `<g class="roof-shadows" transform="translate(0.9,1.2)"><path d="${Object.values(buckets).flat().join(' ')}"/></g>
  ${tones.map((t) => `<path class="roof-${t}" d="${buckets[t].join(' ')}"/>`).join('')}
  <path class="roof-ridges" d="${ridges.join(' ')}"/>`;
}

const circ = (x, y, r) => `M${fmt(x - r)} ${fmt(y)}a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(r * 2)} 0a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-r * 2)} 0`;
// trees: [[x, y, r]] -> soft shadow, lobed canopy (4-5 overlapping lobes, fixed per
// tree position so rebuilds are stable) and a highlight.
const lobes = (x, y, r) => {
  const k = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1, n = 4 + Math.round(k);
  let d = circ(x, y, r * 0.72);
  for (let i = 0; i < n; i++) { const a = k * 6.283 + (i * 6.283) / n; d += circ(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * (0.5 + 0.08 * ((i + n) % 3))); }
  return d;
};
export function treesSvg(trees) {
  const lobeD = trees.map(([x, y, r]) => lobes(x, y, r)).join(' ');
  return `<path class="tree-shadow" d="${trees.map(([x, y, r]) => circ(x + r * 0.28, y + r * 0.34, r * 1.02)).join(' ')}"/>`
    + `<path class="tree-outline" d="${lobeD}"/><path class="tree-canopy" d="${lobeD}"/>`
    + `<path class="tree-hi" d="${trees.map(([x, y, r]) => circ(x - r * 0.26, y - r * 0.28, r * 0.38)).join(' ')}"/>`;
}

// floors: [{ pts, kind }] -> one path per floor, class floor-<kind>.
export function floorsSvg(floors) {
  return floors.map((f) => `<path class="floor-${f.kind}" d="${ringToPath(f.pts)}"/>`).join('');
}

// props: { kind, x, y, ang, r?, s? } -> small architectural symbol. Native sizes are town-map
// symbols, not true scale: crane ~11 m, crates cluster ~9 x 7 m, kiln 10 m, kiln-lg 20 m, pens
// 18 x 12 m, slipway 17 m, rack 10 m, steps 8 m, haystack 5 m, well 2.6 m, silo/stupa/tower/rubble
// = r. barrels (~1.3 m), cart (~3.5 m) and waterwheel (r = 2.2 m; set ang so the axle
// runs along the stream's cross direction) are true scale. On battle maps pass s (e.g. 0.3) to shrink.
export function propSvg(p) {
  const tr = `transform="translate(${fmt(p.x)},${fmt(p.y)}) rotate(${fmt(p.ang || 0)})${p.s ? ` scale(${p.s})` : ''}"`;
  if (p.kind === 'crane') return `<g class="arch-crane" ${tr}><rect x="-2.2" y="-2.2" width="4.4" height="4.4"/><line x1="0" y1="0" x2="11" y2="9"/><line x1="-1.5" y1="1.5" x2="9" y2="10"/><circle cx="11" cy="9" r="1.4"/></g>`;
  if (p.kind === 'crates') return `<g class="arch-crate" ${tr}><rect x="-4.5" y="-2.5" width="3.2" height="3.2"/><rect x="-0.5" y="-3.2" width="3.8" height="2.6"/><rect x="-3.2" y="1.2" width="4.2" height="2.6"/><circle cx="3.2" cy="2.0" r="1.4"/></g>`;
  if (p.kind === 'slipway') return `<g class="arch-slipway" ${tr}><line x1="-2.2" y1="-8" x2="-2.2" y2="9"/><line x1="2.2" y1="-8" x2="2.2" y2="9"/><line x1="-3.2" y1="-5" x2="3.2" y2="-5"/><line x1="-3.2" y1="-1" x2="3.2" y2="-1"/><line x1="-3.2" y1="3" x2="3.2" y2="3"/><line x1="-3.2" y1="7" x2="3.2" y2="7"/><path class="v-hull" d="M -2.2 -6 Q 0 -9.5 2.2 -6 L 1.8 4 Q 0 6.5 -1.8 4 Z"/></g>`;
  if (p.kind === 'rack') return `<g class="arch-rack" ${tr}><line x1="-5.2" y1="-2.2" x2="5.2" y2="-2.2"/><line x1="-5.2" y1="2.2" x2="5.2" y2="2.2"/><rect x="-4.0" y="-1.7" width="2.4" height="3.4"/><rect x="-0.8" y="-1.7" width="2.4" height="3.4"/><rect x="2.2" y="-1.7" width="2.4" height="3.4"/></g>`;
  if (p.kind === 'kettle') return `<g class="arch-kettle" ${tr}><circle class="k0" r="3.1"/><circle class="k1" r="1.8"/></g>`;
  if (p.kind === 'kiln') return `<g class="arch-kiln" ${tr}><circle class="k0" r="5.2"/><circle class="k1" r="3.4"/><circle class="k2" r="1.5"/></g>`;
  if (p.kind === 'kiln-lg') return `<g class="arch-kiln-lg" ${tr}><circle class="soot-halo" cx="0" cy="0" r="10.2"/><circle class="kiln-outer" cx="0" cy="0" r="7.4"/><circle class="kiln-mid" cx="0" cy="0" r="4.8"/><circle class="kiln-flue" cx="0" cy="0" r="2.0"/></g>`;
  if (p.kind === 'lime-heap') return `<g class="arch-lime-heap" ${tr}><ellipse class="l0" rx="5.5" ry="3.8"/><ellipse class="l1" cx="-1.2" cy="-0.8" rx="2.8" ry="1.8"/></g>`;
  if (p.kind === 'pens') return `<g class="arch-pens" ${tr}><rect x="-9" y="-6" width="18" height="12"/><line x1="-9" y1="0" x2="9" y2="0"/><line x1="-3" y1="-6" x2="-3" y2="6"/><line x1="3" y1="-6" x2="3" y2="6"/></g>`;
  if (p.kind === 'stupa') { const r = p.r || 5.5; return `<g class="arch-stupa" ${tr}><circle class="s0" r="${fmt(r)}"/><circle class="s1" r="${fmt(r * 0.66)}"/><circle class="s2" r="${fmt(r * 0.3)}"/></g>`; }
  if (p.kind === 'silo') { const r = p.r || 4.5; return `<g class="arch-silo" ${tr}><circle class="si0" cx="0.8" cy="1.1" r="${fmt(r)}"/><circle class="si1" r="${fmt(r)}"/><path class="si2" d="M${fmt(-r)} 0H${fmt(r)}M0 ${fmt(-r)}V${fmt(r)}M${fmt(-r * 0.7)} ${fmt(-r * 0.7)}L${fmt(r * 0.7)} ${fmt(r * 0.7)}M${fmt(-r * 0.7)} ${fmt(r * 0.7)}L${fmt(r * 0.7)} ${fmt(-r * 0.7)}"/><circle class="si3" r="${fmt(r * 0.2)}"/></g>`; }
  if (p.kind === 'bamboo') { const r = p.r || 4.5; let d = ''; for (let i = 0; i < 7; i++) { const a = i * 0.9 + (p.ang || 0) * 0.017, q = i === 0 ? 0 : r * (0.45 + (i % 3) * 0.17); d += `<circle cx="${fmt(Math.cos(a) * q)}" cy="${fmt(Math.sin(a) * q)}" r="${fmt(r * (i === 0 ? 0.55 : 0.42))}"/>`; } return `<g class="arch-bamboo" transform="translate(${fmt(p.x)},${fmt(p.y)})">${d}</g>`; }
  if (p.kind === 'haystack') return `<g class="arch-haystack" ${tr}><circle r="2.6"/><path d="M-1.6 0A1.6 1.6 0 0 1 1.6 0A1 1 0 0 1 -0.4 0"/></g>`;
  if (p.kind === 'pile') return `<g class="arch-pile" ${tr}><circle r="${fmt(p.r || 1.2)}"/></g>`;
  if (p.kind === 'well') return `<g class="arch-well" ${tr}><circle class="w0" r="1.3"/><circle class="w1" r="0.7"/></g>`;
  if (p.kind === 'steps') return `<g class="arch-steps" ${tr}><rect x="-4" y="-2" width="8" height="4"/><line x1="-4" y1="-0.7" x2="4" y2="-0.7"/><line x1="-4" y1="0.7" x2="4" y2="0.7"/></g>`;
  if (p.kind === 'tower') { const r = p.r || 3.5; return `<g class="arch-tower" ${tr}><circle class="t0" cx="0.9" cy="1.2" r="${fmt(r)}"/><circle class="t1" r="${fmt(r)}"/><circle class="t2" r="${fmt(r * 0.62)}"/></g>`; }
  if (p.kind === 'rubble') {
    const r = p.r || 2.5, k = Math.abs(Math.sin(p.x * 12.99 + p.y * 78.23) * 437.5) % 1;
    let d = '';
    for (let i = 0; i < 6; i++) { const a = k * 6.28 + i * 1.9, q = r * (0.2 + ((k * (i + 3)) % 1) * 0.8), s = r * (0.22 + ((k * (i + 7)) % 1) * 0.22), cx = Math.cos(a) * q, cy = Math.sin(a) * q; d += `<rect x="${fmt(cx - s)}" y="${fmt(cy - s * 0.7)}" width="${fmt(s * 2)}" height="${fmt(s * 1.4)}" transform="rotate(${fmt(a * 40)} ${fmt(cx)} ${fmt(cy)})"/>`; }
    return `<g class="arch-rubble" ${tr}>${d}</g>`;
  }
  if (p.kind === 'waterwheel') { const r = p.r || 2.2, w = r * 0.45; let sp = ''; for (let i = -3; i <= 3; i++) sp += `<line x1="${fmt(-w)}" y1="${fmt((i * r) / 3.4)}" x2="${fmt(w)}" y2="${fmt((i * r) / 3.4)}"/>`; return `<g class="arch-waterwheel" ${tr}><rect class="ww0" x="${fmt(-w)}" y="${fmt(-r)}" width="${fmt(2 * w)}" height="${fmt(2 * r)}" rx="${fmt(w * 0.3)}"/>${sp}<line class="ax" x1="${fmt(-w * 1.8)}" y1="0" x2="${fmt(w * 1.8)}" y2="0"/></g>`; }
  if (p.kind === 'lamp') return `<g class="arch-lamp" transform="translate(${fmt(p.x)},${fmt(p.y)})"><circle class="glow" r="${fmt(p.r || 7)}"/><circle class="glow2" r="${fmt((p.r || 7) * 0.45)}"/><circle class="post" r="0.45"/></g>`;
  if (p.kind === 'chimney') return `<g class="arch-chimney" ${tr}><rect class="smoke" x="-1" y="-1" width="${fmt((p.r || 1.6) * 3)}" height="2" rx="1"/><rect x="-0.9" y="-0.9" width="1.8" height="1.8"/></g>`;
  if (p.kind === 'barrels') return `<g class="arch-barrels" ${tr}><circle cx="-0.5" cy="0" r="0.32"/><circle cx="0.2" cy="-0.25" r="0.32"/><circle cx="0.25" cy="0.45" r="0.32"/></g>`;
  if (p.kind === 'cart') return `<g class="arch-cart" ${tr}><rect x="-1.1" y="-0.7" width="2.2" height="1.4"/><line x1="1.1" y1="-0.35" x2="2.6" y2="-0.35"/><line x1="1.1" y1="0.35" x2="2.6" y2="0.35"/><line class="ax" x1="0" y1="-0.95" x2="0" y2="0.95"/></g>`;
  return '';
}

// Every prop kind propSvg draws (any other kind draws nothing; the audit warns).
export const PROP_KINDS = ['crane', 'crates', 'slipway', 'rack', 'kettle', 'kiln', 'kiln-lg', 'lime-heap', 'pens', 'stupa', 'silo', 'bamboo', 'haystack', 'pile', 'well', 'steps', 'tower', 'rubble', 'barrels', 'cart', 'waterwheel', 'lamp', 'chimney'];

// Bridge deck with parapets and a mid rib, from p1 to p2 across the water.
export function bridgeSvg(p1, p2, width, major = false) {
  const d = sub(p2, p1), l = len(d) || 1;
  const t = [d[0] / l, d[1] / l], n = [-t[1], t[0]], hw = width * 0.5;
  const a = add(p1, mul(n, hw)), b = add(p2, mul(n, hw)), c = sub(p2, mul(n, hw)), e = sub(p1, mul(n, hw));
  const deck = ringToPath([a, b, c, e]);
  const r1 = `M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}`, r2 = `M${fmt(e[0])} ${fmt(e[1])}L${fmt(c[0])} ${fmt(c[1])}`;
  const m1 = lerp(a, b, 0.5), m2 = lerp(e, c, 0.5);
  return `<g class="bridge ${major ? 'bridge-major' : ''}">
    <path class="bridge-shadow" d="${deck}" transform="translate(1.4,2.0)"/>
    <path class="bridge-deck" d="${deck}"/>
    <path class="bridge-parapet" d="${r1} ${r2}"/>
    <line class="bridge-rib" x1="${fmt(m1[0])}" y1="${fmt(m1[1])}" x2="${fmt(m2[0])}" y2="${fmt(m2[1])}"/>
  </g>`;
}

// Boat symbol: bigjunk, junk, barge or (default) sampan.
export function vesselSvg(b) {
  if (b.kind === 'bigjunk') {
    return `<g class="vessel" transform="translate(${fmt(b.x)},${fmt(b.y)}) rotate(${fmt(b.ang)})">
      <path class="v-shadow" d="M -15 0 Q -11 -4.4 4.2 -4.2 L 15 -2.2 L 17 0 L 15 2.2 L 4.2 4.2 Q -11 4.4 -15 0 Z" transform="translate(1.2,1.6)"/>
      <path class="v-hull" d="M -15 0 Q -11 -4.4 4.2 -4.2 L 15 -2.2 L 17 0 L 15 2.2 L 4.2 4.2 Q -11 4.4 -15 0 Z"/>
      <rect class="v-cabin" x="-11" y="-2" width="6.2" height="4" rx="0.5"/>
      <path class="v-sail" d="M 1 -1 L 7.5 -6 L 9 3.6 L 1.5 2.6 Z"/>
      <line class="v-spar" x1="7.5" y1="-5.2" x2="7.5" y2="5.2"/>
    </g>`;
  }
  if (b.kind === 'junk') {
    return `<g class="vessel" transform="translate(${fmt(b.x)},${fmt(b.y)}) rotate(${fmt(b.ang)})">
      <path class="v-hull" d="M -9.5 0 Q -6 -2.8 3.2 -2.6 L 9.5 -1.3 L 11 0 L 9.5 1.3 L 3.2 2.6 Q -6 2.8 -9.5 0 Z"/>
      <rect class="v-cabin" x="-6.5" y="-1.4" width="4" height="2.8" rx="0.4"/>
      <line class="v-spar" x1="2" y1="-3.6" x2="2" y2="3.6"/>
    </g>`;
  }
  if (b.kind === 'barge') {
    return `<g class="vessel" transform="translate(${fmt(b.x)},${fmt(b.y)}) rotate(${fmt(b.ang)})">
      <path class="v-hull" d="M -6.5 -1.6 L 5.5 -1.6 L 7.2 0 L 5.5 1.6 L -6.5 1.6 Z"/>
      <rect class="v-awning" x="-3.8" y="-1.1" width="6.4" height="2.2" rx="0.4"/>
    </g>`;
  }
  return `<g class="vessel" transform="translate(${fmt(b.x)},${fmt(b.y)}) rotate(${fmt(b.ang)})"><path class="v-hull" d="M -4 0 Q -1 -1.2 4 0 Q -1 1.2 -4 0 Z"/></g>`;
}
