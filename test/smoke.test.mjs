// Smoke test: every generator runs, finishMap writes every file, the audit catches
// planted mistakes, and both extra modes render. Small frames, --draft, ~20 s.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import * as A from '../lib/index.mjs';

const OUT = 'out/_smoke';
const F = { x: 0, y: 0, w: 400, h: 300 };
const rng = () => A.makeRng(7);

test('every generator composes into one map without throwing', async () => {
  const m = A.newMap(), r = rng();
  const R = A.river({ centre: [[-50, 60], [200, 40], [450, 70]], width: 30, seed: 2 });
  const L = A.lake({ centre: [330, 230], radius: [40, 25], seed: 3 });
  A.drawRiver(m, R, r); A.drawLake(m, L, r);
  const roads = A.buildRoads([{ id: 'a', w: 6, pts: [[-20, 160], [200, 150], [420, 170]] }, { id: 'b', w: 4, branch: { from: 'a', at: [200, 150] }, pts: [[210, 220], [220, 320]] }]);
  for (const x of roads.values()) m.addRoad(x.line, x.w);
  const space = A.makeSpace().addTest((x, y) => R.inside(x, y) || L.inside(x, y));
  const n = A.streetFrontage(m, roads.get('a'), 1, r, { space, core: (x) => x < 120, roadsAvoid: [...roads.values()] });
  assert.ok(n > 3, 'houses placed');
  const sq = A.orientedRect([90, 230], [1, 0], [0, 1], 30, 20);
  for (const f of [A.templeCompound, A.marketSquare, A.granaryYard, A.gardenMansion]) m.add(f(sq, A.polyObb(sq), r));
  m.add(A.shackInfill(A.orientedRect([300, 110], [1, 0], [0, 1], 20, 12), r));
  m.add(A.housePlot([150, 260], 10, 9, 7, r)); m.add(A.bambooThicket([380, 120], 8, r));
  m.add(A.dressCanal(R.centre, 15, r)); m.add(A.stiltWaterfront(R.right, (p) => R.inside(...p), r));
  m.add(A.periUrbanFringe([[20, 200], [380, 200]], () => [0, 1], r, { cremation: true }));
  m.add(A.rampartRemnant([[20, 280], [380, 280]], r, { gates: [[200, 280]] }));
  m.add(A.avenueTrees(roads.get('a').line, r)); m.add(A.grassTufts(F, r, { count: 200 }));
  const ring = A.enclosure(space.plots().flat(), { pad: 8 });
  m.add(A.townWall(ring, { gates: A.lineCrossings(roads.get('a').line, ring) }));
  m.add(A.hedgeWall(ring, { kind: 'palisade' }));
  A.farmFields(m, F, r, { where: (x, y) => y > 250 && !space.blocked(x, y) });
  m.ground.push(A.drownedPaddies(A.orientedRect([60, 30], [1, 0], [0, 1], 50, 25), r, { state: () => 'reeds' }), A.marshSymbols(F, r, { count: 50, where: () => true }), A.fishTraps([[100, 60, 0]]));
  A.scatterTrees(m, F, r, { tries: 200, density: () => 0.2 });
  const b = A.blob({ centre: [200, 150], radius: [60, 40], seed: 5 });
  assert.ok(b.length > 20 && b.every((p) => Math.hypot(p[0] - 200, p[1] - 150) > 15), 'blob is a ring round its centre');
  m.floors.push({ pts: b, kind: 'scrub' });
  m.props.push({ kind: 'waterwheel', x: 120, y: 60, ang: 90 });
  const png = A.landscapePng(F, 200, 150, { height: (x, y) => x / 50, cover: () => [200, 200, 160], canopy: A.makeCanopy(1, 10, (x, y, u) => (u < 0.2 ? { r: 6, rgb: [90, 120, 70] } : null)) });
  m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="0" y="0" width="400" height="300"/>`);
  for (const mode of ['atlas', 'ink', 'flat']) {
    const res = await A.finishMap(m, { name: `smoke-${mode}`, outDir: OUT, frame: F, square: 20, title: 'Smoke', mode, draft: true, pins: [{ title: 'x', at: [10, 10] }] });
    assert.ok(existsSync(`${OUT}/smoke-${mode}-sheet.png`));
    assert.equal(res.squares[0], 20);
    // no unknown vocabulary from the library itself
    assert.ok(!res.report.warnings.some((w) => w.startsWith('unknown')), res.report.warnings.join('\n'));
  }
});

test('audit flags planted mistakes', async () => {
  const m = A.newMap();
  m.addWaterTest((x, y) => x < 50);
  m.addRoad([[0, 150], [400, 150]], 8);
  m.roofs.push({ pts: A.orientedRect([20, 20], [1, 0], [0, 1], 4, 3), tone: 'roofA' });          // in water
  m.roofs.push({ pts: A.orientedRect([200, 150], [1, 0], [0, 1], 4, 3), tone: 'roofA' });        // on the road
  m.roofs.push({ pts: A.orientedRect([300, 60], [1, 0], [0, 1], 5, 4), tone: 'nope' });          // unknown tone, overlapping
  m.roofs.push({ pts: A.orientedRect([303, 62], [1, 0], [0, 1], 5, 4), tone: 'roofA' });
  m.floors.push({ pts: A.orientedRect([100, 250], [1, 0], [0, 1], 5, 5), kind: 'lava' });
  m.addLabel('far off the edge', 395, 100, { size: 20 });
  const { report } = await A.finishMap(m, { name: 'smoke-audit', outDir: OUT, frame: { x: 0, y: 0, w: 410, h: 300 }, square: 20, draft: true });
  const w = report.warnings.join('\n');
  for (const s of ['in water', 'on a road', 'overlap', "roof tone 'nope'", "floor kind 'lava'", 'runs off the sheet', 'whole multiples']) assert.ok(w.includes(s), `missing warning: ${s}\n${w}`);
});

test('feet squares and uvtt', async () => {
  const m = A.newMap();
  m.roofs.push({ pts: A.orientedRect([10, 10], [1, 0], [0, 1], 3, 2), tone: 'ruin' });
  const frame = { x: 0, y: 0, w: 20 * 5 * A.FEET, h: 14 * 5 * A.FEET };
  const res = await A.finishMap(m, { name: 'smoke-feet', outDir: OUT, frame, squareFeet: 5, draft: false });
  assert.deepEqual(res.squares.map((v) => Math.round(v)), [20, 14]);
  const uv = JSON.parse(readFileSync(`${OUT}/smoke-feet.uvtt`, 'utf8'));
  assert.equal(uv.resolution.pixels_per_grid, 70);
  assert.equal(uv.resolution.map_size.x, 20);
  rmSync(OUT, { recursive: true, force: true });
});

test('renderer survives clipped content outside the view (resvg would panic)', async () => {
  const { renderSvg } = await import('../lib/raster.mjs');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80"><clipPath id="c"><path d="M300 200L360 200L360 260Z"/></clipPath><g clip-path="url(#c)"><rect width="80" height="80"/></g></svg>`;
  assert.equal(renderSvg(svg, 100).width, 100);
});
