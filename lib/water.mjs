// ============================================================================
// WATER — rivers, lakes and their drawing. A water body is plain data you keep in
// the world module ({ poly, inside(x, y), dist(x, y), ... }) so terrain, fields,
// houses and the audit can all ask "is this wet, how far is the bank".
//   const R = river({ centre: [[...], ...], width: 90, seed: 3, calm: [{ at: BRIDGE, r: 60 }] });
//   const L = lake({ centre: [500, 400], radius: [220, 150], seed: 7 });
//   drawRiver(m, R, rng); drawLake(m, L, rng);      // in the frame script
// Streams narrower than ~12 m: meanderLine() + m.addWater(line, halfWidth) instead.
// ============================================================================
import { add, mul, norm, sub, ringToPath, lineToPath, ribbonPoly, offsetPolyline, meanderLine, sampleSplineCentripetal } from './geom.mjs';
import { makeNoise, polylineDistance, insidePoly } from './terrain.mjs';

// calm: [{ at: [x, y], r }] holds the course straight within r (bridges, fords, quays), easing back over 2r.
const calmFactor = (calm) => (p) => calm.reduce((k, c) => { const d = Math.hypot(p[0] - c.at[0], p[1] - c.at[1]), r0 = c.r, r1 = c.r * 3; return k * (d < r0 ? 0 : d > r1 ? 1 : (d - r0) / (r1 - r0)); }, 1);

// A river from a surveyed centre line (control points, run it past the frame edges).
// width: metres, or (s, p) => metres at arc length s. wave: mean bend length (default 5x width);
// amp: bend amplitude (default 0.35x width). Banks wobble a little on their own (bankJitter).
export function river({ centre, width, seed = 1, wave, amp, calm = [], step, bankJitter = 0.06 }) {
  const w0 = typeof width === 'function' ? width(0, centre[0]) : width;
  const wf = typeof width === 'function' ? width : () => width;
  const st = step || Math.max(2, w0 / 8), cf = calmFactor(calm), nz = makeNoise(seed);
  const smooth = sampleSplineCentripetal(centre, 8);
  const mid = meanderLine(smooth, { step: st, wave: wave || w0 * 5, phase: seed * 1.37, amp: (s, p) => (amp ?? w0 * 0.35) * cf(p) });
  let s = 0;
  const half = mid.map((p, i) => { if (i) s += Math.hypot(p[0] - mid[i - 1][0], p[1] - mid[i - 1][1]); return wf(s, p) / 2; });
  const bank = (side) => mid.map((p, i) => {
    const t = norm(sub(mid[Math.min(mid.length - 1, i + 1)], mid[Math.max(0, i - 1)])), n = [-t[1] * side, t[0] * side];
    const j = 1 + (nz.fbm(p[0] / (w0 * 2) + side * 7, p[1] / (w0 * 2)) - 0.5) * 2 * bankJitter * cf(p) * 2;
    return add(p, mul(n, half[i] * j));
  });
  const left = bank(1), right = bank(-1);
  const poly = [...left, ...[...right].reverse()];
  const inside = insidePoly(poly), dL = polylineDistance(left), dR = polylineDistance(right);
  return { kind: 'river', centre: mid, left, right, poly, width: w0, inside, dist: (x, y) => (inside(x, y) ? 0 : Math.min(dL(x, y), dR(x, y))) };
}

// A lake (or pond, mere, harbour basin): an ellipse or a ring of points, made ragged.
// radius: number or [rx, ry]; rotate in degrees; ragged = shore wobble as a share of the radius.
export function lake({ centre, radius, ring, rotate = 0, seed = 1, ragged = 0.18 }) {
  const nz = makeNoise(seed);
  let base = ring;
  if (!base) {
    const [rx, ry] = Array.isArray(radius) ? radius : [radius, radius], a = (rotate * Math.PI) / 180;
    base = Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * Math.PI * 2, x = Math.cos(t) * rx, y = Math.sin(t) * ry; return [centre[0] + x * Math.cos(a) - y * Math.sin(a), centre[1] + x * Math.sin(a) + y * Math.cos(a)]; });
  }
  const c = base.reduce((acc, p) => add(acc, mul(p, 1 / base.length)), [0, 0]);
  const r = Math.max(...base.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  const poly = sampleSplineCentripetal(base, 8, true).map(([x, y]) => {
    const k = 1 + (nz.fbm(x / (r * 0.6), y / (r * 0.6)) - 0.5) * 2 * ragged + (nz.fbm(x / (r * 0.15) + 3, y / (r * 0.15)) - 0.5) * ragged * 0.5;
    return [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k];
  });
  const inside = insidePoly(poly), d = polylineDistance([...poly, poly[0]]);
  return { kind: 'lake', poly, centre: c, radius: r, inside, dist: (x, y) => (inside(x, y) ? 0 : d(x, y)) };
}

// Draw a river: deep water, pale shoal margins along both banks, broken current lines.
// Registers the water with the map so the audit can find roofs standing in it.
export function drawRiver(m, R, rng, { shoal = true, flow = true, flowSkip = [] } = {}) {
  const { rnd } = rng;
  m.ground.push(`<path class="water-river" d="${ringToPath(R.poly)}"/>`);
  const sw = Math.max(2, R.width * 0.06);
  if (shoal) for (const [bank, side] of [[R.left, -1], [R.right, 1]]) m.ground.push(`<path class="water-shoal" d="${ringToPath(ribbonPoly(offsetPolyline(bank, sw, side), sw))}"/>`);
  if (flow) {
    let d = '';
    for (const f of [-0.3, -0.1, 0.12, 0.32]) {
      const line = offsetPolyline(R.centre, Math.abs(f) * R.width, f > 0 ? 1 : -1);
      for (let i = Math.floor(rnd(0, 10)); i < line.length - 4;) {
        const n = Math.floor(rnd(6, 14)), seg = line.slice(i, Math.min(line.length, i + n));
        if (!seg.some(([x, y]) => flowSkip.some((c) => Math.hypot(x - c.at[0], y - c.at[1]) < c.r))) d += lineToPath(seg);
        i += n + Math.floor(rnd(8, 22));
      }
    }
    m.ground.push(`<path class="river-flow" d="${d}" style="stroke-width:${Math.max(0.3, R.width * 0.012).toFixed(2)}"/>`);
  }
  m.addWaterTest(R.inside);
  return m;
}

let lakeSeq = 0;
// Draw a lake: water, a pale shallow rim inside the shore, optional reeds on part of the shore.
export function drawLake(m, L, rng, { reeds = 0.35 } = {}) {
  const { R } = rng;
  const rim = Math.max(2, L.radius * 0.05);
  if (reeds > 0) {
    const nz = makeNoise(Math.floor(R() * 1e6));
    const keep = L.poly.filter(([x, y]) => nz.fbm(x / (L.radius * 0.4), y / (L.radius * 0.4)) > 1 - reeds - 0.25);
    if (keep.length > 2) m.ground.push(`<path class="marsh" d="${keep.map(([x, y]) => `M${(x - rim * 1.6).toFixed(1)} ${y.toFixed(1)}a${(rim * 1.6).toFixed(1)} ${(rim * 1.6).toFixed(1)} 0 1 0 ${(rim * 3.2).toFixed(1)} 0a${(rim * 1.6).toFixed(1)} ${(rim * 1.6).toFixed(1)} 0 1 0 ${(-rim * 3.2).toFixed(1)} 0`).join('')}"/>`);
  }
  const clip = `lake-clip-${++lakeSeq}`;
  m.ground.push(`<path class="water-lake" d="${ringToPath(L.poly)}"/>`);
  // pale shallows just inside the shore (clipped, so the land stays dry-looking)
  m.ground.push(`<clipPath id="${clip}"><path d="${ringToPath(L.poly)}"/></clipPath><path class="water-shoal" clip-path="url(#${clip})" d="${ringToPath(L.poly)}" style="fill:none;stroke:#6a8f88;stroke-opacity:.5;stroke-width:${(rim * 4).toFixed(1)}"/>`);
  m.addWaterTest(L.inside);
  return m;
}
