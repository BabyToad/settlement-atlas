// ============================================================================
// WILLOW FORD — the valley: 6 x 4.5 km around the town, 250 m squares (24 x 18),
// drawn from the same world. Region scale: woods are canopy painted into the
// terrain raster (worldCanopy), fields are big blocks, the town is its true-size
// buildings (they read as texture), labels are large.
//   node examples/willow-ford/valley.mjs [--draft]   (~30 s: the canopy pass is per pixel)
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, contours, drawRiver, farmFields } from '../../lib/index.mjs';
import { RIVER, BROOK, BROOK_HW, MILL, ROAD_LIST, SITES, BRIDGE_E, BRIDGE_W, BRIDGE_Y, height, cover, buildTown, farmable, worldCanopy } from './world.mjs';

const FRAME = { x: -2400, y: -1800, w: 6000, h: 4500 };
const rng = makeRng(5150);
const m = newMap();

const T = buildTown(m, makeRng(5150));            // same seed as the town map: the same town
const roadNear = (x, y, pad) => ROAD_LIST.some((r) => r.d(x, y) < r.w / 2 + pad);
const canopy = worldCanopy(14, { avoid: (x, y) => roadNear(x, y, 6) || T.space.blocked(x, y, 4) });
const png = landscapePng(FRAME, 3000, 2250, { height, cover, relief: 1, canopy, step: 2 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="${FRAME.x}" y="${FRAME.y}" width="${FRAME.w}" height="${FRAME.h}" preserveAspectRatio="none"/>`);
const c = contours(FRAME, height, { cell: 40, interval: 4, index: 5, mask: (x, y) => RIVER.inside(x, y) });
m.ground.push(`<path class="contour" d="${c.minor}" style="stroke-width:3"/><path class="contour-major" d="${c.major}" style="stroke-width:5"/>`);
drawRiver(m, RIVER, rng);
m.addWater(BROOK, BROOK_HW * 2, { marsh: 10 });     // drawn wider than true so it reads at this scale
farmFields(m, FRAME, rng, { where: (x, y) => farmable(x, y) && !T.space.blocked(x, y, 10) && !roadNear(x, y, 8), block: [300, 220], strip: [30, 55], fallow: 0.2 });
m.overlay.push('<style>.field-ditch{stroke-width:3}</style>');
for (const r of ROAD_LIST) m.addRoad(r.line, Math.max(r.w * 1.6, 9));
m.addBridge([BRIDGE_W[0] - 14, BRIDGE_Y + 1], [BRIDGE_E[0] + 14, BRIDGE_Y], 14, true);

const L = (t, x, y, o = {}) => m.addLabel(t, x, y, { size: 70, ...o });
L('Willow Ford', SITES.market[0] + 420, SITES.market[1] + 260, { size: 130 });
L('the river', -40, -900, { size: 110, italic: true, rotate: 80 });
L('mill brook', 2300, 1150, { italic: true });
L('the Old Wood', 2700, -1100, { size: 110, italic: true });
L('to the hills', 3560, 640, { anchor: 'end' });
L('north road', 760, -1720);

await finishMap(m, { name: 'willow-ford-valley', frame: FRAME, square: 250, pxPerSquare: 200, title: 'The Willow Valley', subtitle: 'around Willow Ford',
  legend: [{ label: 'fields', swatch: '<rect width="24" height="10" class="floor-paddy"/>' }, { label: 'contour (4 m)', swatch: '<path d="M0 5H24" class="contour"/>' }] });
