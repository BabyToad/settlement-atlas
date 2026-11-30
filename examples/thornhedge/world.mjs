// ============================================================================
// THORNHEDGE — example world: a street hamlet of about 80 people at a crossroads
// in open grazing country, inside a living thorn hedge. One world in metres
// (x east, y south). Frame: hamlet.mjs (25 m squares).
// Shows: burgage plots placed along roads, an enclosure grown round the built
// area, gates found where roads cross it, a pond, a shrine and a headman's house.
// ============================================================================
import { norm, orientedRect, polyObb, buildRoads, makeNoise, polylineDistance, mix, meanderLine, sampleSplineCentripetal,
  ground, lake, makeSpace, streetFrontage, enclosure, lineCrossings, hedgeWall, templeCompound, gardenMansion, bambooThicket, scatterTrees } from '../../lib/index.mjs';

export const CROSS = [300, 330];
export const ROADS = buildRoads([
  { id: 'north', w: 6, pts: [[280, -300], [292, 120], CROSS, [318, 560], [330, 1100]] },
  { id: 'west', w: 5, branch: { from: 'north', at: CROSS }, pts: [[180, 345], [40, 372], [-400, 420]] },
  { id: 'east', w: 4, branch: { from: 'north', at: [301, 345] }, pts: [[420, 360], [560, 340], [900, 300]] },
], { segs: 6 });
export const ROAD_LIST = [...ROADS.values()];
for (const r of ROAD_LIST) r.d = polylineDistance(r.line);

// a stream along the south, and the village pond
const nz = makeNoise(303);
export const STREAM = meanderLine(sampleSplineCentripetal([[-400, 640], [100, 600], [320, 612], [700, 650], [1100, 600]], 8), { step: 5, wave: 120, amp: (s, p) => 9 * Math.min(1, Math.abs(p[0] - 320) / 40) });
export const STREAM_HW = 2.5;
const dStream = polylineDistance(STREAM);
export const POND = lake({ centre: [360, 300], radius: [20, 14], rotate: 20, seed: 4 });
export const dWater = (x, y) => Math.min(Math.max(0, dStream(x, y) - STREAM_HW), POND.dist(x, y));

export const SITES = { shrine: [220, 450], headman: [395, 240], green: [360, 300], bridge: [320, 612] };
export const RESERVED = {
  shrine: orientedRect(SITES.shrine, norm([1, 0.08]), norm([-0.08, 1]), 24, 18),
  headman: orientedRect(SITES.headman, norm([1, -0.05]), norm([0.05, 1]), 30, 26),
  green: orientedRect(SITES.green, [1, 0], [0, 1], 34, 26),
};

export function height(x, y) { return nz.fbm(x / 500, y / 500) * 10 - 4 * Math.exp(-((dStream(x, y) / 80) ** 2)); }
export function cover(x, y, h) {
  // ground types, painted by the current look (lib/look.mjs)
  const base = mix(ground('meadow'), ground('lush'), nz.fbm(x / 160 + 3, y / 160));
  return dWater(x, y) < 25 ? mix(ground('wet'), base, dWater(x, y) / 25) : mix(base, ground('dry'), Math.max(0, Math.min(1, (h - 3) / 6)));
}

export function buildHamlet(m, rng) {
  const space = makeSpace();
  for (const p of Object.values(RESERVED)) space.reserve(p);
  space.addTest((x, y) => dWater(x, y) < 6);
  m.add(templeCompound(RESERVED.shrine, polyObb(RESERVED.shrine), rng));
  m.add(gardenMansion(RESERVED.headman, polyObb(RESERVED.headman), rng));
  m.floors.push({ pts: RESERVED.green, kind: 'garden-plot' }, { pts: POND.poly, kind: 'pond' });   // the pond sits on the green
  m.addWaterTest(POND.inside);

  // houses: long plots near the crossroads only (from/to = metres along each road)
  const window = (x, y) => Math.hypot(x - CROSS[0], y - CROSS[1]) < 190;
  let plots = 0;
  for (const [id, side] of [['north', 1], ['north', -1], ['west', 1], ['west', -1], ['east', 1], ['east', -1]])
    plots += streetFrontage(m, ROADS.get(id), side, rng, { space, roadsAvoid: ROAD_LIST, ok: window, fill: 0.85, frontage: [13, 17], depth: [40, 62] });
  for (const r of m.roofs) space.reserve(r.pts);

  // the hedge: wrap every plot and compound, then let it wander; gates where the roads pass
  const corners = space.plots().flat();
  const ring = enclosure(corners, { pad: 10, wobble: 16, seed: 9 });
  const gates = ROAD_LIST.flatMap((r) => lineCrossings(r.line, ring));
  m.add(hedgeWall(ring, { gates, gateGap: 8, hw: 3.2, kind: 'thorn', tick: 2.6 }));
  m.add(bambooThicket([gates[0][0] - 14, gates[0][1] + 6], 7, rng, 5));
  return { space, plots, ring, gates };
}

// copses and hedgerow trees outside, a few fruit trees inside
export function plantTrees(m, frame, rng, H) {
  const inRing = (x, y) => { let c = false; const p = H.ring; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  return scatterTrees(m, frame, rng, { tries: 5000, radius: [2.8, 6],
    blocked: (x, y) => dWater(x, y) < 3 || H.space.blocked(x, y, 2) || ROAD_LIST.some((r) => r.d(x, y) < r.w / 2 + 3),
    density: (x, y) => (inRing(x, y) ? 0.03 : nz.fbm(x / 120 + 8, y / 120) > 0.6 ? 0.5 : 0.02 + (dWater(x, y) < 20 ? 0.25 : 0)) });
}
