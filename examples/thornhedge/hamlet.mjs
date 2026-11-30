// ============================================================================
// THORNHEDGE — the hamlet map, 600 x 750 m, 25 m squares (24 x 30).
//   node examples/thornhedge/hamlet.mjs [--draft]
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, grassTufts } from '../../lib/index.mjs';
import { ROAD_LIST, STREAM, STREAM_HW, SITES, height, cover, buildHamlet, plantTrees, dWater } from './world.mjs';

const FRAME = { x: 0, y: 0, w: 600, h: 750 };
const rng = makeRng(2024);
const m = newMap();
const png = landscapePng(FRAME, 720, 900, { height, cover, relief: 0.9 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="0" y="0" width="${FRAME.w}" height="${FRAME.h}" preserveAspectRatio="none"/>`);
m.addWater(STREAM, STREAM_HW, { marsh: 5 });
const H = buildHamlet(m, rng);
for (const r of ROAD_LIST) m.addRoad(r.line, r.w);
m.addBridge([SITES.bridge[0] - 1, SITES.bridge[1] - 9], [SITES.bridge[0] + 1, SITES.bridge[1] + 9], 5);
plantTrees(m, FRAME, rng, H);
m.add(grassTufts(FRAME, rng, { count: 7000, size: 2.2, mask: (x, y) => dWater(x, y) < 1 }));

m.addLabel('Thornhedge', 470, 140, { size: 26 });
m.addLabel('shrine', SITES.shrine[0], SITES.shrine[1] + 32, { size: 11 });
m.addLabel("headman's house", SITES.headman[0], SITES.headman[1] - 34, { size: 11 });
m.addLabel('the green', SITES.green[0] - 4, SITES.green[1] + 38, { size: 10, italic: true });
m.addLabel('to the market town', 290, 16, { size: 11, anchor: 'start' });
m.addLabel('Sallow Brook', 120, 585, { size: 12, italic: true });

await finishMap(m, { name: 'thornhedge', frame: FRAME, square: 25, title: 'Thornhedge', subtitle: 'a hedged hamlet', cartouche: 'bl',
  pins: [{ title: 'Shrine', at: SITES.shrine }, { title: "Headman's house", at: SITES.headman }, ...H.gates.map((g, i) => ({ title: `Gate ${i + 1}`, at: g }))] });
console.log(`${H.plots} house plots, ${H.gates.length} gates`);
