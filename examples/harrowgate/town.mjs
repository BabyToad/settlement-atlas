// ============================================================================
// HARROWGATE — example: a walled old town, world and frame in one short file.
// The block generator with a skewed, strongly warped lattice and many fused cells
// gives crooked streets and uneven blocks; the wall is then grown round what was
// built (enclosure), so the town is not a circle and the wall hugs the houses.
// 800 x 640 m, 20 m squares.   node examples/harrowgate/town.mjs [--draft] [--look ...]
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, makeNoise, mix, ground, blob, insidePoly, polyCentroid, polyObb, len, sub, add, mul, norm,
  streetGrid, drawStreets, fillBlocks, approaches, enclosure, lineCrossings, townWall, farmFields, scatterTrees, templeCompound, grassTufts, buildRoads, polylineDistance, useLook, lookArg } from '../../lib/index.mjs';
import oldTown from '../../lib/forms/old-town.mjs';

const LOOK = await useLook(lookArg());
const FRAME = { x: 0, y: 0, w: 800, h: 640 }, C = [400, 320];
const nz = makeNoise(57);
const height = (x, y) => nz.fbm(x / 400, y / 400) * 9 + 5 * Math.exp(-((len(sub([x, y], C)) / 220) ** 2));
const cover = (x, y, h) => mix(ground('meadow'), ground('dry'), Math.max(0, Math.min(1, (h - 4) / 8)));
const AREA = blob({ centre: C, radius: [240, 190], lobes: 4, ragged: 0.22, seed: 8, rotate: 15 });
const G = streetGrid(AREA, { spacing: [46, 36], angle: 23, warp: 0.42, merge: 0.35, seed: 12, street: 5, mainStreet: 8, mainEvery: 3 });

const rng = makeRng(1350);
const m = newMap();
const png = landscapePng(FRAME, 800, 640, { height, cover, relief: 0.9 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="0" y="0" width="800" height="640" preserveAspectRatio="none"/>`);
// the wall: grown round every block, then roads from the four quarters to the nearest main street
const ring = enclosure(G.blocks.flat(), { pad: 9, wobble: 8, hug: 0.25, seed: 3 });
const inWall = insidePoly(ring);
const roads = approaches(G, [[400, -40], [860, 330], [380, 690], [-60, 300]], 8);
const gates = roads.flatMap((r) => lineCrossings(r.line, ring));
farmFields(m, FRAME, rng, { where: (x, y) => !inWall(x, y) && !roads.some((r) => polylineDistance(r.line)(x, y) < 10) && len(sub([x, y], C)) > 300, block: [110, 80], strip: [12, 22], kinds: ['bed', 'bed2', 'stubble', 'fallow'] });
for (const r of roads) m.addRoad(r.line, r.w);
drawStreets(m, G);
// the church on the biggest block near the middle, the market beside it
const byDist = [...G.blocks].sort((a, b) => len(sub(polyCentroid(a), C)) - len(sub(polyCentroid(b), C)));
const church = byDist.slice(0, 4).reduce((b, k) => (polyObb(k).w * polyObb(k).h > polyObb(b).w * polyObb(b).h ? k : b));
const market = byDist.find((b) => b !== church);
m.add(templeCompound(church, polyObb(church), rng));
m.floors.push({ pts: market, kind: 'plaza' });
const mc = polyCentroid(market); m.props.push({ kind: 'well', x: mc[0], y: mc[1], ang: 0, s: 1.5 });
fillBlocks(m, G.blocks.filter((b) => b !== church && b !== market), rng, oldTown);
m.add(townWall(ring, { gates, thick: 3, towerEvery: 50 }));
scatterTrees(m, FRAME, rng, { tries: 2500, radius: [3, 6], density: (x, y) => (inWall(x, y) ? 0 : 0.05 + (nz.fbm(x / 120, y / 120) > 0.6 ? 0.4 : 0)), blocked: (x, y) => roads.some((r) => polylineDistance(r.line)(x, y) < 6) || len(sub([x, y], C)) < 270 });
m.add(grassTufts(FRAME, rng, { count: 4000, mask: (x, y) => inWall(x, y) }));
m.addLabel('Harrowgate', 640, 60, { size: 26 });
m.addLabel('market', mc[0], mc[1] - 14, { size: 9 });
await finishMap(m, { name: `harrowgate${LOOK.name === 'atlas' ? '' : '-' + LOOK.name}`, frame: FRAME, square: 20, title: 'Harrowgate', subtitle: 'a walled town' });
