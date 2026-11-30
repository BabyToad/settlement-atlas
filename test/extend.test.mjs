// Extension seams: every shipped look, symbol set and forms preset works, the block fabric
// produces clean blocks, and every `atlas add` starter runs inside a real map. Run this after
// adding or changing an extension; it is the safety net that lets you change things boldly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as A from '../lib/index.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = path.join(ROOT, 'out', '_extend');
const names = (dir) => readdirSync(path.join(ROOT, 'lib', dir)).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
const tinyMap = () => { const m = A.newMap(); m.roofs.push({ pts: A.orientedRect([50, 50], [1, 0], [0, 1], 5, 4), tone: 'roofA' }); m.trees.push([80, 30, 4]); return m; };

test('every shipped look loads, renders and passes the legibility check', async () => {
  for (const name of ['atlas', ...names('looks')]) {
    const L = await A.useLook(name);
    const { report } = await A.finishMap(tinyMap(), { name: `look-${name}`, outDir: OUT, frame: { x: 0, y: 0, w: 120, h: 100 }, square: 10, draft: true });
    assert.deepEqual(report.warnings.filter((w) => w.startsWith('look')), [], `${name}: ${report.warnings.join('; ')}`);
    assert.equal(L.name, name);
  }
  await A.useLook('atlas'); await A.useSymbols('atlas');
});

test('every symbol set draws its own props and trees', async () => {
  for (const name of names('symbols')) {
    await A.useSymbols(name);
    const S = A.symbols();
    for (const kind of S.propKinds) assert.ok(S.prop({ kind, x: 10, y: 10, ang: 0 }).length > 0, `${name}: prop ${kind} draws nothing`);
    assert.ok(S.trees([[10, 10, 4]]).includes('<'), `${name}: trees`);
  }
  await A.useSymbols('atlas');
});

test('a symbol set adds a roof tone, floor kind and path class with CSS alone', async () => {
  await A.useSymbols({ name: 'tmp-turf', css: '.roof-turf{fill:#6a7a4a}.floor-snowfield{fill:#eef}.ski-track{stroke:#99a}' });
  const m = A.newMap();
  m.roofs.push({ pts: A.orientedRect([30, 30], [1, 0], [0, 1], 8, 4), tone: 'turf' });
  m.floors.push({ pts: A.orientedRect([60, 60], [1, 0], [0, 1], 10, 10), kind: 'snowfield' });
  m.paths.push({ d: 'M0 0L50 50', cls: 'ski-track' });
  const { report, svg } = await A.finishMap(m, { name: 'turf', outDir: OUT, frame: { x: 0, y: 0, w: 100, h: 100 }, square: 10, draft: true });
  assert.ok(!report.warnings.some((w) => w.startsWith('unknown')), report.warnings.join('; '));
  assert.ok(svg('atlas').includes('class="roof-turf"'));
  await A.useSymbols('atlas');
});

test('the block fabric fills an area cleanly with every forms preset', async () => {
  const area = A.blob({ centre: [200, 160], radius: [170, 130], seed: 2 });
  const G = A.streetGrid(area, { spacing: [50, 40], angle: 12, warp: 0.25, merge: 0.25, canals: (i) => i % 4 === 2 });
  assert.ok(G.blocks.length > 10 && G.streets.length > 20 && G.canals.length > 0 && G.bridges.length > 0);
  for (const f of names('forms')) {
    const form = (await import(pathToFileURL(path.join(ROOT, 'lib', 'forms', `${f}.mjs`)).href)).default;
    const m = A.newMap();
    A.drawStreets(m, G);
    const r = A.fillBlocks(m, G.blocks, A.makeRng(3), form);
    assert.ok(r.roofs > 20, `${f}: only ${r.roofs} buildings`);
    const { report } = await A.finishMap(m, { name: `fabric-${f}`, outDir: OUT, frame: { x: 0, y: 0, w: 400, h: 320 }, square: 20, draft: true });
    const bad = report.warnings.filter((w) => /on a road|in water|overlap|unknown/.test(w));
    assert.deepEqual(bad, [], `${f}: ${bad.join('; ')}`);
  }
});

test('every `atlas add` starter runs inside a real map', async () => {
  const made = { look: 'looks', symbols: 'symbols', form: 'forms', generator: 'generators', fabric: 'fabric' };
  const files = Object.entries(made).map(([k, dir]) => [k, path.join(ROOT, 'lib', dir, `zz-ext-${process.pid}-${k}.mjs`)]);
  for (const [, f] of files) assert.ok(!existsSync(f), `${f} exists; not touching it`);
  try {
    for (const [k] of files) { const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'atlas.mjs'), 'add', k, `zz-ext-${process.pid}-${k}`], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
    const mod = async (k) => import(pathToFileURL(files.find(([x]) => x === k)[1]).href);
    const camel = (k) => `zzExt${process.pid}${k[0].toUpperCase()}${k.slice(1)}`;
    await A.useLook(`zz-ext-${process.pid}-look`);
    await A.useSymbols(`zz-ext-${process.pid}-symbols`);
    const m = tinyMap();
    const area = [[10, 10], [190, 10], [190, 150], [10, 150]];
    const fab = (await mod('fabric'))[camel('fabric')](area);
    for (const s of fab.streets) m.addRoad(s.line, s.w);
    A.fillBlocks(m, fab.blocks, A.makeRng(1), (await mod('form')).default);
    const yard = A.orientedRect([150, 120], [1, 0], [0, 1], 20, 14);
    m.add((await mod('generator'))[camel('generator')](yard, A.polyObb(yard), A.makeRng(2)));
    m.props.push({ kind: 'marker-stone', x: 20, y: 20, ang: 0 });
    const { report } = await A.finishMap(m, { name: 'starters', outDir: OUT, frame: { x: 0, y: 0, w: 200, h: 160 }, square: 10, draft: true });
    assert.ok(!report.warnings.some((w) => w.startsWith('unknown')), report.warnings.join('; '));
  } finally {
    for (const [, f] of files) rmSync(f, { force: true });
    await A.useLook('atlas'); await A.useSymbols('atlas');
    rmSync(OUT, { recursive: true, force: true });
  }
});
