// ============================================================================
// World module of this place. Geography and buildings live here ONCE, in metres
// (x east, y south). Frame scripts (map.mjs, and any more you add: a battle map of
// one corner, a region around it) draw views of it, so they always agree.
// Order: water -> sites -> roads -> terrain -> reserved areas -> builder -> land use.
// Replace this starter (a small crossroads hamlet by a stream) with your place.
// ============================================================================
import { norm, orientedRect, polyObb, meanderLine, sampleSplineCentripetal, buildRoads, makeNoise, polylineDistance, mix, ground,
  makeSpace, streetFrontage, scatterTrees, templeCompound } from '../../lib/index.mjs';

// --- Water: a stream (half width 2.5 m) ---------------------------------------------
export const STREAM = meanderLine(sampleSplineCentripetal([[-200, 520], [200, 470], [500, 500], [900, 440]], 8), { step: 5, wave: 140, amp: () => 10 });
export const STREAM_HW = 2.5;
const dStream = polylineDistance(STREAM);
export const dWater = (x, y) => Math.max(0, dStream(x, y) - STREAM_HW);

// --- Sites and roads ------------------------------------------------------------------
export const CROSS = [350, 300];
export const SITES = { shrine: [270, 230], bridge: [362, 482] };
export const ROADS = buildRoads([
  { id: 'main', w: 6, pts: [[330, -200], [340, 100], CROSS, [362, 482], [380, 900]] },
  { id: 'side', w: 4, branch: { from: 'main', at: CROSS }, pts: [[500, 310], [700, 280], [1000, 300]] },
], { segs: 6 });
export const ROAD_LIST = [...ROADS.values()];
for (const r of ROAD_LIST) r.d = polylineDistance(r.line);

// --- Terrain: height in metres, ground colour per point --------------------------------------
const nz = makeNoise(1234);
export function height(x, y) { return nz.fbm(x / 400, y / 400) * 8 - 3 * Math.exp(-((dStream(x, y) / 60) ** 2)); }
// ground types are painted by the current look (lib/looks/*.mjs): name them, don't hard-code RGB
export function cover(x, y, h) {
  const c = mix(ground('meadow'), ground('dry'), Math.max(0, Math.min(1, h / 6)));
  return dWater(x, y) < 20 ? mix(ground('lush'), c, dWater(x, y) / 20) : c;
}

// --- Reserved areas and the builder ----------------------------------------------------------
export const RESERVED = { shrine: orientedRect(SITES.shrine, norm([1, 0.1]), norm([-0.1, 1]), 22, 16) };

export function build(m, rng) {
  const space = makeSpace();
  for (const p of Object.values(RESERVED)) space.reserve(p);
  space.addTest((x, y) => dWater(x, y) < 8);
  m.add(templeCompound(RESERVED.shrine, polyObb(RESERVED.shrine), rng));
  const near = (x, y) => Math.hypot(x - CROSS[0], y - CROSS[1]) < 170;
  for (const [id, side] of [['main', 1], ['main', -1], ['side', 1], ['side', -1]])
    streetFrontage(m, ROADS.get(id), side, rng, { space, roadsAvoid: ROAD_LIST, ok: near, frontage: [12, 16], depth: [36, 52] });
  for (const r of m.roofs) space.reserve(r.pts);         // trees and fields keep off buildings
  return { space };
}

export function plantTrees(m, frame, rng, B) {
  scatterTrees(m, frame, rng, { tries: 3000, radius: [3, 6],
    blocked: (x, y) => dWater(x, y) < 3 || B.space.blocked(x, y, 2) || ROAD_LIST.some((r) => r.d(x, y) < r.w / 2 + 3),
    density: (x, y) => (nz.fbm(x / 120 + 5, y / 120) > 0.6 ? 0.45 : 0.03) + (dWater(x, y) < 25 ? 0.2 : 0) });
}
