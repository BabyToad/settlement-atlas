// ============================================================================
// FAIRVIEW — example: a modern grid town, world and frame in one short file.
// The same block generator as the canal city (lib/fabric/blocks.mjs) with other
// numbers: wide straight streets, a downtown of flat-roofed perimeter blocks,
// suburbs of detached houses with gardens, a park. 1 x 0.8 km, 20 m squares.
//   node examples/fairview/town.mjs [--draft] [--look survey]
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, makeNoise, mix, ground, blob, insidePoly, polyCentroid, len, sub, streetGrid, drawStreets, fillBlocks, approaches, farmFields, scatterTrees, useLook, lookArg } from '../../lib/index.mjs';
import downtown from '../../lib/forms/downtown.mjs';
import suburb from '../../lib/forms/suburb.mjs';

const LOOK = await useLook(process.argv.includes('--look') ? lookArg() : 'survey');
const FRAME = { x: 0, y: 0, w: 1000, h: 800 }, C = [500, 400];
const nz = makeNoise(31);
const height = (x, y) => nz.fbm(x / 500, y / 500) * 6;
const cover = (x, y) => mix(ground('meadow'), ground('lush'), nz.fbm(x / 200, y / 200));
const AREA = blob({ centre: C, radius: [450, 340], lobes: 3, ragged: 0.15, seed: 3 });
const G = streetGrid(AREA, { spacing: [100, 80], angle: 0, warp: 0.03, merge: 0.12, seed: 4, street: 9, mainStreet: 14, mainEvery: 3 });

const rng = makeRng(1999);
const m = newMap();
const png = landscapePng(FRAME, 1000, 800, { height, cover, relief: 0.5 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="0" y="0" width="1000" height="800" preserveAspectRatio="none"/>`);
const inTown = insidePoly(AREA);
farmFields(m, FRAME, rng, { where: (x, y) => !inTown(x, y) && len(sub([x, y], C)) > 420, block: [160, 120], strip: [40, 60], kinds: ['bed', 'bed2', 'stubble', 'fallow'] });
for (const r of approaches(G, [[500, -40], [1040, 420], [480, 840], [-40, 380]], 14)) m.addRoad(r.line, r.w);
drawStreets(m, G);
// a park on one block, downtown in the middle, suburbs round it
const park = G.blocks.reduce((b, k) => (len(sub(polyCentroid(k), [700, 260])) < len(sub(polyCentroid(b), [700, 260])) ? k : b));
m.floors.push({ pts: park, kind: 'garden' });
scatterTrees(m, FRAME, rng, { tries: 4000, radius: [3, 5], density: (x, y) => (insidePoly(park)(x, y) ? 0.5 : 0), blocked: () => false });
const core = G.blocks.filter((b) => b !== park && len(sub(polyCentroid(b), C)) < 200);
fillBlocks(m, core, rng, downtown);
fillBlocks(m, G.blocks.filter((b) => b !== park && !core.includes(b)), rng, suburb);
m.addLabel('FAIRVIEW', 500, 40, { size: 30 });
m.addLabel('Lincoln Park', 700, 262, { size: 11, italic: true });
m.addLabel('downtown', 500, 404, { size: 12 });
await finishMap(m, { name: `fairview${LOOK.name === 'survey' ? '' : '-' + LOOK.name}`, frame: FRAME, square: 20, title: 'Fairview', subtitle: 'a grid town' });
