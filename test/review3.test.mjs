// Review round 3: each test pins a fixed fault (symlinked extensions, concave overlaps, thin
// exclusion strips, sheds in tapered blocks, look + symbols switching together, one-colour
// palettes, scaffolded names that collide with template imports).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import * as A from '../lib/index.mjs';
import { auditMap } from '../lib/audit.mjs';
import { look } from '../lib/look.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const atlas = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'bin', 'atlas.mjs'), ...a], { encoding: 'utf8' });

// File symlinks need Developer Mode or admin on Windows; the test skips where they cannot be made.
const canLink = (() => { const d = mkdtempSync(path.join(os.tmpdir(), 'atlas-ln-')); try { writeFileSync(path.join(d, 'a'), ''); symlinkSync(path.join(d, 'a'), path.join(d, 'b'), 'file'); return true; } catch { return false; } finally { rmSync(d, { recursive: true, force: true }); } })();
test('an extension that is a symlink to a file outside its folder is refused', { skip: !canLink && 'cannot create file symlinks here' }, async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'atlas-sym-')), name = `zz-link-${process.pid}`, link = path.join(ROOT, 'lib', 'looks', `${name}.mjs`);
  writeFileSync(path.join(tmp, 'evil.mjs'), 'globalThis.__atlasEvil3 = true; export default { name: "evil" };');
  try {
    symlinkSync(path.join(tmp, 'evil.mjs'), link, 'file');
    await assert.rejects(A.useLook(name), /outside/);
    assert.equal(globalThis.__atlasEvil3, undefined, 'a module outside lib/looks was executed through a symlink');
  } finally { rmSync(link, { force: true }); rmSync(tmp, { recursive: true, force: true }); await A.useLook('atlas'); }
});

test('the audit finds overlapping concave roofs whose centroids lie outside both', () => {
  const L = [[0, 0], [10, 0], [10, 3], [3, 3], [3, 10], [0, 10]], J = L.map(([x, y]) => [10 - x, 10 - y]);   // two L-shapes, 18 m2 shared
  assert.ok(!A.pointInPoly(A.polyCentroid(L), J) && !A.pointInPoly(A.polyCentroid(J), L));
  const m = A.newMap();
  m.roofs.push({ pts: L.map(([x, y]) => [x + 50, y + 50]), tone: 'roofA' }, { pts: J.map(([x, y]) => [x + 50, y + 50]), tone: 'roofA' });
  const r = auditMap(m, { frame: { x: 0, y: 0, w: 400, h: 300 }, square: 10, sqW: 40, sqH: 30, pxW: 2800, pxH: 2100, labelDefault: 5 });
  assert.ok(r.warnings.some((w) => /^1 pair\(s\) of roofs overlap/.test(w)), r.warnings.join('; '));
  assert.ok(Math.abs(A.overlapArea(L, J) - 18) < 1e-9);
});

test('streetGrid keeps clear of an exclusion strip thinner than its sample spacing', () => {
  // lattice lines every 50 m at x = 0, 50, ...; samples every 8.3 m; the strip at x 210-211 misses them all,
  // and its corners lie outside every cell
  const area = [[0, 0], [400, 0], [400, 300], [0, 300]], strip = [[210, -50], [211, -50], [211, 350], [210, 350]];
  const G = A.streetGrid(area, { spacing: [50, 50], angle: 0, warp: 0, merge: 0, excludeAreas: [strip] });
  assert.ok(G.blocks.length > 10);
  for (const b of G.blocks) for (let y = -50; y <= 350; y += 0.5) assert.ok(!A.pointInPoly([210.5, y], b), `block ${JSON.stringify(b.map((p) => p.map(Math.round)))} is built across the strip`);
});

test('a works-yard shed lies inside a tapered block', () => {
  const taper = [[0, 0], [120, 0], [120, 2], [0, 12]];
  const m = A.newMap();
  A.fillBlocks(m, [taper], A.makeRng(1), { yard: 1 });
  for (const r of m.roofs) assert.ok(r.pts.every((p) => A.pointInPoly(p, taper)), `shed corner outside the block: ${JSON.stringify(r.pts.map((p) => p.map((v) => +v.toFixed(1))))}`);
});

test('a look whose symbol set fails to load leaves look and symbols unchanged', async () => {
  await A.useLook('grim');
  const before = [look().name, A.symbols().name];
  await assert.rejects(A.useLook({ name: `zz-broken-${process.pid}`, symbols: 'no-such-set' }), /no symbols named/);
  assert.deepEqual([look().name, A.symbols().name], before);
  await A.useLook('atlas');
});

test('atlas palette lists the colours of a valid one-colour image', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'atlas-pal1-')), png = path.join(tmp, 'flat.png');
  try {
    writeFileSync(png, new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#336699"/></svg>').render().asPng());
    const r = atlas('palette', png, '4');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /#336699\s+100%/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('scaffolded extensions named like the template imports still load and run', async () => {
  const made = [];
  try {
    for (const [kind, name] of [['generator', 'add'], ['generator', 'oriented-rect'], ['fabric', 'lerp'], ['fabric', 'poly-centroid']]) {
      const file = path.join(ROOT, 'lib', kind === 'fabric' ? 'fabric' : 'generators', `${name}.mjs`);
      assert.ok(!existsSync(file), `${file} exists already`);
      assert.equal(atlas('add', kind, name).status, 0);
      made.push(file);
      const fn = (await import(pathToFileURL(file).href))[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())];
      const poly = [[0, 0], [60, 0], [60, 40], [0, 40]];
      const out = kind === 'generator' ? fn(poly, A.polyObb(poly), A.makeRng(1)) : fn(poly);
      assert.ok((out.roofs || out.blocks).length > 0, `${kind} ${name} returned nothing`);
    }
  } finally { for (const f of made) rmSync(f, { force: true }); }
});
