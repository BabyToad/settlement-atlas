// ============================================================================
// The main map of this place: a frame onto world.mjs.
//   node maps/__NAME__/map.mjs --draft      (fast: preview, contact sheet, audit)
//   node maps/__NAME__/map.mjs --draft --look grim   (any look in lib/looks/)
//   node maps/__NAME__/map.mjs              (also full JPG + Roll20 .uvtt)
// Then look at out/__NAME__/__NAME__-sheet.png and read the WARN lines.
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, grassTufts, useLook, lookArg } from '../../lib/index.mjs';
import { STREAM, STREAM_HW, ROAD_LIST, SITES, height, cover, build, plantTrees, dWater } from './world.mjs';

// the look first: ground colours are read while the terrain renders.  --look <name> (lib/looks/)
await useLook(lookArg());
const TITLE = __TITLE_JSON__;                      // the place's name, as shown on the map
const FRAME = { x: 0, y: 0, w: 700, h: 600 };     // metres; whole multiples of the square
const rng = makeRng(1);                            // change the seed for a different arrangement
const m = newMap();

const png = landscapePng(FRAME, FRAME.w, FRAME.h, { height, cover, relief: 0.9 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="${FRAME.x}" y="${FRAME.y}" width="${FRAME.w}" height="${FRAME.h}" preserveAspectRatio="none"/>`);
m.addWater(STREAM, STREAM_HW, { marsh: 4 });
const B = build(m, rng);
for (const r of ROAD_LIST) m.addRoad(r.line, r.w);
m.addBridge([SITES.bridge[0] - 1, SITES.bridge[1] - 8], [SITES.bridge[0] + 1, SITES.bridge[1] + 8], 5);
plantTrees(m, FRAME, rng, B);
m.add(grassTufts(FRAME, rng, { count: 5000, size: 2.2, mask: (x, y) => dWater(x, y) < 1 }));

m.addLabel(TITLE, 560, 120, { size: 26 });
m.addLabel('shrine', SITES.shrine[0], SITES.shrine[1] - 26, { size: 11 });

await finishMap(m, { name: '__NAME__', frame: FRAME, square: 25, title: TITLE, subtitle: '', pins: [{ title: 'Shrine', at: SITES.shrine, notes: '' }] });
