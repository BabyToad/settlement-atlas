// ============================================================================
// GLOAMWATER — example world: a canal district of an industrial city at night.
// Dense terraces on a street lattice (lib/fabric/blocks.mjs), canals every third
// line running down into the river, docks with warehouses, a market square and a
// mill works. Metres, x east, y south. Frame: district.mjs (10 m squares).
// Built to show the fabric layer: the town is blocks, not houses strung on roads.
// ============================================================================
import { add, sub, mul, norm, len, river, walkPolyline, makeNoise, mix, ground, orientedRect, polyCentroid, polylineDistance, streetGrid, fillBlocks, drawStreets } from '../../lib/index.mjs';
import terrace from '../../lib/forms/terrace.mjs';

export const RIVER = river({ centre: [[-300, 470], [150, 452], [420, 470], [1000, 445]], width: 80, seed: 21, wave: 500, amp: 14 });
const nz = makeNoise(77);
export function height(x, y) { return nz.fbm(x / 400, y / 400) * 4 + Math.min(3, RIVER.dist(x, y) / 40) - (RIVER.inside(x, y) ? 4 : 0); }
export function cover(x, y, h) { return mix(ground('earth'), ground('dry'), nz.fbm(x / 120, y / 120)); }

// the built area runs past the frame on three sides and stops at a dock strip above the river
export const AREA = [[-120, -120], [820, -120], [820, 372], [-120, 372]];
export const GRID = streetGrid(AREA, {
  spacing: [52, 40], angle: 7, warp: 0.22, merge: 0.22, seed: 5, street: 5, mainStreet: 8, mainEvery: 4,
  canals: (i) => i % 3 === 1, canalHW: 4.5, quay: 2.5,
});
export const SITES = { market: [330, 190], works: [560, 110] };

export function build(m, rng) {
  // canals run on down into the river: extend each canal's lowest segment until it reaches water
  for (const c of GRID.canals) {
    const [a, b] = c.line, d = norm(sub(b, a));
    if (GRID.canals.some((o) => len(sub(o.line[0], b)) < 1)) continue;   // not the lowest segment
    let e = b; while (!RIVER.inside(e[0], e[1]) && e[1] < 600) e = add(e, mul(d, 4));
    m.addWater([b, e], c.hw);
    for (const side of [1, -1]) { const n = [-d[1] * side, d[0] * side]; m.floors.push({ pts: orientedRect(add(lerp2(b, e, 0.5), mul(n, c.hw + 1.2)), d, n, len(sub(e, b)) / 2, 1.2), kind: 'stone' }); }
  }
  drawStreets(m, GRID);
  // the market: the block nearest SITES.market becomes a square; the works: one big yard
  const near = (p) => GRID.blocks.reduce((best, b) => (len(sub(polyCentroid(b), p)) < len(sub(polyCentroid(best), p)) ? b : best));
  const market = near(SITES.market), works = near(SITES.works);
  m.floors.push({ pts: market, kind: 'plaza' });
  const mc = polyCentroid(market); m.props.push({ kind: 'well', x: mc[0], y: mc[1], ang: 0, s: 1.5 });
  for (let k = 0; k < 10; k++) m.floors.push({ pts: orientedRect(add(mc, [-18 + (k % 5) * 9, k < 5 ? -10 : 10]), [1, 0], [0, 1], 2.2, 1.6), kind: 'stall' });
  m.floors.push({ pts: works, kind: 'beaten-earth' });
  const wc = polyCentroid(works);
  for (const dy of [-9, 3]) m.roofs.push({ pts: orientedRect(add(wc, [0, dy]), [Math.cos(0.12), Math.sin(0.12)], [-Math.sin(0.12), Math.cos(0.12)], 18, 4.5), tone: 'godown2' });
  for (const dx of [-14, -4, 6]) m.props.push({ kind: 'chimney', x: wc[0] + dx, y: wc[1] + 14, ang: 0, r: 4 });
  const fill = fillBlocks(m, GRID.blocks.filter((b) => b !== market && b !== works), rng, terrace);
  // the docks: a quay street along the bank, warehouses on its land side, cranes and barges
  const northBank = RIVER.left[0][1] < RIVER.right[0][1] ? RIVER.left : RIVER.right;   // the city side
  const bank = northBank.filter((p) => p[0] > -100 && p[0] < 800);
  m.floors.push({ pts: [...bank.map((p) => add(p, [0, -1])), ...[...bank].reverse().map((p) => add(p, [0, -8]))], kind: 'stone' });   // the stone quay
  m.addRoad(bank.map((p) => add(p, [0, -13])), 8);                                                   // the dock road behind it
  const canalX = GRID.canals.filter((c) => !GRID.canals.some((o) => len(sub(o.line[0], c.line[1])) < 1)).map((c) => c.line[1][0]);
  const at = (x) => bank.reduce((b, q) => (Math.abs(q[0] - x) < Math.abs(b[0] - x) ? q : b));
  for (const cx of canalX) { const p = add(at(cx), [0, -13]); m.addBridge([p[0] - 9, p[1]], [p[0] + 9, p[1]], 8, true); }   // dock road over each canal mouth
  // warehouses at even steps of distance ALONG the bank (not of x), each turned to the bank
  // there, so a bend never stacks two on top of each other
  // on the inside of a bend the rows close up: skip a warehouse that would overlap one already placed
  const placed = [], bb = (q) => [Math.min(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), Math.max(...q.map((v) => v[0])), Math.max(...q.map((v) => v[1]))];
  const free = (q) => { const a = bb(q); return !placed.some((b) => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5); };
  const shed = (pts, tone) => { if (free(pts)) { placed.push(bb(pts)); m.roofs.push({ pts, tone }); } };
  for (const { p, t } of walkPolyline(bank, 26, 13)) {
    if (canalX.some((cx) => Math.abs(cx - p[0]) < 16)) continue;                                     // leave the canal mouths open
    const n = t[0] >= 0 ? [t[1], -t[0]] : [-t[1], t[0]];                                            // the normal pointing inland (north)
    const tt = t[0] >= 0 ? t : [-t[0], -t[1]];
    shed(orientedRect(add(p, mul(n, 30)), tt, n, 11, 8), Math.round(p[0] / 26) % 2 ? 'godown' : 'godown2');
    if (p[1] - 56 > 372 + 8) shed(orientedRect(add(p, mul(n, 50)), tt, n, 11, 6), 'slate');   // a second row where the strip is deep enough to stay clear of the blocks
    const c = add(p, mul(n, 18));
    m.props.push({ kind: rng.R() < 0.5 ? 'crates' : 'barrels', x: c[0] + rng.rnd(-8, 8), y: c[1], ang: rng.rnd(0, 90), s: 0.4 });
    if (rng.R() < 0.5) m.props.push({ kind: 'crane', x: p[0] + 4, y: p[1] - 4, ang: 90 });
    if (rng.R() < 0.6) m.vessels.push({ x: p[0] + rng.rnd(-8, 8), y: p[1] + 8, ang: rng.rnd(-6, 6), kind: 'barge' });
  }
  // lamps along the streets
  for (const s of GRID.streets) { const mid = lerp2(s.line[0], s.line[1], 0.5), d = norm(sub(s.line[1], s.line[0])); m.props.push({ kind: 'lamp', x: mid[0] - d[1] * (s.w / 2 + 0.8), y: mid[1] + d[0] * (s.w / 2 + 0.8), ang: 0, r: 8 }); }
  return { fill, market, works };
}
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export { polylineDistance };
