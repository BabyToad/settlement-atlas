// ============================================================================
// GLOAMWATER — the canal district: 700 x 500 m, 10 m squares (70 x 50).
//   node examples/gloamwater/district.mjs [--draft] [--look soot]
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, drawRiver, useLook, lookArg } from '../../lib/index.mjs';
import { RIVER, height, cover, build } from './world.mjs';

const LOOK = await useLook(process.argv.includes('--look') ? lookArg() : 'soot');
const FRAME = { x: 0, y: 0, w: 700, h: 500 };
const rng = makeRng(1871);
const m = newMap();
const png = landscapePng(FRAME, 700, 500, { height, cover, relief: 0.6 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="0" y="0" width="700" height="500" preserveAspectRatio="none"/>`);
drawRiver(m, RIVER, rng);
const B = build(m, rng);
m.addLabel('GLOAMWATER', 520, 60, { size: 26 });
m.addLabel('Coalgate Market', 330, 168, { size: 9 });
m.addLabel('Harrow Mill', 560, 86, { size: 9 });
m.addLabel('the Sallow', 420, 485, { size: 16, italic: true });
m.addLabel('Tallow Docks', 560, 405, { size: 10, italic: true });
await finishMap(m, { name: `gloamwater-district${LOOK.name === 'soot' ? '' : '-' + LOOK.name}`, frame: FRAME, square: 10, title: 'Gloamwater', subtitle: 'the canal district' });
console.log(`${B.fill.roofs} buildings in ${B.fill.lots.length} lots`);
