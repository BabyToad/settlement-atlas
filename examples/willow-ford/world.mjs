// ============================================================================
// WILLOW FORD — example world: a market town where a road bridges a river.
// One world model in metres (x east, y south; origin = top-left of the town map).
// Frames that draw from it: town.mjs (the town, 20 m squares), market.mjs (a 5 ft
// battle map of the bridge foot) and valley.mjs (6 x 4.5 km around it). Because
// all three ask the same functions, the zoom levels cannot disagree.
//
// Order of a world module: water -> sites -> roads -> terrain (height, cover) ->
// reserved areas -> the builder that places buildings -> land use (fields, trees).
// ============================================================================
import { add, norm, orientedRect, polyObb, meanderLine, sampleSplineCentripetal,
  river, buildRoads, makeNoise, polylineDistance, insidePoly, mix, makeCanopy,
  makeSpace, streetFrontage, scatterTrees,
  ground, canopyColor,
  templeCompound, marketSquare, granaryYard, gardenMansion, stiltWaterfront, bambooThicket } from '../../lib/index.mjs';

// --- Water ---------------------------------------------------------------------
export const BRIDGE_Y = 520;
// the river: surveyed centre line run well past every frame; held straight at the bridge
export const RIVER = river({
  centre: [[60, -2200], [200, -600], [250, 200], [262, 520], [240, 900], [300, 1500], [380, 3000]],
  width: 110, seed: 11, wave: 640, amp: 38, calm: [{ at: [262, BRIDGE_Y], r: 70 }],
});
// the mill brook: comes in from the east, joins the river south of the town
const BROOK_SURVEY = sampleSplineCentripetal([[4200, 1400], [2400, 1250], [1400, 1100], [1000, 960], [760, 900], [520, 930], [330, 980]], 8);
const brookNz = makeNoise(77);
export const MILL = [905, 925];
export const BROOK = meanderLine(BROOK_SURVEY, { step: 6, wave: 150, phase: 0.6,
  amp: (s, p) => 14 * (0.5 + brookNz.fbm(s / 600, 1)) * Math.min(1, Math.hypot(p[0] - MILL[0], p[1] - MILL[1]) / 60) });
export const BROOK_HW = 3.5;
const dBrook = polylineDistance(BROOK);
export const inWater = (x, y) => RIVER.inside(x, y) || dBrook(x, y) < BROOK_HW;
export const dWater = (x, y) => Math.min(RIVER.dist(x, y), Math.max(0, dBrook(x, y) - BROOK_HW));

// --- Sites ---------------------------------------------------------------------
const bankAt = (bank, y) => bank.reduce((best, p) => (Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best));
export const BRIDGE_E = bankAt(RIVER.right[0][0] > RIVER.left[0][0] ? RIVER.right : RIVER.left, BRIDGE_Y);
export const BRIDGE_W = bankAt(RIVER.right[0][0] > RIVER.left[0][0] ? RIVER.left : RIVER.right, BRIDGE_Y);
export const EAST_BANK = RIVER.right[0][0] > RIVER.left[0][0] ? RIVER.right : RIVER.left;
export const SITES = {
  market: [600, 530], temple: [760, 365], granary: [470, 690], manor: [990, 470],
  wharf: bankAt(EAST_BANK, 650), mill: MILL, inn: [585, 455], ford: bankAt(EAST_BANK, 160),
};

// --- Roads -----------------------------------------------------------------------
// One network: branches leave their parent road as curves (buildRoads). Run main
// roads past the frame edges; region frames reuse the same lines.
export const ROADS = buildRoads([
  { id: 'bridge', w: 8, pts: [[-3000, 610], [-400, 545], [BRIDGE_W[0] - 30, BRIDGE_Y], [BRIDGE_E[0] + 30, BRIDGE_Y], [480, 526], [640, 534]] },
  { id: 'east', w: 7, branch: { from: 'bridge', at: [640, 534] }, pts: [[760, 545], [900, 560], [1250, 600], [2200, 560], [5000, 700]] },
  { id: 'north', w: 6, branch: { from: 'bridge', at: [560, 530] }, pts: [[575, 430], [560, 300], [520, 120], [470, -300], [700, -2000]] },
  { id: 'south', w: 6, branch: { from: 'east', at: [700, 540] }, pts: [[690, 640], [720, 780], [800, 920], [860, 1100], [900, 1500], [1300, 3200]] },
  { id: 'wharf', w: 5, branch: { from: 'bridge', at: [430, 524] }, pts: [[400, 600], [395, 660], [410, 760]] },
  { id: 'temple', w: 4, branch: { from: 'north', at: [570, 400] }, pts: [[650, 390], [720, 380]] },
  { id: 'manor', w: 4, branch: { from: 'east', at: [900, 560] }, pts: [[930, 520], [960, 500]] },
  { id: 'lane1', w: 4, branch: { from: 'north', at: [568, 470] }, pts: [[500, 460], [430, 450]] },
  { id: 'lane2', w: 4, branch: { from: 'south', at: [700, 690] }, pts: [[600, 690], [520, 700]] },
], { segs: 6 });
export const ROAD_LIST = [...ROADS.values()];

// --- Terrain -----------------------------------------------------------------------
const nz = makeNoise(4101), nz2 = makeNoise(733);
export function height(x, y) {
  const rolling = nz.fbm(x / 1400, y / 1400) * 14 + nz2.fbm(x / 300, y / 300) * 2;
  const bench = Math.min(5, RIVER.dist(x, y) / 50);                 // the town stands on a low bench above the river
  const knoll = 6 * Math.exp(-(((x - SITES.temple[0]) / 110) ** 2 + ((y - SITES.temple[1]) / 90) ** 2));
  const valley = -5 * Math.exp(-((dBrook(x, y) / 120) ** 2));
  return rolling + bench + knoll + valley + (RIVER.inside(x, y) ? -6 : 0);
}
// forest: a wood to the north-east, beyond the fields (0..1)
export function forestness(x, y) {
  const edge = Math.hypot((x - 2600) / 1700, (y + 900) / 1300) + (nz.fbm(x / 500, y / 500) - 0.5) * 0.5;
  return Math.max(0, Math.min(1, (1.05 - edge) * 3));
}
// ground colours come from the current look (lib/look.mjs): the world names ground types, the look paints them
const C = new Proxy({}, { get: (_, k) => ground(k) });
export function cover(x, y, h) {
  let c = mix(C.meadow, C.dry, Math.max(0, Math.min(1, (h - 6) / 10)));
  const dW = dWater(x, y);
  if (dW < 60) c = mix(C.lush, c, dW / 60);
  if (RIVER.dist(x, y) < 25) c = mix(C.sand, c, RIVER.dist(x, y) / 25);
  const town = Math.hypot((x - 640) / 330, (y - 560) / 300);
  if (town < 1) c = mix(C.earth, c, town);
  return mix(c, C.forest, Math.min(1, forestness(x, y) * 1.4));
}

// --- Reserved areas and the town builder ------------------------------------------
export const RESERVED = {
  market: orientedRect(SITES.market, norm([1, 0.05]), norm([-0.05, 1]), 40, 26),
  temple: orientedRect(SITES.temple, norm([1, -0.08]), norm([0.08, 1]), 42, 32),
  granary: orientedRect(SITES.granary, [1, 0], [0, 1], 28, 22),
  manor: orientedRect(SITES.manor, norm([1, 0.1]), norm([-0.1, 1]), 48, 40),
  inn: orientedRect(SITES.inn, [1, 0], [0, 1], 22, 13),
  wharfYard: orientedRect(add(SITES.wharf, [42, 0]), [0, 1], [-1, 0], 46, 15),
  mill: orientedRect(add(MILL, [0, -22]), [1, 0], [0, 1], 22, 14),
};
const reservedTests = Object.values(RESERVED).map(insidePoly);
export const inReserved = (x, y) => reservedTests.some((t) => t(x, y));
export const inCore = (x, y) => Math.hypot(x - SITES.market[0], y - SITES.market[1]) < 150;

// Builds the town into map m; returns the space index (plots placed) and named points.
// forms: the vernacular, i.e. what the buildings and streets are, separate from how they are
// painted. 'river' (default): a market town of long plots and shophouses among gardens.
// 'industrial': continuous narrow terraces, warehouses with chimneys, lamps, few trees.
export function buildTown(m, rng, { forms = 'river' } = {}) {
  const ind = forms === 'industrial';
  const { R, rnd } = rng;
  const space = makeSpace().reserve(RESERVED.market);
  for (const p of Object.values(RESERVED)) space.reserve(p);
  space.addTest((x, y) => dWater(x, y) < 12);

  m.add(marketSquare(RESERVED.market, polyObb(RESERVED.market), rng));
  m.add(templeCompound(RESERVED.temple, polyObb(RESERVED.temple), rng));
  if (!ind) m.add(granaryYard(RESERVED.granary, polyObb(RESERVED.granary), rng));
  else {
    // the granary yard becomes a mill works: long sheds and chimneys
    const c = SITES.granary;
    m.floors.push({ pts: RESERVED.granary, kind: 'beaten-earth' });
    for (const dy of [-12, 0, 12]) m.roofs.push({ pts: orientedRect([c[0], c[1] + dy], [1, 0], [0, 1], 24, 5), tone: 'godown2' });
    for (const dx of [-14, 6, 20]) m.props.push({ kind: 'chimney', x: c[0] + dx, y: c[1] - 19, ang: 0, r: 4 });
  }
  m.add(gardenMansion(RESERVED.manor, polyObb(RESERVED.manor), rng));
  // the inn: a street range and two wings round a yard, on the market's north side
  {
    const c = SITES.inn, t = [1, 0], n = [0, 1];
    m.floors.push({ pts: RESERVED.inn, kind: 'farmyard' });
    m.roofs.push({ pts: orientedRect(add(c, [0, 6]), t, n, 18, 5), tone: 'roofB', hipped: true },
      { pts: orientedRect(add(c, [-14, -5]), t, n, 4.5, 6), tone: 'roofA' }, { pts: orientedRect(add(c, [14, -5]), t, n, 4.5, 6), tone: 'roofA' });
    m.props.push({ kind: 'well', x: c[0], y: c[1] - 4, ang: 0 });
  }
  // the wharf: a timber quay along the bank below the bridge, sheds, cranes and boats
  {
    const quay = EAST_BANK.filter((p) => p[1] > 590 && p[1] < 760);
    const q = quay.map((p) => add(p, [-3, 0]));
    m.floors.push({ pts: [...q.map((p) => add(p, [-4, 0])), ...[...q].reverse().map((p) => add(p, [5, 0]))], kind: 'deck' });
    m.floors.push({ pts: RESERVED.wharfYard, kind: 'beaten-earth' });
    for (const dy of [-26, 2, 30]) m.roofs.push({ pts: orientedRect(add(SITES.wharf, [46, dy]), [0, 1], [-1, 0], 11, 6), tone: dy ? 'godown' : 'roofD' });
    m.props.push({ kind: 'crane', x: SITES.wharf[0] + 4, y: SITES.wharf[1] - 10, ang: 180 }, { kind: 'crates', x: SITES.wharf[0] + 20, y: SITES.wharf[1] + 12, ang: 0 });
    for (const [dy, k] of [[-40, 'junk'], [-8, 'barge'], [30, 'sampan'], [60, 'barge']]) { const b = bankAt(EAST_BANK, SITES.wharf[1] + dy); m.vessels.push({ x: b[0] - (k === 'junk' ? 18 : 12), y: b[1], ang: 92 + rnd(-6, 6), kind: k }); }
  }
  // the watermill on the brook: mill house over the race, a pond above it
  {
    m.roofs.push({ pts: orientedRect(add(MILL, [0, -16]), [1, 0], [0, 1], 9, 6), tone: 'slate', hipped: true });
    m.roofs.push({ pts: orientedRect(add(MILL, [16, -24]), [1, 0], [0, 1], 6, 4), tone: 'thatch' });
    m.floors.push({ pts: RESERVED.mill, kind: 'beaten-earth' });
    m.props.push({ kind: 'crates', x: MILL[0] - 12, y: MILL[1] - 28, ang: 0 });
  }
  // stilt houses on the bank above the bridge
  m.add(stiltWaterfront(EAST_BANK.filter((p) => p[1] > 230 && p[1] < 450), (p) => RIVER.inside(p[0], p[1]), rng, { step: 14, clear: 20 }));

  // houses: shophouses round the market, long plots along the roads out of town
  const eastOfRiver = { ok: (x, y) => x > BRIDGE_E[0] + 8 };
  const streets = [['bridge', 1, eastOfRiver], ['bridge', -1, eastOfRiver], ['east', 1, { to: 520 }], ['east', -1, { to: 520 }], ['north', 1, { to: 420 }], ['north', -1, { to: 420 }],
    ['south', 1, { to: 420 }], ['south', -1, { to: 420 }], ['wharf', -1, {}], ['temple', 1, {}], ['temple', -1, {}], ['lane1', 1, {}], ['lane1', -1, {}], ['lane2', 1, {}], ['lane2', -1, {}], ['manor', 1, {}]];
  let plots = 0;
  for (const [id, side, o] of streets) {
    const extra = o.ok || (() => true);
    const terrace = ind ? { core: (x, y) => Math.hypot(x - SITES.market[0], y - SITES.market[1]) < 420, coreFrontage: [5, 6.5], coreDepth: [12, 17], coreFill: 1, coreTones: ['slate', 'slate', 'godown2', 'roofC', 'indigo'] } : {};
    plots += streetFrontage(m, ROADS.get(id), side, rng, { space, core: inCore, roadsAvoid: ROAD_LIST, ...o, ...terrace, ok: (x, y) => !RIVER.inside(x, y) && dBrook(x, y) > 10 && extra(x, y) });
  }
  // a few houses on the far bank at the bridge foot
  const farBank = (x, y) => x > BRIDGE_W[0] - 190 && x < BRIDGE_W[0] - 25 && !RIVER.inside(x, y);
  for (const side of [1, -1]) plots += streetFrontage(m, ROADS.get('bridge'), side, rng, { space, ok: farBank, roadsAvoid: ROAD_LIST, fill: 0.9 });

  // every building is now placed: reserve the roofs so trees and fields keep off them
  for (const r of m.roofs) space.reserve(r.pts);

  // the temple's sacred grove, and fruit trees and bamboo in the gaps of the town
  for (const c of [[812, 330], [700, 330], [815, 410]]) m.trees.push([c[0], c[1], rnd(6, 8)]);
  scatterTrees(m, { x: 380, y: 250, w: 760, h: 620 }, rng, { tries: 6000, radius: [3, 5.5],
    blocked: (x, y) => space.blocked(x, y, 3) || dWater(x, y) < 14 || ROAD_LIST.some((r) => r.d(x, y) < r.w / 2 + 3),
    density: (x, y) => { const d = Math.hypot(x - SITES.market[0], y - SITES.market[1]); return (d < 70 ? 0 : 0.25 * Math.max(0, 1 - d / 520)) * (ind ? 0.12 : 1); } });
  if (ind) {
    // chimneys on a share of the terraces, lamps along the streets
    const R2 = rng.R;
    for (const r of m.roofs) if (R2() < 0.3) { const c = r.pts.reduce((a, p) => [a[0] + p[0] / r.pts.length, a[1] + p[1] / r.pts.length], [0, 0]); m.props.push({ kind: 'chimney', x: c[0] + 1, y: c[1] - 1, ang: 0 }); }
    for (const r of ROAD_LIST) for (let i = 0; i < r.line.length; i += 6) { const p = r.line[i]; if (Math.hypot(p[0] - SITES.market[0], p[1] - SITES.market[1]) < 380 && !RIVER.inside(p[0], p[1])) m.props.push({ kind: 'lamp', x: p[0] + (i % 12 ? r.w / 2 + 1 : -r.w / 2 - 1), y: p[1], ang: 0, r: 9 }); }
  }
  m.add(bambooThicket([1040, 590], 14, rng, 7));
  return { space, plots };
}
// road distance helpers (attached once so frames and the builder share them)
for (const r of ROAD_LIST) r.d = polylineDistance(r.line);

// --- Land use ------------------------------------------------------------------------
// farmable: open country outside the town, off the water, out of the wood. A ragged
// edge from noise, so fields stop where the land says, not on a circle.
export function farmable(x, y) {
  if (dWater(x, y) < 25 || inReserved(x, y) || forestness(x, y) > 0.2) return false;
  const town = Math.hypot((x - 650) / 300, (y - 560) / 270);
  if (town < 1 + (nz.fbm(x / 220, y / 220) - 0.5) * 0.6) return false;
  // cultivation thins with distance from town and drops out in patches (meadow, scrub, copses)
  const far = Math.hypot(x - 650, y - 560), keep = 1 - Math.max(0, Math.min(1, (far - 1200) / 2600));
  return nz2.fbm(x / 650 + 5, y / 650 - 3) < 0.38 + 0.3 * keep;
}

// Trees as canopy texture for region frames (a crown per jittered cell).
export function worldCanopy(cell, { avoid = () => false } = {}) {
  return makeCanopy(9001, cell, (cx, cy, u) => {
    if (inWater(cx, cy) || avoid(cx, cy)) return null;
    const f = forestness(cx, cy), v = (u * 7919.31) % 1, w = (u * 104729.7) % 1;
    let p = f > 0.5 ? 0.95 : f * 1.2;
    if (dWater(cx, cy) < 60) p += 0.35;
    p += nz2.fbm(cx / 300, cy / 300) > 0.64 ? 0.25 : 0.004;
    if (w > p) return null;
    return f > 0.5 ? { r: cell * (0.8 + 0.2 * v), rgb: mix(canopyColor('forest'), canopyColor('forest2'), v) } : { r: cell * (0.6 + 0.35 * v), rgb: mix(canopyColor('copse'), canopyColor('copse2'), v) };
  });
}
