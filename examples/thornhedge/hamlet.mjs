// ============================================================================
// THORNHEDGE — the hamlet map, 600 x 750 m, 25 m squares (24 x 30).
//   node examples/thornhedge/hamlet.mjs [--draft] [--look grim] [--forms blighted]
// --forms blighted is a worked example of adding a variant in a frame script, without touching
// the world or the engine: after the hamlet is built, it ruins a share of the houses and adds the
// props of a blighted place from the grim symbol set (gibbet, graves, ruined tower, pyre).
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, grassTufts, useLook, lookArg, useSymbols, polyCentroid } from '../../lib/index.mjs';
import { ROAD_LIST, STREAM, STREAM_HW, SITES, CROSS, height, cover, buildHamlet, plantTrees, dWater } from './world.mjs';

const LOOK = await useLook(lookArg());
const FORMS = process.argv.includes('--forms') ? process.argv[process.argv.indexOf('--forms') + 1] : 'hamlet';
if (FORMS === 'blighted' && !LOOK.symbols) await useSymbols('grim');      // its props live in the grim set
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
if (FORMS === 'blighted') {
  // ruin about four houses in ten: roofs gone, rubble where they stood
  const b = makeRng(666);
  for (const r of m.roofs) if (r.tone !== 'shrine' && b.R() < 0.4) {
    r.tone = 'ruin';
    const c = polyCentroid(r.pts);
    for (let k = 0; k < 3; k++) m.props.push({ kind: 'rubble', x: c[0] + b.rnd(-4, 4), y: c[1] + b.rnd(-4, 4), ang: b.rnd(0, 360), r: 1.2 });
  }
  // props are true size; at 25 m squares the small ones are drawn larger (s) so they read
  m.props.push({ kind: 'gibbet', x: CROSS[0] + 9, y: CROSS[1] - 8, ang: 30, s: 2.5 });
  // the graveyard grew past the shrine wall
  for (let i = 0; i < 40; i++) {
    const x = SITES.shrine[0] - 75 + (i % 8) * 5 + b.rnd(-0.8, 0.8), y = SITES.shrine[1] + 26 + Math.floor(i / 8) * 5 + b.rnd(-0.8, 0.8);
    m.props.push({ kind: b.R() < 0.6 ? 'headstone' : 'grave-mound', x, y, ang: b.rnd(-12, 12), s: 2 });
  }
  m.props.push({ kind: 'ruined-tower', x: 505, y: 520, ang: 0, r: 7 }, { kind: 'pyre', x: SITES.green[0] - 12, y: SITES.green[1] + 22, ang: 0, r: 4 }, { kind: 'dead-tree', x: CROSS[0] - 14, y: CROSS[1] + 12, ang: 0, r: 7 });
}
m.add(grassTufts(FRAME, rng, { count: 7000, size: 2.2, mask: (x, y) => dWater(x, y) < 1 }));

m.addLabel('Thornhedge', 470, 140, { size: 26 });
if (FORMS === 'blighted') { m.addLabel('the old watch', 505, 540, { size: 10, italic: true }); m.addLabel('graves', SITES.shrine[0] - 58, SITES.shrine[1] + 62, { size: 10, italic: true }); m.addLabel('gibbet', CROSS[0] + 26, CROSS[1] - 14, { size: 9, italic: true, anchor: 'start' }); }
m.addLabel('shrine', SITES.shrine[0], SITES.shrine[1] + 32, { size: 11 });
m.addLabel("headman's house", SITES.headman[0], SITES.headman[1] - 34, { size: 11 });
m.addLabel('the green', SITES.green[0] - 4, SITES.green[1] + 38, { size: 10, italic: true });
m.addLabel('to the market town', 290, 16, { size: 11, anchor: 'start' });
m.addLabel('Sallow Brook', 120, 585, { size: 12, italic: true });

await finishMap(m, { name: ['thornhedge', LOOK.name !== 'atlas' && LOOK.name, FORMS !== 'hamlet' && FORMS].filter(Boolean).join('-'), frame: FRAME, square: 25, title: 'Thornhedge', subtitle: 'a hedged hamlet', cartouche: 'bl',
  pins: [{ title: 'Shrine', at: SITES.shrine }, { title: "Headman's house", at: SITES.headman }, ...H.gates.map((g, i) => ({ title: `Gate ${i + 1}`, at: g }))] });
console.log(`${H.plots} house plots, ${H.gates.length} gates`);
