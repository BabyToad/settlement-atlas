// ============================================================================
// GENERIC URBAN FEATURES — reusable for any city built on lib/geom.mjs.
// Each generator is pure: it takes geometry plus a seeded rng ({ R, rnd, pick }
// from makeRng) and returns plain data the city builder renders:
//   roofs:   [{ pts, tone, hipped? }]   -> roof buckets
//   props:   [{ kind, x, y, ang }]       -> arch props (steps, well, kiln, ...)
//   vessels: [{ x, y, ang, kind }]       -> boats
//   decks:   [pts]                       -> timber platforms over water
//   floors:  [{ pts, kind }]             -> special ground (plaza, garden, ...)
//   trees:   [[x, y, r]]
// ============================================================================
import { add, sub, mul, len, norm, dot, orientedRect, polyObb, slicePolyStrips, clipPolyHalfPlane, insetPolygonByEdges, ensureCW, polyAreaSigned, polyCentroid, ribbonPoly, embankmentTicks, pointInPoly, clipPolyToPoly } from './geom.mjs';

const deg = (v) => (Math.atan2(v[1], v[0]) * 180) / Math.PI;

// Walk a polyline at a fixed arc-length step, yielding point, tangent and normal.
export function walkPolyline(line, step, start = step * 0.5) {
  const out = [];
  let carry = start;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], seg = sub(b, a), L = len(seg);
    if (L < 1e-6) continue;
    const t = mul(seg, 1 / L), n = [-t[1], t[0]];
    let s = carry;
    while (s <= L) { out.push({ p: add(a, mul(t, s)), t, n }); s += step; }
    carry = s - L;
  }
  return out;
}

// Canal-side life: stilt houses straddling the bank, steps down to the water,
// moored sampans and the odd boat in mid-channel. `avoid` points (bridges,
// junctions) keep clear within `clear` units. `bankRoom` is the free strip
// between the water edge and the first building line.
export function dressCanal(line, hw, rng, { avoid = [], clear = 16, step = 13, bankRoom = 4.5, tones = ['roofA', 'roofB', 'thatch', 'roofC'] } = {}) {
  const { R, rnd, pick } = rng;
  const roofs = [], props = [], vessels = [], decks = [];
  for (const { p, t, n } of walkPolyline(line, step)) {
    if (avoid.some((q) => len(sub(q, p)) < clear)) continue;
    const side = R() < 0.5 ? 1 : -1, nn = mul(n, side);
    const roll = R();
    if (roll < 0.34) {
      // stilt house: half over the water on a timber deck, ridge along the bank
      const depth = rnd(5.5, 7), width = rnd(6.5, 9);
      const c = add(p, mul(nn, hw + bankRoom - depth * 0.5 - 0.6));
      decks.push(orientedRect(add(c, mul(nn, -1.6)), t, nn, width * 0.5 + 1.2, depth * 0.5 + 0.6));
      roofs.push({ pts: orientedRect(c, t, nn, width * 0.5, depth * 0.5), tone: pick(tones), hipped: R() < 0.4 });
    } else if (roll < 0.56) {
      // ghat: steps down to the water, long side along the bank
      const c = add(p, mul(nn, hw + 0.8));
      props.push({ kind: 'steps', x: c[0], y: c[1], ang: deg(t) });
      if (R() < 0.6) { const b = add(p, add(mul(nn, hw - 2.2), mul(t, rnd(-5, 5)))); vessels.push({ x: b[0], y: b[1], ang: deg(t) + rnd(-8, 8), kind: 'sampan' }); }
    } else if (roll < 0.74) {
      const b = add(p, mul(nn, hw - 1.9));
      vessels.push({ x: b[0], y: b[1], ang: deg(t) + rnd(-6, 6), kind: R() < 0.25 ? 'barge' : 'sampan' });
    } else if (roll < 0.8) {
      vessels.push({ x: p[0], y: p[1], ang: deg(t) + (R() < 0.5 ? 0 : 180), kind: 'sampan' });
    }
  }
  return { roofs, props, vessels, decks };
}

// Cut the corners of a block back from a junction so the crossing opens into a
// small square. Keeps the block side away from the junction.
export function chamferAround(poly, junction, r) {
  if (!poly.some((p) => len(sub(p, junction)) < r * 1.8)) return poly;
  const n = norm(sub(polyCentroid(poly), junction));
  const out = clipPolyHalfPlane(poly, add(junction, mul(n, r)), n);
  return out.length >= 3 ? out : poly;
}

// Neighbourhood temple (wat): walled gravel precinct, ordination hall with a
// tiered roof on the long axis, a stupa, a row of monks' cells along the back,
// a sacred fig and a gate stair. `obb` comes from geom.polyObb(poly).
export function templeCompound(poly, obb, rng) {
  const { rnd } = rng;
  const { uAxis: u, vAxis: v, uMin, uMax, vMin, vMax, w, h } = obb;
  const at = (fu, fv) => add(mul(u, uMin + w * fu), mul(v, vMin + h * fv));
  const roofs = [], props = [], trees = [], floors = [], walls = [];
  floors.push({ pts: poly, kind: 'wat' });
  const wall = insetPolygonByEdges(poly, 1.4);
  if (wall) walls.push(wall);
  const hallC = at(0.58, 0.46);
  const hw = Math.min(13, Math.max(7, w * 0.2)), hh = Math.min(7.5, Math.max(4.6, h * 0.16));
  const hall = clipPolyToPoly(orientedRect(hallC, u, v, hw, hh), poly);
  if (hall) {
    roofs.push({ pts: hall, tone: 'inner2', hipped: true });
    const t2 = insetPolygonByEdges(hall, 2.0);
    if (t2) roofs.push({ pts: t2, tone: 'inner', hipped: true });
  }
  const st = at(0.22, 0.46);
  props.push({ kind: 'stupa', x: st[0], y: st[1], ang: 0, r: Math.min(7, Math.max(4.5, h * 0.13)) });
  const cells = Math.max(3, Math.round(w / 11));
  for (let i = 0; i < cells; i++) {
    const c = at(0.15 + (0.7 * (i + 0.5)) / cells, 0.86);
    const k = clipPolyToPoly(orientedRect(c, u, v, (w * 0.7) / cells / 2 - 0.8, 2.6), poly);
    if (k) roofs.push({ pts: k, tone: 'thatch' });
  }
  const sala = clipPolyToPoly(orientedRect(at(0.86, 0.16), u, v, 4.2, 3), poly);
  if (sala) roofs.push({ pts: sala, tone: 'shrine', hipped: true });
  const fig = at(0.2, 0.16);
  trees.push([fig[0], fig[1], rnd(5.5, 7)]);
  const t2 = at(0.4, 0.66); trees.push([t2[0], t2[1], rnd(2.8, 3.6)]);
  const gate = at(0.58, 0.02);
  props.push({ kind: 'steps', x: gate[0], y: gate[1], ang: (Math.atan2(u[1], u[0]) * 180) / Math.PI });
  return { roofs, props, trees, floors, walls };
}

// Market square: paved floor, a well, a big shade tree and stall rows along
// two edges. Stalls come back as floors of kind 'stall'.
export function marketSquare(poly, obb, rng) {
  const { R, rnd } = rng;
  const { uAxis: u, vAxis: v, uMin, vMin, w, h } = obb;
  const at = (fu, fv) => add(mul(u, uMin + w * fu), mul(v, vMin + h * fv));
  const floors = [{ pts: poly, kind: 'plaza' }], props = [], trees = [];
  const c = at(0.5, 0.5);
  props.push({ kind: 'well', x: c[0], y: c[1], ang: 0 });
  const tr = at(0.3, 0.32); trees.push([tr[0], tr[1], rnd(6, 7.5)]);
  for (const fv of [0.14, 0.86]) {
    const n = Math.max(3, Math.round(w / 7));
    for (let i = 0; i < n; i++) {
      if (R() < 0.2) continue;
      const sc = at(0.12 + (0.76 * (i + 0.5)) / n, fv);
      floors.push({ pts: orientedRect(sc, u, v, 2.2, 1.6), kind: 'stall' });
    }
  }
  return { floors, props, trees };
}

// Peri-urban fringe: the ragged belt where a city thins into farmland. Walks the
// built edge and lays plots outward (normal points away from the city):
// market gardens in striped beds, farmstead compounds, brick-kiln yards,
// orchards and one walled cremation ground. Returns `footprints` so farmland
// generators can keep clear. `blocked(pt)` rejects plots on water or roads.
export function periUrbanFringe(edge, outward, rng, { step = 34, gap = 9, rows = 2, blocked = () => false, cremation = true } = {}) {
  const { R, rnd, pick } = rng;
  const roofs = [], props = [], trees = [], floors = [], walls = [], footprints = [];
  let cremationDone = !cremation;
  for (const { p, t } of walkPolyline(edge, step)) {
    let n = [-t[1], t[0]];
    if (dot(n, outward(p)) < 0) n = mul(n, -1);
    let off = gap;
    for (let row = 0; row < rows; row++) {
      if (R() < (row === 0 ? 0.18 : 0.55)) break;               // ragged: leave gaps, thin out with distance
      const depth = rnd(20, 40), width = step * rnd(0.62, 0.86);
      const c = add(p, add(mul(n, off + depth * 0.5), mul(t, rnd(-4, 4))));
      const quad = orientedRect(c, t, n, width * 0.5, depth * 0.5);
      if (quad.some(blocked) || blocked(c)) break;
      footprints.push(quad);
      const roll = R();
      if (!cremationDone && row === 1 && roll < 0.5) {
        cremationDone = true;
        floors.push({ pts: quad, kind: 'cremation' });
        walls.push(orientedRect(c, t, n, width * 0.5 - 1, depth * 0.5 - 1));
        props.push({ kind: 'kiln', x: c[0], y: c[1], ang: 0 });               // pyre platform
        for (let k = 0; k < 6; k++) { const s = add(c, add(mul(t, rnd(-width * 0.35, width * 0.35)), mul(n, rnd(-depth * 0.35, depth * 0.35)))); if (len(sub(s, c)) > 7) floors.push({ pts: orientedRect(s, t, n, 1.6, 1.1), kind: 'grave' }); }
        trees.push([...add(c, mul(t, width * 0.38)), 5.5]);
      } else if (roll < 0.42) {
        // market garden: alternating raised beds across the plot, a hut and a well
        const beds = Math.max(4, Math.round(width / 4.5));
        for (let b = 0; b < beds; b++) {
          const bc = add(c, mul(t, -width * 0.5 + (width * (b + 0.5)) / beds));
          floors.push({ pts: orientedRect(bc, t, n, width / beds / 2 - 0.5, depth * 0.5 - 1), kind: b % 2 ? 'bed' : 'bed2' });
        }
        if (R() < 0.6) { const hc = add(c, mul(n, -depth * 0.5 + 3)); roofs.push({ pts: orientedRect(hc, t, n, 3.2, 2.4), tone: 'thatch' }); }
      } else if (roll < 0.72) {
        // farmstead: yard, two or three houses round it, shade trees
        floors.push({ pts: quad, kind: 'farmyard' });
        const k = R() < 0.5 ? 2 : 3;
        for (let i = 0; i < k; i++) {
          const hc = add(c, add(mul(t, (i - (k - 1) / 2) * width * 0.3), mul(n, (i % 2 ? 1 : -1) * depth * 0.22)));
          roofs.push({ pts: orientedRect(hc, t, n, rnd(3.6, 5), rnd(2.6, 3.4)), tone: pick(['thatch', 'roofC', 'roofD']), hipped: R() < 0.5 });
        }
        trees.push([...add(c, add(mul(t, width * 0.36), mul(n, depth * 0.3))), rnd(4, 6)]);
        if (R() < 0.6) trees.push([...add(c, add(mul(t, -width * 0.38), mul(n, -depth * 0.25))), rnd(3.5, 5)]);
      } else if (roll < 0.86) {
        // brick kilns: bare earth, kilns, stacks and a drying shed
        floors.push({ pts: quad, kind: 'kiln-yard' });
        props.push({ kind: 'kiln-lg', x: c[0] + t[0] * width * 0.2, y: c[1] + t[1] * width * 0.2, ang: 0 });
        if (R() < 0.6) { const kc = add(c, mul(t, -width * 0.22)); props.push({ kind: 'kiln', x: kc[0], y: kc[1], ang: 0 }); }
        const sc = add(c, mul(n, depth * 0.32));
        roofs.push({ pts: orientedRect(sc, t, n, width * 0.3, 2.6), tone: 'slate' });
      } else {
        // orchard: loose grid of fruit trees
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          if (R() < 0.2) continue;
          const tc = add(c, add(mul(t, a * width * 0.3 + rnd(-1.5, 1.5)), mul(n, b * depth * 0.3 + rnd(-1.5, 1.5))));
          trees.push([tc[0], tc[1], rnd(2.8, 3.8)]);
        }
      }
      off += depth + rnd(4, 9);
    }
  }
  return { roofs, props, trees, floors, walls, footprints };
}

// Granary yard: rows of round rice silos (conical thatch) on a beaten-earth
// yard, a long husking shed along one side and a weighbridge by the gate.
export function granaryYard(poly, obb, rng) {
  const { R, rnd } = rng;
  const { uAxis: u, vAxis: v, uMin, vMin, w, h } = obb;
  const at = (fu, fv) => add(mul(u, uMin + w * fu), mul(v, vMin + h * fv));
  const floors = [{ pts: poly, kind: 'granary-yard' }], props = [], roofs = [], trees = [];
  const shed = clipPolyToPoly(orientedRect(at(0.5, 0.12), u, v, w * 0.42, Math.min(5, h * 0.09)), poly);
  if (shed) roofs.push({ pts: shed, tone: 'godown', hipped: true });
  const r = Math.min(5.2, Math.max(3.6, Math.min(w, h) / 9));
  const cols = Math.max(2, Math.floor((w * 0.86) / (r * 2.6))), rws = Math.max(2, Math.floor((h * 0.66) / (r * 2.6)));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rws; j++) {
    if (R() < 0.12) continue;
    const c = at(0.07 + (0.86 * (i + 0.5)) / cols, 0.28 + (0.66 * (j + 0.5)) / rws);
    if (pointInPoly(c, poly)) props.push({ kind: 'silo', x: c[0], y: c[1], ang: rnd(0, 90), r: r * rnd(0.9, 1.05) });
  }
  const g = at(0.06, 0.5); props.push({ kind: 'crates', x: g[0], y: g[1], ang: 0 });
  return { floors, props, roofs, trees };
}

// Stilt waterfront: clusters of pile houses standing out over a shore, each on
// a timber deck with a plank walk back to land. `isWater(pt)` tells which side
// of the shoreline is water.
export function stiltWaterfront(shore, isWater, rng, { avoid = [], clear = 26, step = 15, tones = ['thatch', 'roofC', 'roofD', 'roofB'] } = {}) {
  const { R, rnd, pick } = rng;
  const roofs = [], decks = [], vessels = [];
  for (const { p, t } of walkPolyline(shore, step)) {
    if (avoid.some((q) => len(sub(q, p)) < clear)) continue;
    if (R() < 0.35) continue;
    let n = [-t[1], t[0]];
    if (!isWater(add(p, mul(n, 8)))) n = mul(n, -1);
    if (!isWater(add(p, mul(n, 8)))) continue;
    const out = rnd(5, 10), wd = rnd(6, 9), dp = rnd(5.5, 7.5);
    const c = add(p, mul(n, out + dp * 0.5));
    decks.push(orientedRect(add(c, mul(n, 0.8)), t, n, wd * 0.5 + 1.4, dp * 0.5 + 1.6));
    decks.push(orientedRect(add(p, mul(n, out * 0.5)), t, n, 0.9, out * 0.5 + 0.4));
    roofs.push({ pts: orientedRect(c, t, n, wd * 0.5, dp * 0.5), tone: pick(tones), hipped: R() < 0.35 });
    if (R() < 0.45) { const b = add(c, add(mul(n, dp * 0.5 + 4), mul(t, rnd(-3, 3)))); vessels.push({ x: b[0], y: b[1], ang: (Math.atan2(t[1], t[0]) * 180) / Math.PI, kind: 'sampan' }); }
  }
  return { roofs, decks, vessels };
}

// Gentry compound: walled garden, a main hall across the back with two side
// wings round a court, a gatehouse on the street side, a lotus pond and trees.
export function gardenMansion(poly, obb, rng) {
  const { R, rnd, pick } = rng;
  const { uAxis: u, vAxis: v, uMin, vMin, w, h } = obb;
  const at = (fu, fv) => add(mul(u, uMin + w * fu), mul(v, vMin + h * fv));
  const roofs = [], floors = [{ pts: poly, kind: 'garden' }], walls = [], trees = [], props = [];
  const wall = insetPolygonByEdges(poly, 1.2); if (wall) walls.push(wall);
  const tone = pick(['roofA', 'roofB', 'slate', 'indigo']);
  const box = (fu, fv, hu, hv, tn = tone, hipped = true) => { const q = clipPolyToPoly(orientedRect(at(fu, fv), u, v, hu, hv), poly); if (q) roofs.push({ pts: q, tone: tn, hipped }); };
  const left = R() < 0.5;
  const cu = left ? 0.36 : 0.64;                                   // house on one side, garden on the other
  const hallHalf = Math.min(5.5, h * 0.12);
  // side wings stop half a metre short of the hall's front, however shallow the compound
  const wingHalf = Math.max(1.5, Math.min(8, h * 0.16, h * 0.24 - hallHalf - 0.5));
  box(cu, 0.72, Math.min(12, w * 0.22), hallHalf);
  box(cu - 0.17, 0.48, Math.min(3.6, w * 0.07), wingHalf, tone, false);
  box(cu + 0.17, 0.48, Math.min(3.6, w * 0.07), wingHalf, tone, false);
  box(cu, 0.1, 3.4, 2.4, 'shrine');
  const pu = left ? 0.8 : 0.2;
  floors.push({ pts: orientedRect(at(pu, 0.45), u, v, Math.min(9, w * 0.13), Math.min(6, h * 0.14)), kind: 'pond' });
  for (let k = 0; k < 5; k++) {
    const tc = at(pu + rnd(-0.14, 0.14), rnd(0.12, 0.88));
    if (pointInPoly(tc, poly)) trees.push([tc[0], tc[1], rnd(2.8, 4.6)]);
  }
  return { roofs, floors, walls, trees, props };
}

// Shack infill: a poor quarter grown lot by lot — many tiny, slightly skewed
// roofs packed with ragged gaps and the odd empty patch.
export function shackInfill(poly, rng) {
  const { R, rnd, pick } = rng;
  const roofs = [], floors = [{ pts: poly, kind: 'beaten-earth' }];
  const { uAxis: u, vAxis: v, uMin, uMax, vMin, vMax, h } = polyObb(poly);
  const rows = Math.max(2, Math.round(h / rnd(8, 10)));
  for (const row of slicePolyStrips(poly, v, vMin, vMax, rows, 1.6, R)) {
    let s0 = uMin;
    while (s0 < uMax - 3) {
      const s1 = Math.min(uMax, s0 + rnd(4.5, 8.5));
      let cell = clipPolyHalfPlane(row, mul(u, s0 + rnd(0.3, 0.9)), u);
      cell = cell.length >= 3 ? clipPolyHalfPlane(cell, mul(u, s1 - rnd(0.3, 0.9)), mul(u, -1)) : [];
      s0 = s1;
      if (cell.length < 3 || R() < 0.1) continue;
      const ins = insetPolygonByEdges(ensureCW(cell), rnd(0.15, 0.7));
      if (!ins || Math.abs(polyAreaSigned(ins)) < 9) continue;
      const c = polyCentroid(ins), a = rnd(-0.1, 0.1), ca = Math.cos(a), sa = Math.sin(a);
      const pts = ins.map((p) => { const d = sub(p, c); return [c[0] + d[0] * ca - d[1] * sa, c[1] + d[0] * sa + d[1] * ca]; });
      roofs.push({ pts, tone: pick(['thatch', 'thatch', 'slate', 'roofD', 'roofC']), hipped: false });
    }
  }
  return { roofs, floors };
}

// Remnant of an older city wall: an earthen bank running down the middle of the
// street that replaced it, hachured on both flanks, trees growing on top and a
// pair of ruined tower stumps wherever an old gate stood. `gates` are points
// on the line where the bank is broken through.
export function rampartRemnant(line, rng, { gates = [], gateGap = 15, hw = 2.6, tick = 1.8 } = {}) {
  const { R, rnd } = rng;
  const floors = [], roofs = [], trees = [], paths = [];
  // cut the line into runs between gates
  const runs = [[]];
  for (const { p, t } of walkPolyline(line, 2, 0)) {
    if (gates.some((g) => len(sub(g, p)) < gateGap)) { if (runs.at(-1).length) runs.push([]); continue; }
    runs.at(-1).push(p);
  }
  for (const run of runs) {
    if (run.length < 4) continue;
    const pts = run.filter((_, i) => i % 3 === 0 || i === run.length - 1);
    floors.push({ pts: ribbonPoly(pts, hw), kind: 'rampart' });
    paths.push({ d: embankmentTicks(pts, 3.2, tick, 1) + ' ' + embankmentTicks(pts, 3.2, tick, -1), cls: 'rampart-ticks' });
    for (let i = 4; i < run.length - 4; i += 9) if (R() < 0.45) trees.push([run[i][0], run[i][1], rnd(2.6, 3.8)]);
    for (const end of [run[0], run.at(-1)]) {
      const k = run.indexOf(end), q = run[Math.min(run.length - 1, Math.max(0, k + (k ? -2 : 2)))];
      const t = norm(sub(q, end)), n = [-t[1], t[0]];
      roofs.push({ pts: orientedRect(add(end, mul(t, 2.5)), t, n, 3.2, hw + 1.6), tone: 'ruin' });
    }
  }
  return { floors, roofs, trees, paths };
}

// Shade trees planted in pairs along both kerbs of an avenue, skipping squares,
// bridges and gates (`skip` points within `clear`).
export function avenueTrees(line, rng, { offset = 4, step = 9, skip = [], clear = 16, r = [2.0, 2.8] } = {}) {
  const { R, rnd } = rng;
  const trees = [];
  for (const { p, n } of walkPolyline(line, step)) {
    if (skip.some((q) => len(sub(q, p)) < clear)) continue;
    for (const side of [1, -1]) if (R() < 0.85) { const q = add(p, mul(n, side * offset)); trees.push([q[0], q[1], rnd(r[0], r[1])]); }
  }
  return { trees };
}

// Soi: a dead-end lane cut into a deep block from one long side, turning once
// (dogleg) before it stops. Removes the roofs it runs through and returns the
// lane as a floor. `block` is a built block ({ roofs }) on `poly`.
export function carveSoi(block, poly, rng, { halfW = 1.5 } = {}) {
  const { R, rnd } = rng;
  const { uAxis: u, vAxis: v, uMin, vMin, w, h } = polyObb(poly);
  if (h < 30 || w < 26) return null;
  const at = (fu, fv) => add(mul(u, uMin + w * fu), mul(v, vMin + h * fv));
  const fromTop = R() < 0.5, fu = rnd(0.3, 0.7), depth = rnd(0.5, 0.68);
  const v0 = fromTop ? -0.05 : 1.05, v1 = fromTop ? depth : 1 - depth;
  const a = at(fu, v0), b = at(fu, v1);
  const turn = (R() < 0.5 ? -1 : 1) * rnd(0.14, 0.24), c = at(fu + turn, v1);
  const seg = (p, q) => { const d = sub(q, p), L = len(d), t = mul(d, 1 / L); return orientedRect(mul(add(p, q), 0.5), t, [-t[1], t[0]], L / 2 + halfW, halfW); };
  const lanes = [seg(a, b), seg(b, c)];
  const hit = (pts) => lanes.some((ln) => pts.some((p) => pointInPoly(p, ln)) || ln.some((p) => pointInPoly(p, pts)) || pointInPoly(polyCentroid(pts), ln));
  block.roofs = block.roofs.filter((r) => !hit(r.pts));
  return { floors: lanes.map((pts) => ({ pts, kind: 'lane' })) };
}

// Striped field: alternating crop rows across a plot centred on c, rows along t.
export function stripedPlot(c, t, n, width, depth, { rowW = 4.5, kinds = ['bed', 'bed2'] } = {}) {
  const rows = Math.max(3, Math.round(width / rowW)), floors = [];
  for (let b = 0; b < rows; b++) {
    const bc = add(c, mul(t, -width * 0.5 + (width * (b + 0.5)) / rows));
    floors.push({ pts: orientedRect(bc, t, n, width / rows / 2 - 0.4, depth * 0.5), kind: kinds[b % kinds.length] });
  }
  return { floors };
}

// Village house on its plot: beaten yard, the house, and some of: a lean-to,
// a raised rice store, a haystack, an animal pen, a bamboo clump, a kitchen
// garden and a shade tree. Angles in degrees; t runs along the house.
export function housePlot(c, angDeg, w, d, rng, { tone = 'thatch', yard = true, extras = true } = {}) {
  const { R, rnd, pick } = rng;
  const a = (angDeg * Math.PI) / 180, t = [Math.cos(a), Math.sin(a)], n = [-t[1], t[0]];
  const at = (u, v) => add(c, add(mul(t, u), mul(n, v)));
  const roofs = [{ pts: orientedRect(c, t, n, w / 2, d / 2), tone, hipped: R() < 0.5 }];
  const floors = yard ? [{ pts: orientedRect(at(0, d * 0.3), t, n, w / 2 + 9, d / 2 + 10), kind: 'farmyard' }] : [];
  const trees = [], props = [];
  if (extras) {
    const side = R() < 0.5 ? 1 : -1;
    if (R() < 0.5) roofs.push({ pts: orientedRect(at(side * (w / 2 + 2.2), d * 0.2), t, n, 2, 3), tone: pick(['thatch', 'roofD']) });
    if (R() < 0.55) roofs.push({ pts: orientedRect(at(-side * (w / 2 + 5), d / 2 + 4), t, n, 2.4, 2.4), tone: 'thatch', hipped: true });
    if (R() < 0.45) { const h = at(side * (w / 2 + 6), d / 2 + 8); props.push({ kind: 'haystack', x: h[0], y: h[1], ang: rnd(0, 90) }); }
    if (R() < 0.3) { const pn = at(-side * (w / 2 + 4), -d / 2 - 2); props.push({ kind: 'pens', x: pn[0], y: pn[1], ang: angDeg }); }
    if (R() < 0.6) { const b = at(-side * (w / 2 + 7), -d * 0.2); props.push({ kind: 'bamboo', x: b[0], y: b[1], ang: rnd(0, 360), r: rnd(3.5, 5.5) }); }
    if (R() < 0.45) floors.push(...stripedPlot(at(side * 2, d / 2 + 11), t, n, w + 4, 6, { rowW: 2.4 }).floors);
    if (R() < 0.7) trees.push([...at(-side * (w / 2 + 5), d * 0.45), rnd(3, 4.5)]);
  }
  return { roofs, floors, trees, props };
}

// Bamboo thicket: a ragged cluster of clumps around c.
export function bambooThicket(c, radius, rng, count = 8) {
  const { rnd } = rng, props = [];
  for (let i = 0; i < count; i++) {
    const a = rnd(0, Math.PI * 2), d = Math.sqrt(rnd(0, 1)) * radius;
    props.push({ kind: 'bamboo', x: c[0] + Math.cos(a) * d, y: c[1] + Math.sin(a) * d, ang: rnd(0, 360), r: rnd(3.5, 6) });
  }
  return { props };
}

// Hedge or palisade ring: a band along a closed line, broken at gates, with
// spikes on both flanks. kind 'thorn' (living thorn wall) or 'palisade'.
export function hedgeWall(ring, { gates = [], gateGap = 7, hw = 2.6, kind = 'thorn', tick = 2.2 } = {}) {
  const floors = [], paths = [], props = [];
  const closed = [...ring, ring[0]];
  const runs = [[]];
  for (const { p } of walkPolyline(closed, 1.5, 0)) {
    if (gates.some((g) => len(sub(g, p)) < gateGap)) { if (runs.at(-1).length) runs.push([]); continue; }
    runs.at(-1).push(p);
  }
  if (runs.length > 1 && runs[0].length && runs.at(-1).length) runs[0] = [...runs.pop(), ...runs[0]];
  for (const run of runs) {
    if (run.length < 3) continue;
    const pts = run.filter((_, i) => i % 2 === 0 || i === run.length - 1);
    floors.push({ pts: ribbonPoly(pts, hw), kind: `${kind}-wall` });
    paths.push({ d: embankmentTicks(pts, kind === 'thorn' ? 2.4 : 1.6, tick, 1) + ' ' + embankmentTicks(pts, kind === 'thorn' ? 2.4 : 1.6, tick, -1), cls: `${kind}-spikes` });
    if (kind === 'thorn') {
      // bramble lobes along the hedge so it reads as a living thicket, not a stroke
      let d = '';
      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], t = norm(sub(q, p)), n = [-t[1], t[0]];
        const j = Math.abs(Math.sin(p[0] * 3.1 + p[1] * 7.7)) % 1, off = (j - 0.5) * hw * 1.4, r = hw * (0.55 + j * 0.35);
        const c = add(p, mul(n, off));
        d += `M${(c[0] - r).toFixed(1)} ${c[1].toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
      }
      paths.push({ d, cls: 'thorn-bramble' });
    }
  }
  return { floors, paths, props };
}

// Burgage plot: a long narrow strip running back from the road. The house stands
// on the street frontage, gable to the road; behind it a yard, kitchen-garden
// rows, then fruit trees and sometimes a shed or rick at the far end; a fence or
// hedge line round the strip. front = point on the road edge, t = along the road,
// n = away from the road into the plot.
export function burgagePlot(front, t, n, frontage, depth, rng, { tone = 'thatch' } = {}) {
  const { R, rnd, pick } = rng;
  const at = (u, v) => add(front, add(mul(t, u), mul(n, v)));
  const plot = [at(-frontage / 2, 0), at(frontage / 2, 0), at(frontage / 2 + rnd(-1.5, 1.5), depth), at(-frontage / 2 + rnd(-1.5, 1.5), depth)];
  const floors = [{ pts: plot, kind: 'garden-plot' }], roofs = [], trees = [], props = [], paths = [];
  paths.push({ d: 'M' + plot.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z', cls: 'plot-fence' });
  const hw = Math.min(frontage / 2 - 1.2, rnd(4, 5.5)), hd = rnd(6, 7.5), side = R() < 0.5 ? -1 : 1;
  const hc = at(side * (frontage / 2 - hw - 1), hd + 2);
  roofs.push({ pts: orientedRect(hc, t, n, hw, hd), tone, hipped: R() < 0.4 });
  floors.push({ pts: orientedRect(at(-side * 1.5, hd * 2 + 6), t, n, frontage / 2 - 1.5, 4), kind: 'farmyard' });
  // a shed beside the house if the frontage leaves room, else behind it
  if (R() < 0.6) roofs.push({ pts: orientedRect(frontage - hw * 2 - 2 >= 5.5 ? at(-side * (frontage / 2 - 3), 6) : at(side * (frontage / 2 - hw - 1), hd * 2 + 5.5), t, n, 2.2, 3), tone: pick(['thatch', 'roofD']) });
  const gStart = hd * 2 + 12, gLen = depth * rnd(0.32, 0.45);
  floors.push(...stripedPlot(at(0, gStart + gLen / 2), n, t, gLen, frontage - 3.5, { rowW: 2.6 }).floors);
  for (let v = gStart + gLen + 5; v < depth - 3; v += rnd(7, 10)) for (const u of [-frontage / 4, frontage / 4]) if (R() < 0.75) trees.push([...at(u + rnd(-1.5, 1.5), v), rnd(2.8, 4)]);
  if (R() < 0.45) props.push({ kind: 'haystack', ...xyOf(at(rnd(-2, 2), depth - 6)), ang: rnd(0, 90) });
  if (R() < 0.4) props.push({ kind: 'well', ...xyOf(at(-side * (frontage / 2 - 3), hd * 2 + 8)), ang: 0 });
  return { floors, roofs, trees, props, paths, plot };
}
const xyOf = (p) => ({ x: p[0], y: p[1] });

// Grass tufts over open ground: tiny paired strokes, skipped where mask(x, y) is true.
export function grassTufts(frame, rng, { count = 3000, size = 2.2, mask = () => false } = {}) {
  const { R, rnd } = rng;
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = frame.x + R() * frame.w, y = frame.y + R() * frame.h;
    if (mask(x, y)) continue;
    const s = size * rnd(0.7, 1.3);
    d += `M${(x - s * 0.5).toFixed(1)} ${y.toFixed(1)}l${(s * 0.3).toFixed(1)} ${(-s).toFixed(1)}M${(x + s * 0.1).toFixed(1)} ${y.toFixed(1)}l${(s * 0.2).toFixed(1)} ${(-s * 0.9).toFixed(1)}M${(x + s * 0.5).toFixed(1)} ${y.toFixed(1)}l${(-s * 0.15).toFixed(1)} ${(-s * 0.75).toFixed(1)}`;
  }
  return { paths: [{ d, cls: 'grass-tuft' }] };
}
