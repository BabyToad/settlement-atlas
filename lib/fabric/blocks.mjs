// ============================================================================
// FABRIC: BLOCKS — dense urban fabric: a street lattice laid over an area, cut
// into blocks, each block lined with buildings facing its streets. One generator
// for canal cities, walled old towns and modern grids; the forms preset decides
// what the buildings are (lib/forms/*.mjs).
//
//   const G = streetGrid(area, { spacing: [60, 45], angle: 8, warp: 0.3, merge: 0.25, canals: [2, 5] });
//   drawStreets(m, G);                         // streets, canals with quays, bridges
//   const lots = fillBlocks(m, G.blocks, rng, terrace);
//
// area: a closed ring (a blob, a wall line, the frame). Lattice cells whose corners
// all lie inside it (and not in exclude(x, y)) become blocks; streets are the edges
// of those cells, so every street bounds a block and none run into nowhere.
// Written as an extension of the engine (it uses only lib/geom and lib/urban), the
// way a new generator should be: one file, its own header, no engine change.
// ============================================================================
import { add, sub, mul, len, norm, lerp, ensureCW, insetPolygonByEdges, polyCentroid, polyAreaSigned, polyObb, pointInPoly, ringToPath, ribbonPoly, orientedRect, ringsCross } from '../geom.mjs';
import { makeNoise, insidePoly, polylineDistance } from '../terrain.mjs';
import { shackInfill } from '../urban.mjs';

// streetGrid(area, opts) -> { blocks: [ring], streets: [{ line, w }], canals: [{ line, hw }], bridges: [{ p1, p2, w }], nodes }
// spacing [along u, along v] metres; angle in degrees; warp 0..0.5 of a cell; merge = share
// of cells fused with a neighbour (uneven block sizes, fewer through streets); canals:
// lattice column indices that are canals instead of streets (an array, or a test (i) => bool,
// e.g. (i) => i % 3 === 1 for every third line); mainEvery: every n-th line is a
// wider street; exclude(x, y): no blocks there (water, a park, a castle); excludeAreas: rings to keep
// clear (a park, a castle yard), honoured even when smaller than a lattice cell.
export function streetGrid(area, { spacing = [60, 45], angle = 0, warp = 0.25, merge = 0.2, seed = 1, street = 6, mainStreet = 9, mainEvery = 4, canals = [], canalHW = 5, quay = 3, exclude = () => false, excludeAreas = [] } = {}) {
  const inside = insidePoly(area), nz = makeNoise(seed);
  const isCanal = typeof canals === 'function' ? canals : (i) => canals.includes(i);
  const a = (angle * Math.PI) / 180, u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
  const xs = area.map((p) => p[0]), ys = area.map((p) => p[1]);
  const c0 = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + spacing[0];
  const ni = Math.ceil((2 * R) / spacing[0]), nj = Math.ceil((2 * R) / spacing[1]);
  const node = (i, j) => {
    const base = add(c0, add(mul(u, -R + i * spacing[0]), mul(v, -R + j * spacing[1])));
    const w = warp * Math.min(...spacing);
    return [base[0] + (nz.fbm(base[0] / 170, base[1] / 170) - 0.5) * 2 * w, base[1] + (nz.fbm(base[0] / 170 + 7, base[1] / 170) - 0.5) * 2 * w];
  };
  const N = []; for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) N.push(node(i, j));
  const P = (i, j) => N[j * (ni + 1) + i];
  // a cell becomes a block only if all of it is inside the area and clear of exclusions.
  // The area and excludeAreas rings are tested exactly: the cell's corners lie inside the area,
  // no area edge crosses the cell, and no excluded ring touches it (crossing edges or a vertex
  // inside either), so a notch or a park of any size or thinness is kept clear. The exclude(x, y)
  // function can only be sampled (a 7 x 7 grid per cell): features thinner than ~cell/7 may be
  // missed there, so pass thin things as excludeAreas rings.
  const exAreas = excludeAreas.map((r) => ({ r, inside: insidePoly(r) }));
  const ok = (p) => inside(p[0], p[1]) && !exclude(p[0], p[1]) && !exAreas.some((e) => e.inside(p[0], p[1]));
  const cellOk = (a, b, c, d) => {
    for (let s = 0; s <= 6; s++) for (let t = 0; t <= 6; t++) { const p = lerp(lerp(a, b, s / 6), lerp(d, c, s / 6), t / 6); if (!ok(p)) return false; }
    const quad = [a, b, c, d], inQuad = insidePoly(quad);
    if (ringsCross(quad, area)) return false;
    return !exAreas.some((e) => e.r.some((p) => inQuad(p[0], p[1])) || ringsCross(quad, e.r));
  };
  const keep = new Set();
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) if (cellOk(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1))) keep.add(`${i},${j}`);
  // fuse some cells with their east or south neighbour (never across a canal)
  const used = new Set(), fused = new Set(), cells = [];
  const rnd = (k) => (nz.n2(k * 1.37 + 0.5, k * 0.71) + nz.n2(k * 0.3, 9.1)) / 2;
  let k = 0;
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
    const id = `${i},${j}`;
    if (!keep.has(id) || used.has(id)) continue;
    used.add(id); k++;
    const east = `${i + 1},${j}`, south = `${i},${j + 1}`;
    if (rnd(k) < merge * 1.1 && keep.has(east) && !used.has(east) && !isCanal(i + 1)) { used.add(east); fused.add(`v${i + 1},${j}`); cells.push([P(i, j), P(i + 2, j), P(i + 2, j + 1), P(i, j + 1)]); continue; }
    if (rnd(k + 500) < merge * 1.1 && keep.has(south) && !used.has(south)) { used.add(south); fused.add(`h${i},${j + 1}`); cells.push([P(i, j), P(i + 1, j), P(i + 1, j + 2), P(i, j + 2)]); continue; }
    cells.push([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]);
  }
  // edges of kept cells: vertical edge v(i,j) from P(i,j) to P(i,j+1); horizontal h(i,j) from P(i,j) to P(i+1,j)
  const streets = [], canalsOut = [], bridges = [], seen = new Set();
  const has = (i, j) => keep.has(`${i},${j}`);
  for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
    if (i < ni && (has(i, j - 1) || has(i, j)) && !fused.has(`h${i},${j}`) && !seen.has(`h${i},${j}`)) {
      seen.add(`h${i},${j}`);
      streets.push({ line: [P(i, j), P(i + 1, j)], w: j % mainEvery === 0 ? mainStreet : street });
    }
    if (j < nj && (has(i - 1, j) || has(i, j)) && !fused.has(`v${i},${j}`) && !seen.has(`v${i},${j}`)) {
      seen.add(`v${i},${j}`);
      const line = [P(i, j), P(i, j + 1)];
      if (isCanal(i)) canalsOut.push({ line, hw: canalHW, col: i });
      else streets.push({ line, w: i % mainEvery === 0 ? mainStreet : street });
    }
  }
  // a bridge wherever a street meets a canal node from both sides
  for (const c of [...new Set(canalsOut.map((x) => x.col))]) for (let j = 0; j <= nj; j++) {
    if (!(seen.has(`h${c - 1},${j}`) && seen.has(`h${c},${j}`))) continue;
    const p = P(c, j), d = norm(sub(P(c + 1, j), P(c - 1, j)));
    bridges.push({ p1: add(p, mul(d, -(canalHW + quay + 1))), p2: add(p, mul(d, canalHW + quay + 1)), w: j % mainEvery === 0 ? mainStreet : street });
  }
  // blocks: cells inset by half the street (or the canal plus its quay) on each side
  const canalD = canalsOut.map((c) => polylineDistance(c.line)), mainD = streets.filter((s) => s.w === mainStreet).map((s) => polylineDistance(s.line));
  const blocks = [];
  for (const cell of cells) {
    const ring = ensureCW(cell);
    const offs = ring.map((p, i) => {
      const q = ring[(i + 1) % ring.length], mid = lerp(p, q, 0.5), L = len(sub(q, p));
      if (canalD.some((d) => d(mid[0], mid[1]) < L * 0.05)) return canalHW + quay;
      return (mainD.some((d) => d(mid[0], mid[1]) < L * 0.05) ? mainStreet : street) / 2 + 0.5;
    });
    const b = insetPolygonByEdges(ring, offs);
    if (b) blocks.push(b);
  }
  return { blocks, streets, canals: canalsOut, bridges, quay, canalHW };
}

// Roads from outside into the grid: each far point is joined to the nearest end of a main
// street. Returns [{ line, w }] to draw with m.addRoad and to cut gates with lineCrossings.
export function approaches(G, farPoints, w = 8) {
  if (!G.streets.length) return [];                                    // an area too small for any street
  const mains = G.streets.filter((s) => s.w >= Math.max(...G.streets.map((x) => x.w)));
  return farPoints.map((far) => {
    let best = null, bd = Infinity;
    for (const s of mains) for (const p of s.line) { const d = len(sub(p, far)); if (d < bd) { bd = d; best = p; } }
    return { line: [far, lerp(far, best, 0.5), best], w };
  });
}

// Draw a grid's streets, canals (water, stone quays both sides) and bridges into map m.
export function drawStreets(m, G) {
  for (const s of G.streets) m.addRoad(s.line, s.w);
  for (const c of G.canals) {
    m.addWater(c.line, c.hw);
    const d = norm(sub(c.line[1], c.line[0])), n = [-d[1], d[0]];
    for (const side of [1, -1]) m.floors.push({ pts: ribbonPoly(c.line.map((p) => add(p, mul(n, side * (c.hw + G.quay / 2)))), G.quay / 2), kind: 'stone' });
  }
  for (const b of G.bridges) m.addBridge(b.p1, b.p2, b.w, true);
  return m;
}

// Fill blocks with buildings facing their streets. form: a preset from lib/forms (see there
// for every field). Returns { roofs: n, lots } and reserves nothing; the caller decides.
// Each block: a band of lots of depth `depth` along every edge (corner lots become corner
// buildings), buildings set back by `setback` and kept `sideGap` apart, the court behind
// filled according to `court`. Some blocks become plazas or yards (`plaza`, `yard` shares).
export function fillBlocks(m, blocks, rng, form) {
  const { R, rnd, pick } = rng;
  const F = { frontage: [6, 9], depth: [10, 14], setback: 0, buildDepth: 1, sideGap: 0, fill: 0.95, tones: ['roofA', 'roofB', 'roofC'], hipped: 0.2, flat: false, court: 'yard', plaza: 0, yard: 0, chimneys: 0, trees: 0, fences: false, ...form };
  let n = 0;
  const lots = [];
  for (const block of blocks) {
    const P = ensureCW(block), area = Math.abs(polyAreaSigned(P));
    if (R() < F.plaza) { m.floors.push({ pts: P, kind: 'plaza' }); const c = polyCentroid(P); m.props.push({ kind: 'well', x: c[0], y: c[1], ang: 0 }); continue; }
    if (R() < F.yard) {
      // a works yard: one shed sized to the block's real width and depth, along its long side
      m.floors.push({ pts: P, kind: 'beaten-earth' });
      // fitted to the block itself, not its bounding box: shrunk until it lies inside, else left out
      const o = polyObb(P), c = add(mul(o.uAxis, o.uMin + o.w / 2), mul(o.vAxis, o.vMin + o.h / 2));
      for (const k of [1, 0.8, 0.6, 0.45, 0.3]) {
        const shed = orientedRect(c, o.uAxis, o.vAxis, o.w * 0.35 * k, o.h * 0.3 * k);
        if (shed.every((p) => pointInPoly(p, P)) && !ringsCross(shed, P)) { m.roofs.push({ pts: shed, tone: 'godown2' }); n++; break; }
      }
      continue;
    }
    // the building band: preset depth, or shallower for small blocks so they still get lots
    // the band may not reach past ~0.42 of the block's narrow width, or the inner ring folds over
    // itself (a bow-tie) and lots from opposite sides cross; the inner ring must lie inside the block
    const ob = polyObb(P), cap = Math.min(ob.w, ob.h) * 0.42;
    const innerOk = (q) => q && q.length === P.length && q.every((p) => pointInPoly(p, P));
    let d = Math.min(rnd(F.depth[0], F.depth[1]), cap), Q = insetPolygonByEdges(P, d);
    for (const k of [0.8, 0.6, 0.45]) { if (innerOk(Q)) break; d = cap * k; Q = insetPolygonByEdges(P, d); }
    if (!innerOk(Q)) Q = null;
    if (!Q || Q.length !== P.length) { m.roofs.push({ pts: insetPolygonByEdges(P, 0.6) || P, tone: pick(F.tones), hipped: R() < F.hipped, ...(F.flat ? { ridgePath: '' } : {}) }); n++; continue; }
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], qa = Q[i], qb = Q[(i + 1) % Q.length], L = len(sub(b, a));
      let t = 0;
      while (t < 1 - 1e-6) {
        const step = rnd(F.frontage[0], F.frontage[1]) / L, t1 = 1 - t - step < (F.frontage[0] * 0.6) / L ? 1 : Math.min(1, t + step);
        const g = Math.min(0.45, (F.sideGap / 2) / L);
        const s0 = Math.min(t + g, t1), s1 = Math.max(t1 - g, s0);
        const f0 = F.setback / d, f1 = Math.min(1, (F.setback + d * F.buildDepth) / d);
        const at = (s, f) => lerp(lerp(a, b, s), lerp(qa, qb, s), f);
        const lot = [lerp(a, b, t), lerp(a, b, t1), lerp(qa, qb, t1), lerp(qa, qb, t)];
        lots.push(lot);
        if (F.fences) m.paths.push({ d: ringToPath(lot), cls: 'plot-fence' });
        if (R() < F.fill) {
          const pts = [at(s0, f0), at(s1, f0), at(s1, f1), at(s0, f1)];
          if (Math.abs(polyAreaSigned(pts)) > 8) {
            // terraces carry one ridge along the street; detached houses keep their own hipped/gabled ridge
            const mid = (f0 + f1) / 2, ridge = F.flat ? '' : F.sideGap < 1 ? `M${at(s0, mid).map((v) => v.toFixed(1)).join(' ')}L${at(s1, mid).map((v) => v.toFixed(1)).join(' ')}` : undefined;
            m.roofs.push({ pts, tone: pick(F.tones), hipped: R() < F.hipped, ...(ridge !== undefined ? { ridgePath: ridge } : {}) });
            n++;
            if (R() < F.chimneys) { const c = polyCentroid(pts); m.props.push({ kind: 'chimney', x: c[0], y: c[1], ang: 0 }); }
          }
        }
        t = t1;
      }
    }
    // the court behind the band
    if (F.court === 'yard') m.floors.push({ pts: Q, kind: 'beaten-earth' });
    else if (F.court === 'garden') { m.floors.push({ pts: Q, kind: 'garden' }); const c = polyCentroid(Q), r = Math.sqrt(Math.abs(polyAreaSigned(Q))) * 0.3; for (let k = 0; k < 3; k++) if (R() < 0.8) m.trees.push([c[0] + rnd(-r, r), c[1] + rnd(-r, r), rnd(2.5, 4.5)]); }
    else if (F.court === 'infill') m.add(shackInfill(Q, rng));
    else if (F.court === 'warehouse') { const w = insetPolygonByEdges(Q, 1.5); if (w) { m.roofs.push({ pts: w, tone: 'godown2', ...(F.flat ? { ridgePath: '' } : {}) }); n++; } }
  }
  return { roofs: n, lots };
}
