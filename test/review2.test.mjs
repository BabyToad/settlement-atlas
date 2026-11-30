// Review round 2: each test pins a fixed fault (names → imports, real overlaps, sub-cell
// exclusions, tiny areas, template looks, symbol resets, palette input, generator names,
// the release script's target check).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as A from '../lib/index.mjs';
import { auditMap } from '../lib/audit.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const atlas = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'bin', 'atlas.mjs'), ...a], { encoding: 'utf8' });
const frame = { x: 0, y: 0, w: 400, h: 300 };
const audit = (m) => auditMap(m, { frame, square: 10, sqW: 40, sqH: 30, pxW: 2800, pxH: 2100, labelDefault: 5 });

test('look and symbol names are validated before anything is imported', async () => {
  const evil = path.join(ROOT, 'lib', `zz-evil-${process.pid}.mjs`);
  assert.ok(!existsSync(evil));
  writeFileSync(evil, 'globalThis.__atlasEvil = true; export default { name: "evil" };');
  try {
    for (const name of [`../zz-evil-${process.pid}`, `../../lib/zz-evil-${process.pid}`, 'a/b', 'UPPER', '']) {
      await assert.rejects(A.useLook(name), /invalid look name/);
      await assert.rejects(A.useSymbols(name), /invalid symbols name/);
    }
    assert.equal(globalThis.__atlasEvil, undefined, 'a module outside the extension folder was executed');
  } finally { rmSync(evil, { force: true }); await A.useLook('atlas'); }
});

test('switching looks resets the symbol set', async () => {
  await A.useLook('grim');
  assert.equal(A.symbols().name, 'grim');
  await A.useLook('atlas');
  assert.equal(A.symbols().name, 'atlas', 'grim symbols leaked into the atlas look');
});

test('the audit finds partial overlaps whose centroids lie outside each other', () => {
  const m = A.newMap();
  m.roofs.push({ pts: A.orientedRect([5, 5], [1, 0], [0, 1], 5, 5), tone: 'roofA' }, { pts: A.orientedRect([11, 1], [1, 0], [0, 1], 5, 5), tone: 'roofA' });   // 4 x 6 m shared
  m.roofs.push({ pts: A.orientedRect([40, 40], [1, 0], [0, 1], 5, 5), tone: 'roofA' }, { pts: A.orientedRect([50, 40], [1, 0], [0, 1], 5, 5), tone: 'roofA' }); // sharing a wall only
  m.roofs.push({ pts: A.orientedRect([80, 80], [1, 0], [0, 1], 6, 6), tone: 'roofA' }, { pts: A.orientedRect([80, 80], [1, 0], [0, 1], 3, 3), tone: 'roofA' }); // a tiered roof
  const r = audit(m);
  assert.ok(r.warnings.some((w) => /^1 pair\(s\) of roofs overlap/.test(w)), r.warnings.join('; '));
});

test('Gloamwater builds without overlapping buildings', async () => {
  await A.useLook('soot');
  const { build } = await import('../examples/gloamwater/world.mjs');
  const m = A.newMap(); build(m, A.makeRng(1871));
  // measured here, independently of the audit: shared area between every pair of convex footprints
  const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
  const clip = (s, c) => { const o = Math.sign(area(c)) || 1; let out = s; for (let i = 0; i < c.length && out.length; i++) { const p = c[i], q = c[(i + 1) % c.length], side = (r) => o * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); const inp = out; out = []; for (let k = 0; k < inp.length; k++) { const cur = inp[k], prev = inp[(k + inp.length - 1) % inp.length], sc = side(cur), sp = side(prev); if ((sc >= 0) !== (sp >= 0)) { const t = sp / (sp - sc); out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]); } if (sc >= 0) out.push(cur); } } return out.length >= 3 ? Math.abs(area(out)) : 0; };
  const sheds = m.roofs.filter((r) => r.pts.length === 4 && (r.tone === 'godown' || r.tone === 'godown2' || r.tone === 'slate') && r.pts.every((p) => p[1] > 360));   // the docks
  let worst = 0;
  for (let i = 0; i < sheds.length; i++) for (let j = i + 1; j < sheds.length; j++) worst = Math.max(worst, clip(sheds[i].pts, sheds[j].pts));
  assert.ok(sheds.length > 20, 'no dock warehouses found');
  assert.ok(worst < 1, `two dock warehouses share ${worst.toFixed(1)} m2`);
  const r = auditMap(m, { frame: { x: 0, y: 0, w: 700, h: 500 }, square: 10, sqW: 70, sqH: 50, pxW: 4900, pxH: 3500, labelDefault: 8 });
  assert.ok(!r.warnings.some((w) => /overlap/.test(w)), r.warnings.join('; '));
  await A.useLook('atlas');
});

test('streetGrid keeps clear of a park smaller than a cell and of notches in the area', () => {
  const park = A.orientedRect([200, 150], [1, 0], [0, 1], 12, 12);                         // 24 x 24 m
  const area = [[0, 0], [400, 0], [400, 300], [230, 300], [230, 180], [170, 180], [170, 300], [0, 300]];   // a notch up from the south
  const G = A.streetGrid(area, { spacing: [50, 50], angle: 0, warp: 0, merge: 0, excludeAreas: [park] });
  const inPark = A.insidePoly(park), inNotch = A.insidePoly([[230, 300], [230, 180], [170, 180], [170, 300]]);
  for (const b of G.blocks) {
    const inB = A.insidePoly(b);
    assert.ok(!park.some((p) => inB(p[0], p[1])) && !b.some((p) => inPark(p[0], p[1])), 'a block covers the park');
    for (let s = 0; s <= 10; s++) for (let t = 0; t <= 10; t++) {                          // sample the block for notch points
      const p = A.lerp(A.lerp(b[0], b[1], s / 10), A.lerp(b[3], b[2], s / 10), t / 10);
      assert.ok(!inNotch(p[0], p[1]), 'a block bridges the notch');
    }
  }
  assert.ok(G.blocks.length > 10);
});

test('tiny areas give no grid and no approaches; works sheds fit thin blocks', () => {
  const G = A.streetGrid([[0, 0], [10, 0], [10, 10], [0, 10]], { spacing: [50, 40] });
  assert.deepEqual(A.approaches(G, [[100, 100]]), []);
  const thin = [[0, 0], [120, 0], [120, 8], [0, 8]];
  const m = A.newMap();
  A.fillBlocks(m, [thin], A.makeRng(1), { yard: 1 });
  const inThin = A.insidePoly(thin);
  for (const r of m.roofs) assert.ok(r.pts.every((p) => inThin(p[0], p[1])), 'shed overflows its block');
});

test('a scaffolded map renders with a look added by atlas add', () => {
  const name = `zz-look-map-${process.pid}`, look = `zz-look-${process.pid}`;
  const dir = path.join(ROOT, 'maps', name), lookFile = path.join(ROOT, 'lib', 'looks', `${look}.mjs`), out = path.join(ROOT, 'out', name);
  assert.ok(!existsSync(dir) && !existsSync(lookFile));
  try {
    assert.equal(atlas('new', name).status, 0);
    assert.equal(atlas('add', 'look', look).status, 0);
    writeFileSync(lookFile, readFileSync(lookFile, 'utf8').replace("paper: '#efe4c6'", "paper: '#123456'"));
    const r = spawnSync(process.execPath, [path.join(dir, 'map.mjs'), '--draft', '--look', look], { encoding: 'utf8', cwd: ROOT });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(readFileSync(path.join(out, `${name}.svg`), 'utf8').includes('#123456'), 'the map ignored --look');
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(lookFile, { force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('atlas palette rejects non-images, undecodable files and bad k', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'atlas-pal-'));
  try {
    const fake = path.join(tmp, 'fake.png');
    writeFileSync(fake, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 64, 0, 0, 0, 64]), Buffer.alloc(200, 7)]));
    assert.notEqual(atlas('palette', path.join(ROOT, 'README.md')).status, 0, 'a text file passed as an image');
    assert.notEqual(atlas('palette', fake).status, 0, 'garbage after a PNG header passed');
    const img = path.join(ROOT, 'docs', 'willow-ford-town.jpg');
    for (const k of ['0', '1', '2.5', '1000', 'x']) assert.notEqual(atlas('palette', img, k).status, 0, `k=${k} accepted`);
    assert.equal(atlas('palette', img, '5').status, 0);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('atlas add refuses names that are not valid identifiers', () => {
  for (const bad of ['old-', '1abc', 'a--b', 'class', 'new', 'Desert']) {
    const r = atlas('add', 'generator', bad);
    assert.notEqual(r.status, 0, `'${bad}' accepted`);
    assert.ok(!existsSync(path.join(ROOT, 'lib', 'generators', `${bad}.mjs`)));
  }
});

test('make-public.sh refuses to clean a directory that is not the public worktree', { skip: spawnSync('bash', ['--version']).status !== 0 || !existsSync(path.join(ROOT, 'release', 'make-public.sh')) }, () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'atlas-mp-'));
  try {
    mkdirSync(path.join(tmp, 'keep'), { recursive: true });
    writeFileSync(path.join(tmp, 'keep', 'precious.txt'), 'keep');
    const r = spawnSync('bash', [path.join(ROOT, 'release', 'make-public.sh'), path.join(tmp, 'keep')], { encoding: 'utf8', cwd: ROOT });
    assert.notEqual(r.status, 0);
    assert.ok(existsSync(path.join(tmp, 'keep', 'precious.txt')), 'make-public.sh cleaned a directory it was not meant to');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
