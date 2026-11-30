// ============================================================================
// TOWN — the pieces a settlement builder repeats: a space index that remembers
// what is taken, houses lined along a road, enclosures (wall, hedge, palisade
// rings round a set of points), gates where roads cross them, a stone town wall,
// trees scattered by a density function, and farm fields.
//   const space = makeSpace();                  // one per world build
//   space.reserve(poly) / space.addTest(fn)     // compounds, water, anything off-limits
//   streetFrontage(m, road, +1, rng, { space }) // houses on one side of a road
// All units are map units (metres). Generators return or add the usual layers.
// ============================================================================
import { add, sub, mul, len, norm, dot, orientedRect, pointInPoly, sampleSplineCentripetal, ribbonPoly, lineToPath } from './geom.mjs';
import { burgagePlot, walkPolyline } from './urban.mjs';
import { fieldBlocks } from './rural.mjs';
import { floorsSvg } from './render.mjs';
import { makeNoise, polylineDistance, insidePoly } from './terrain.mjs';
import { nearestOnLine } from './roads.mjs';

// --- Space index -------------------------------------------------------------
// Remembers placed plots and reserved areas so generators do not stack things.
// blocked(x, y) is true inside any reserved polygon, placed plot or added test.
export function makeSpace() {
  const polys = [], tests = [];
  const boxed = (q) => ({ q, x0: Math.min(...q.map((p) => p[0])), x1: Math.max(...q.map((p) => p[0])), y0: Math.min(...q.map((p) => p[1])), y1: Math.max(...q.map((p) => p[1])) });
  const space = {
    reserve: (poly) => { polys.push(boxed(poly)); return space; },
    addTest: (fn) => { tests.push(fn); return space; },
    // pad > 0 also blocks a margin round placed polygons (bounding-box margin, cheap)
    blocked: (x, y, pad = 0) => tests.some((t) => t(x, y)) || polys.some((b) => x >= b.x0 - pad && x <= b.x1 + pad && y >= b.y0 - pad && y <= b.y1 + pad && (pad > 0 || pointInPoly([x, y], b.q))),
    plots: () => polys.map((b) => b.q),
  };
  return space;
}

// Point and tangent at arc length s along a line, measured from the point nearest `from`
// (s < 0 walks backwards). Use it to place things "60 m north of the crossroads, on the road".
export function alongLine(line, from, s) {
  const start = nearestOnLine(line, from);
  let i = start.i, p = start.pt, left = Math.abs(s);
  const dir = Math.sign(s) || 1;
  while (left > 0) {
    const q = line[dir > 0 ? i : i - 1]; if (!q) break;
    const d = len(sub(q, p));
    if (d >= left) { p = add(p, mul(norm(sub(q, p)), left)); break; }
    left -= d; p = q; i += dir;
  }
  const h = nearestOnLine(line, p);
  return { p: h.pt, t: h.tan, n: [-h.tan[1], h.tan[0]] };
}

// --- Houses along a road -----------------------------------------------------
// Shophouse: a row house on the street line, gable to the street, a back yard
// with a lean-to and sometimes a well. front = point at the road edge, t along the
// road, n into the plot. Returns layers plus the plot outline.
export function shopHouse(front, t, n, frontage, depth, rng, { tones = ['roofA', 'roofB', 'roofA', 'roofC', 'slate'] } = {}) {
  const { R, rnd, pick } = rng;
  const at = (u, v) => add(front, add(mul(t, u), mul(n, v)));
  const plot = [at(-frontage / 2, 0), at(frontage / 2, 0), at(frontage / 2, depth), at(-frontage / 2, depth)];
  const hd = Math.min(depth * 0.55, rnd(8, 12));
  const roofs = [{ pts: orientedRect(at(0, hd / 2 + 0.4), t, n, frontage / 2 - 0.35, hd / 2), tone: pick(tones), hipped: R() < 0.25 }];
  if (R() < 0.7) roofs.push({ pts: orientedRect(at(rnd(-frontage * 0.2, frontage * 0.2), hd + 4), t, n, Math.min(3, frontage / 2 - 1), 2.4), tone: pick(['roofD', 'thatch']) });
  const floors = [{ pts: orientedRect(at(0, (hd + depth) / 2 + 0.6), t, n, frontage / 2 - 0.6, (depth - hd) / 2 - 0.6), kind: 'farmyard' }];
  const props = R() < 0.3 ? [{ kind: 'well', x: at(frontage * 0.25, depth - 3)[0], y: at(frontage * 0.25, depth - 3)[1], ang: 0 }] : [];
  return { roofs, floors, props, paths: [{ d: 'M' + plot.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z', cls: 'plot-fence' }], plot };
}

// Walk one side of a road (side +1 / -1) and lay plots on it, facing the road:
// shophouses where core(x, y) is true (dense, narrow, short), long burgage plots
// elsewhere. A plot is skipped if any probe point is space.blocked, too close to
// another road (roadsAvoid: [{ line, w }]) or rejected by ok(x, y).
// from/to: arc-length window along the road; fill: chance a free plot is built.
// Returns the number of plots placed; plots are reserved in `space`.
export function streetFrontage(m, road, side, rng, { space, from = 0, to = Infinity, core = () => false, ok = () => true, roadsAvoid = [], fill = 0.8, coreFill = 0.97, frontage = [11, 16], coreFrontage = [7, 10], depth = [26, 46], coreDepth = [18, 26], tones = ['thatch', 'thatch', 'roofD', 'roofC', 'roofB'], coreTones } = {}) {
  const { R, rnd, pick } = rng;
  const others = roadsAvoid.filter((r) => r.line !== road.line).map((r) => ({ d: polylineDistance(r.line), hw: r.w / 2 }));
  const pts = road.line;
  let acc = 0, next = from + rnd(0, 6), count = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], seg = len(sub(b, a));
    while (seg > 0 && next <= acc + seg && next <= to) {
      const p = add(a, mul(sub(b, a), (next - acc) / seg)), t = norm(sub(b, a)), n = mul([-t[1], t[0]], side);
      const inCore = core(p[0], p[1]);
      const fr = inCore ? rnd(...coreFrontage) : rnd(...frontage), dp = inCore ? rnd(...coreDepth) : rnd(...depth);
      const front = add(p, mul(n, road.w / 2 + (inCore ? 1.2 : 2.5)));
      const at = (u, v) => add(front, add(mul(t, u), mul(n, v)));
      const probe = [at(-fr / 2, 0.5), at(fr / 2, 0.5), at(fr / 2, dp), at(-fr / 2, dp), at(0, dp / 2), at(-fr / 2, dp / 2), at(fr / 2, dp / 2), at(0, 0.5)];
      const bad = probe.some(([x, y]) => (space && space.blocked(x, y)) || !ok(x, y) || others.some((o) => o.d(x, y) < o.hw + 1.5));
      if (!bad && R() < (inCore ? coreFill : fill)) {
        const f = inCore ? shopHouse(front, t, n, fr, dp, rng, coreTones ? { tones: coreTones } : {}) : burgagePlot(front, t, n, fr, dp, rng, { tone: pick(tones) });
        m.add(f); space && space.reserve(f.plot); count++;
      }
      next += fr + (inCore ? 0.3 : rnd(1, 7));
    }
    acc += seg;
  }
  return count;
}

// --- Enclosures and walls ----------------------------------------------------
export function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length >= 2 && cr(hi.at(-2), hi.at(-1), q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}

// A ring that wraps a set of points (plots' corners, compound corners): convex hull,
// pushed out by pad, then shrink-wrapped inward (hug 0..1: 0 = convex hull, 1 = tight
// round the points, so empty bays between arms of the village stay outside), smoothed,
// and given a wandering line (wobble, metres; scale = wobble wavelength). Feed it to
// hedgeWall (thorn / palisade) or townWall (stone). Walls wander; they are not ovals.
export function enclosure(points, { pad = 12, wobble = 18, seed = 1, scale = 70, hug = 0.6 } = {}) {
  const hull = convexHull(points), c = hull.reduce((a, p) => add(a, mul(p, 1 / hull.length)), [0, 0]);
  let ring = sampleSplineCentripetal(hull.map((p) => add(p, mul(norm(sub(p, c)), pad))), 12, true);
  if (hug > 0) {
    const near = (p) => points.reduce((b, q) => Math.min(b, Math.hypot(q[0] - p[0], q[1] - p[1])), Infinity);
    ring = ring.map((p) => {
      const inward = norm(sub(c, p)), L = len(sub(c, p)), step = pad / 3;
      let d = 0;                                                // walk inward until the first point comes within pad
      while (d + step < L && near(add(p, mul(inward, d + step))) > pad) d += step;
      return add(p, mul(inward, d * hug));
    });
    for (let pass = 0; pass < 4; pass++) ring = ring.map((p, i) => { const a = ring[(i - 1 + ring.length) % ring.length], b = ring[(i + 1) % ring.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  }
  const nz = makeNoise(seed);
  return ring.map(([x, y]) => [x + (nz.fbm(x / scale, y / scale) - 0.5) * wobble, y + (nz.fbm(x / scale + 9, y / scale) - 0.5) * wobble]);
}

// Where a line crosses a closed ring: the gate points for roads through a wall.
export function lineCrossings(line, ring) {
  const out = [];
  const X = (p1, p2, p3, p4) => {
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); if (Math.abs(d) < 1e-9) return null;
    const ua = ((p4[0] - p3[0]) * (p1[1] - p3[1]) - (p4[1] - p3[1]) * (p1[0] - p3[0])) / d, ub = ((p2[0] - p1[0]) * (p1[1] - p3[1]) - (p2[1] - p1[1]) * (p1[0] - p3[0])) / d;
    return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1 ? [p1[0] + ua * (p2[0] - p1[0]), p1[1] + ua * (p2[1] - p1[1])] : null;
  };
  for (let i = 1; i < line.length; i++) for (let k = 0; k < ring.length; k++) { const p = X(line[i - 1], line[i], ring[k], ring[(k + 1) % ring.length]); if (p) out.push(p); }
  return out;
}

// Stone town wall along a closed ring: a thick wall with a walkway line, round towers
// every towerEvery metres, gatehouses (paired towers) at gates, broken where the gates are.
// thick = wall thickness in metres. Returns { paths, props, ground } for m.add, plus the
// gate points. Put it after the roads so the gates read as openings.
export function townWall(ring, { gates = [], gateGap = 7, thick = 3, towerEvery = 55, towerR = 3.6 } = {}) {
  const closed = [...ring, ring[0]], runs = [[]], props = [];
  for (const { p } of walkPolyline(closed, 1.2, 0)) {
    if (gates.some((g) => len(sub(g, p)) < gateGap)) { if (runs.at(-1).length) runs.push([]); continue; }
    runs.at(-1).push(p);
  }
  if (runs.length > 1 && runs[0].length && runs.at(-1).length) runs[0] = [...runs.pop(), ...runs[0]];
  let d = '';
  for (const run of runs) if (run.length > 2) d += lineToPath(run);
  for (const { p } of walkPolyline(closed, towerEvery, towerEvery * 0.5)) if (!gates.some((g) => len(sub(g, p)) < gateGap + towerR * 2.5)) props.push({ kind: 'tower', x: p[0], y: p[1], ang: 0, r: towerR });
  for (const g of gates) {
    const h = nearestOnLine(closed, g), t = h.tan;
    for (const s of [-1, 1]) { const q = add(g, mul(t, s * (gateGap + towerR * 0.6))); props.push({ kind: 'tower', x: q[0], y: q[1], ang: 0, r: towerR * 1.1 }); }
  }
  const paths = [
    { d, cls: 'town-wall-shadow', w: thick * 1.5 },
    { d, cls: 'town-wall', w: thick },
    { d, cls: 'town-wall-top', w: thick * 0.25 },
  ];
  return { paths, props, gates };
}

// --- Trees and fields ----------------------------------------------------------
// Scatter trees: `tries` random points in the frame, each kept with probability
// density(x, y) (0..1) unless blocked(x, y). radius: [min, max] crown radius in metres.
export function scatterTrees(m, frame, rng, { tries = 3000, density, blocked = () => false, radius = [3, 6] }) {
  const { R, rnd } = rng;
  let n = 0;
  for (let k = 0; k < tries; k++) {
    const x = frame.x + R() * frame.w, y = frame.y + R() * frame.h;
    if (blocked(x, y)) continue;
    if (R() < density(x, y)) { m.trees.push([x, y, rnd(radius[0], radius[1])]); n++; }
  }
  return n;
}

// Farm fields: bunded blocks of strips (paddies or crop strips) over the frame where
// where(x, y) is true. Drawn under the roads. block/strip in metres; kinds per block
// come from the planting phases (paddy-water, paddy, paddy2, stubble) plus fallow.
// For dry-land farming pass kinds: ['bed', 'bed2', 'stubble', 'fallow'].
export function farmFields(m, frame, rng, { where, block = [120, 85], strip = [14, 24], warp = 0.4, seed = 611, fallow = 0.12, kinds = null }) {
  const pick = kinds ? (x, y, r) => kinds[Math.floor(r() * kinds.length)] : (x, y, r) => (r() < fallow ? 'fallow' : null);
  const F = fieldBlocks(frame, rng, { block, strip, where, warp, seedNoise: makeNoise(seed), kind: pick });
  m.underlay.push(floorsSvg(F.floors));
  for (const p of F.paths) m.paths.push(p);
  return F;
}

// A ribbon of ground along a line (a towpath, a beach, a quay edge) as a floor.
export function strip(line, halfWidth, kind) { return { floors: [{ pts: ribbonPoly(line, halfWidth), kind }] }; }

// Is (x, y) inside a closed ring? (convenience: insidePoly(ring)(x, y))
export const inside = (ring) => insidePoly(ring);

// A ragged closed shape round a centre: a clearing, a wood, a village green, the
// line a wall should roughly follow. radius: number or [rx, ry]; lobes: how many big
// bulges (2-5); ragged: share of the radius the edge wanders (0.15-0.45); rotate in
// degrees. Never draw clearings, woods or walls as plain circles or ellipses; use this
// (or an enclosure round what is inside) so the edge looks grown, not drawn.
export function blob({ centre, radius, lobes = 3, ragged = 0.3, rotate = 0, seed = 1, points = 72 }) {
  const [rx, ry] = Array.isArray(radius) ? radius : [radius, radius], a0 = (rotate * Math.PI) / 180, nz = makeNoise(seed);
  const ph = nz.n2(seed * 1.3, 0.7) * Math.PI * 2;
  return Array.from({ length: points }, (_, i) => {
    const t = (i / points) * Math.PI * 2;
    const k = 1 + ragged * (0.55 * Math.sin(lobes * t + ph) + 0.45 * (nz.fbm(Math.cos(t) * 1.8 + 5, Math.sin(t) * 1.8 + 5) - 0.5) * 2.4);
    const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
    return [centre[0] + x * Math.cos(a0) - y * Math.sin(a0), centre[1] + x * Math.sin(a0) + y * Math.cos(a0)];
  });
}
