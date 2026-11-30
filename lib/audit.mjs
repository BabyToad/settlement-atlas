// ============================================================================
// AUDIT — mechanical checks on a collected map, run by finishMap. Finds what an
// eye misses at overview size: roofs standing in water or on a road, buildings
// half inside each other, labels off the sheet or on top of each other, classes
// the style sheet does not know, a grid that does not divide the frame, and
// building sizes that are not true scale. Returns { counts, warnings, issues, hotspots }.
// issues are map points; the contact sheet rings them in magenta.
// ============================================================================
import { polyCentroid, pointInPoly, polyAreaSigned } from './geom.mjs';
import { polylineDistance } from './terrain.mjs';
import { MAP_CSS } from './style.mjs';
import { ROOF_TONES, PROP_KINDS } from './render.mjs';

const MAX = 12;   // sample points kept per issue kind

export function auditMap(m, { frame, square, sqW, sqH, pxW, pxH, labelDefault }) {
  const warnings = [], issues = {};
  const note = (kind, pt) => { (issues[kind] ||= []).length < MAX && issues[kind].push(pt.map((v) => +v.toFixed(1))); };
  const inFrame = ([x, y]) => x >= frame.x && x <= frame.x + frame.w && y >= frame.y && y <= frame.y + frame.h;
  const roofs = m.roofs.filter((r) => r.pts && r.pts.length >= 3).map((r) => ({ ...r, c: polyCentroid(r.pts) })).filter((r) => inFrame(r.c));
  const roads = m.roads.map(({ line, w }) => ({ d: polylineDistance(line), hw: w / 2 }));
  const wet = (x, y) => m.waterTests.some((t) => t(x, y));
  const counts = { roofs: roofs.length, trees: m.trees.length, floors: m.floors.length, props: m.props.length, labels: m.labels.length, roads: m.roads.length };

  // buildings in water, on roads, half inside each other
  const decks = m.floors.filter((f) => f.kind === 'deck' || f.kind === 'planks');
  const onDeck = (p) => decks.some((f) => pointInPoly(p, f.pts));
  let wetN = 0, roadN = 0, overlapN = 0;
  for (const r of roofs) {
    if (wet(...r.c) && !onDeck(r.c)) { wetN++; note('roofInWater', r.c); }
    if (roads.some((q) => q.d(...r.c) < q.hw * 0.9)) { roadN++; note('roofOnRoad', r.c); }
  }
  const cell = 25, grid = new Map(), key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  roofs.forEach((r, i) => { const k = key(...r.c); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  roofs.forEach((a, i) => {
    const [gx, gy] = [Math.floor(a.c[0] / cell), Math.floor(a.c[1] / cell)];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of grid.get(`${gx + dx},${gy + dy}`) || []) {
      if (j <= i) continue;
      const b = roofs[j];
      const aInB = a.pts.every((p) => pointInPoly(p, b.pts)), bInA = b.pts.every((p) => pointInPoly(p, a.pts));
      if (aInB || bInA) continue;                                           // tiered roof: intended
      if (pointInPoly(a.c, b.pts) || pointInPoly(b.c, a.pts)) { overlapN++; note('roofOverlap', a.c); }
    }
  });
  if (wetN) warnings.push(`${wetN} roof(s) stand in water (not on a deck or stilts): issues.roofInWater`);
  if (roadN) warnings.push(`${roadN} roof(s) stand on a road: issues.roofOnRoad`);
  if (overlapN) warnings.push(`${overlapN} pair(s) of roofs overlap: issues.roofOverlap`);
  const treesWet = m.trees.filter(([x, y]) => inFrame([x, y]) && wet(x, y) && !onDeck([x, y]));
  treesWet.slice(0, MAX).forEach(([x, y]) => note('treeInWater', [x, y]));
  if (treesWet.length > 3) warnings.push(`${treesWet.length} trees stand in water: issues.treeInWater`);
  const roofHit = (x, y) => { const gx = Math.floor(x / cell), gy = Math.floor(y / cell); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const i of grid.get(`${gx + dx},${gy + dy}`) || []) if (roofs[i].tone !== 'ruin' && pointInPoly([x, y], roofs[i].pts)) return true; return false; };   // trees may grow in roofless ruins
  const treesRoof = m.trees.filter(([x, y]) => inFrame([x, y]) && roofHit(x, y));
  treesRoof.slice(0, MAX).forEach(([x, y]) => note('treeOnRoof', [x, y]));
  if (treesRoof.length > 2) warnings.push(`${treesRoof.length} trees grow out of roofs (crown centre inside a building): issues.treeOnRoof`);
  const treesRoad = m.trees.filter(([x, y]) => inFrame([x, y]) && roads.some((q) => q.d(x, y) < q.hw * 0.7));
  treesRoad.slice(0, MAX).forEach(([x, y]) => note('treeOnRoad', [x, y]));
  if (treesRoad.length > 3) warnings.push(`${treesRoad.length} trees stand on a road: issues.treeOnRoad`);

  // true scale: house-sized roofs (not halls, not tiny sheds) should be roughly 15-250 m2 at 1 unit = 1 m
  const areas = roofs.map((r) => Math.abs(polyAreaSigned(r.pts))).sort((a, b) => a - b);
  if (areas.length >= 5) {
    const med = areas[Math.floor(areas.length / 2)];
    counts.medianRoofArea = +med.toFixed(1);
    if (med > 400) warnings.push(`median roof is ${med.toFixed(0)} square units: if units are metres, houses are drawn too big (true size is ~40-150 m2)`);
    if (med < 6) warnings.push(`median roof is ${med.toFixed(1)} square units: if units are metres, houses are too small to read`);
  }

  // labels: off the sheet, or colliding (rough box: 0.5 em per character)
  const boxes = m.labels.filter((l) => !l.rotate).map((l) => {
    const s = l.size || labelDefault, w = String(l.text).length * s * 0.5;
    const x0 = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
    return { l, x0, x1: x0 + w, y0: l.y - s * 0.8, y1: l.y + s * 0.25 };
  });
  for (const b of boxes) if (b.x0 < frame.x || b.x1 > frame.x + frame.w || b.y0 < frame.y || b.y1 > frame.y + frame.h) { warnings.push(`label "${b.l.text}" runs off the sheet`); note('labelOffSheet', [b.l.x, b.l.y]); }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) { warnings.push(`labels "${a.l.text}" and "${b.l.text}" overlap`); note('labelOverlap', [a.l.x, a.l.y]); }
  }

  // vocabulary: every kind / tone / class must exist in the style sheet
  const unknown = new Set();
  for (const f of m.floors) if (!MAP_CSS.includes(`.floor-${f.kind}{`) && !MAP_CSS.includes(`.floor-${f.kind},`)) unknown.add(`floor kind '${f.kind}'`);
  for (const r of m.roofs) if (!ROOF_TONES.includes(r.tone)) unknown.add(`roof tone '${r.tone}' (drawn as roofA)`);
  for (const p of m.props) if (!PROP_KINDS.includes(p.kind)) unknown.add(`prop kind '${p.kind}' (draws nothing)`);
  for (const p of m.paths) for (const c of String(p.cls).split(/\s+/)) if (c && !MAP_CSS.includes(`.${c}`)) unknown.add(`path class '${c}'`);
  for (const u of unknown) warnings.push(`unknown ${u}: see "atlas kinds" or add a rule to lib/style.mjs`);

  // grid and size
  const frac = (v) => Math.abs(v - Math.round(v)) > 1e-6;
  if (frac(sqW) || frac(sqH)) warnings.push(`frame is ${sqW.toFixed(2)} x ${sqH.toFixed(2)} squares: make frame.w and frame.h whole multiples of the square so the Roll20 grid lines up`);
  if (Math.max(pxW, pxH) > 10000) warnings.push(`image is ${pxW} x ${pxH} px: too big for a VTT upload; use bigger squares, a smaller frame or a lower pxPerSquare`);
  if (!roofs.length && !m.trees.length && !m.floors.length && !m.ground.length) warnings.push('the map is empty inside its frame');

  return { counts, warnings, issues, hotspots: hotspots(roofs, m.labels, frame) };
}

// Up to three crop boxes over the busiest parts of the frame (roofs + labels), not overlapping.
function hotspots(roofs, labels, frame) {
  const n = 6, cw = frame.w / n, ch = frame.h / n, score = new Float64Array(n * n);
  const bump = ([x, y], v) => { const i = Math.floor((x - frame.x) / cw), j = Math.floor((y - frame.y) / ch); if (i >= 0 && i < n && j >= 0 && j < n) score[j * n + i] += v; };
  roofs.forEach((r) => bump(r.c, 1)); labels.forEach((l) => bump([l.x, l.y], 3));
  const side = Math.max(frame.w, frame.h) / 5, out = [];
  const order = [...score.keys()].sort((a, b) => score[b] - score[a]);
  for (const k of order) {
    if (out.length === 3 || score[k] === 0) break;
    const cx = frame.x + (k % n + 0.5) * cw, cy = frame.y + (Math.floor(k / n) + 0.5) * ch;
    const box = { x: Math.max(frame.x, Math.min(frame.x + frame.w - side, cx - side / 2)), y: Math.max(frame.y, Math.min(frame.y + frame.h - side, cy - side / 2)), w: Math.min(side, frame.w), h: Math.min(side, frame.h) };
    if (out.some((b) => Math.abs(b.x - box.x) < side * 0.95 && Math.abs(b.y - box.y) < side * 0.95)) continue;
    out.push(box);
  }
  if (!out.length) out.push({ x: frame.x + frame.w / 2 - side / 2, y: frame.y + frame.h / 2 - side / 2, w: side, h: side });
  return out.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, +v.toFixed(1)])));
}
