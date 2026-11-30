// ============================================================================
// WILLOW FORD — the town map, drawn from world.mjs.
//   node examples/willow-ford/town.mjs [--draft]
// 1.2 x 1.0 km, 20 m squares (60 x 50), north up. A frame script only decides what
// this view shows and how: frame, ground raster, which layers, labels, legend, pins.
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, contours, drawRiver, farmFields, grassTufts, scatterTrees, useLook, lookArg } from '../../lib/index.mjs';

// paint first: ground colours are sampled while the terrain raster is made.  --look grim|soot|survey
const LOOK = await useLook(lookArg());
// forms: what is built (river market town, or --forms industrial terraces); see buildTown
const FORMS = process.argv.includes('--forms') ? process.argv[process.argv.indexOf('--forms') + 1] : 'river';
import { RIVER, BROOK, BROOK_HW, MILL, ROADS, ROAD_LIST, SITES, BRIDGE_E, BRIDGE_W, BRIDGE_Y, height, cover, buildTown, farmable, dWater, inReserved } from './world.mjs';

const FRAME = { x: 0, y: 0, w: 1200, h: 1000 };
const rng = makeRng(5150);
const { R } = rng;
const m = newMap();

// ground: terrain raster (1 px per metre is plenty under the vector symbols) and 2 m contours
const png = landscapePng(FRAME, 1200, 1000, { height, cover, relief: 0.9, step: 2 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="${FRAME.x}" y="${FRAME.y}" width="${FRAME.w}" height="${FRAME.h}" preserveAspectRatio="none"/>`);
const c = contours(FRAME, height, { cell: 10, interval: 2, index: 5, mask: (x, y) => RIVER.inside(x, y) });
m.ground.push(`<path class="contour" d="${c.minor}" style="stroke-width:.8"/>`);

// water, then the town (which needs the water registered), then roads and the bridge
drawRiver(m, RIVER, rng, { flowSkip: [{ at: [262, BRIDGE_Y], r: 40 }] });
m.addWater(BROOK, BROOK_HW, { marsh: 6 });
const T = buildTown(m, rng, { forms: FORMS });
for (const r of ROAD_LIST) m.addRoad(r.line, r.w);
m.addBridge([BRIDGE_W[0] - 14, BRIDGE_Y + 1], [BRIDGE_E[0] + 14, BRIDGE_Y], 9, true);
m.addBridge([MILL[0], MILL[1] - 9], [MILL[0], MILL[1] + 9], 4);

// fields outside town, clear of plots and roads; grass and field-edge trees
const nearPlot = (x, y) => T.space.blocked(x, y, 6);
const roadNear = (x, y, pad) => ROAD_LIST.some((r) => r.d(x, y) < r.w / 2 + pad);
if (FORMS !== 'industrial') farmFields(m, FRAME, rng, { where: (x, y) => farmable(x, y) && !nearPlot(x, y) && !roadNear(x, y, 4), block: [110, 80], strip: [12, 22] });
m.overlay.push('<style>.field-ditch{stroke-width:1.2}</style>');
m.add(grassTufts(FRAME, rng, { count: 9000, size: 2.4, mask: (x, y) => dWater(x, y) < 2 || (!farmable(x, y) && R() < 0.5) }));
scatterTrees(m, FRAME, rng, { tries: 2600, radius: [3, 6.5],
  blocked: (x, y) => dWater(x, y) < 3 || inReserved(x, y) || nearPlot(x, y) || roadNear(x, y, 3),
  density: (x, y) => (0.012 + (dWater(x, y) < 30 ? 0.14 : 0)) * (FORMS === 'industrial' ? 0.3 : 1) });

// labels: sizes in metres; a 1.2 km frame reads well at 12-18, the town name bigger
const L = (t, x, y, o = {}) => m.addLabel(t, x, y, { size: 15, ...o });
L('WILLOW FORD', 830, 700, { size: 44 });
L('the river', 150, 360, { size: 24, italic: true, rotate: 82 });
L('market', SITES.market[0], SITES.market[1] + 4);
L('the Ferryman inn', SITES.inn[0], SITES.inn[1] - 22, { size: 12 });
L('temple', SITES.temple[0], SITES.temple[1] - 40);
L('granary', SITES.granary[0], SITES.granary[1] + 36, { size: 12 });
L('wharf', SITES.wharf[0] + 76, SITES.wharf[1] + 4, { size: 13 });
L('manor', SITES.manor[0], SITES.manor[1] - 50);
L('mill', MILL[0] + 30, MILL[1] - 30, { size: 12 });
L('mill brook', 1080, 1065 - 90, { size: 13, italic: true });
L('stone bridge', 255, BRIDGE_Y - 16, { size: 12, italic: true });
L('to the hill road', 1190, 590, { size: 12, anchor: 'end' });
L('north road', 520, 18, { size: 12 });

await finishMap(m, {
  name: ['willow-ford-town', LOOK.name !== 'atlas' && LOOK.name, FORMS !== 'river' && FORMS].filter(Boolean).join('-'), frame: FRAME, square: 20, title: 'Willow Ford', subtitle: 'a river town',
  legend: [
    { label: 'fields', swatch: '<rect width="24" height="10" class="floor-paddy"/>' },
    { label: 'contour (2 m)', swatch: '<path d="M0 5H24" class="contour"/>' },
  ],
  pins: [
    { title: 'Market', at: SITES.market, notes: 'Market square with a well and stall rows.' },
    { title: 'Stone Bridge', at: [(BRIDGE_E[0] + BRIDGE_W[0]) / 2, BRIDGE_Y], notes: 'The only crossing for a day upstream or down.' },
    { title: 'Temple', at: SITES.temple, notes: 'On the knoll above the market.' },
    { title: 'Mill', at: MILL, notes: 'Watermill on the brook.' },
  ],
});
