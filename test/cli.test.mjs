// CLI safety tests: `atlas new` writes valid code for any title; `atlas view` and `atlas sheet`
// never overwrite their input (whatever the case of .svg); `atlas sheet` only calls a map
// "audit clean" when an audit exists and found nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync, linkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditCaption } from '../lib/sheet.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const atlas = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'bin', 'atlas.mjs'), ...a], { encoding: 'utf8' });
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" width="200" height="150"><rect width="200" height="150" fill="#cdb"/><circle cx="100" cy="75" r="30" fill="#a63"/></svg>';

test('atlas new: titles with quotes, newlines, backslashes and $ give valid code', () => {
  const titles = ["King's Ford", 'Two\nLines', 'Back\\slash', 'Cost $5 $& $1 `${x}`', '"Quoted"', '*/ comment end'];
  titles.forEach((title, i) => {
    const name = `zz-cli-test-${process.pid}-${i}`, dir = path.join(ROOT, 'maps', name);
    assert.ok(!existsSync(dir), `${dir} already exists; not touching it`);
    try {
      const r = atlas('new', name, title);
      assert.equal(r.status, 0, r.stderr);
      for (const f of readdirSync(dir)) execFileSync(process.execPath, ['--check', path.join(dir, f)]);   // throws on a syntax error
      const lit = readFileSync(path.join(dir, 'map.mjs'), 'utf8').match(/^const TITLE = (.*);/m)[1];
      assert.equal(JSON.parse(lit), title);
      assert.ok(!readFileSync(path.join(dir, 'world.mjs'), 'utf8').includes(title.split('\n')[0]) || title.length < 4, 'title stays out of world.mjs');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

test('atlas view and sheet never overwrite the input SVG', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'atlas-cli-'));
  try {
    const src = path.join(dir, 'TOWN.SVG');
    writeFileSync(src, SVG);
    let r = atlas('view', src, '--width', '100');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(src, 'utf8'), SVG, 'view left the input alone');
    assert.ok(readdirSync(dir).some((f) => /^TOWN-view-.*\.png$/.test(f)));
    for (const bad of [src, path.join(dir, 'town.svg'), path.join(dir, 'TOWN.svg'), path.join(dir, 'out.jpg')]) {
      r = atlas('view', src, '--out', bad);
      assert.notEqual(r.status, 0, `--out ${bad} must be refused`);
    }
    assert.equal(readFileSync(src, 'utf8'), SVG, 'refused outputs left the input alone');
    const alias = path.join(dir, 'alias.png');                     // a hard link to the source
    linkSync(src, alias);
    r = atlas('view', src, '--width', '100', '--out', alias);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(src, 'utf8'), SVG, 'writing through a hard-linked output left the input alone');
    r = atlas('sheet', src);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(src, 'utf8'), SVG, 'sheet left the input alone');
    assert.ok(existsSync(path.join(dir, 'TOWN-sheet.png')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('atlas sheet reports the audit it finds, and "not assessed" without one', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'atlas-cli-'));
  try {
    const src = path.join(dir, 'map.svg');
    writeFileSync(src, SVG);
    let r = atlas('sheet', src);
    assert.match(r.stdout, /not assessed/);
    writeFileSync(path.join(dir, 'map-report.json'), JSON.stringify({ warnings: ['2 roof(s) stand in water'], issues: { roofInWater: [[50, 50]] }, hotspots: [{ x: 0, y: 0, w: 60, h: 60 }] }));
    r = atlas('sheet', src);
    assert.match(r.stdout, /1 warning/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.equal(auditCaption({ assessed: false, warnings: [] }), 'audit not assessed (no report)');
  assert.match(auditCaption({ warnings: ['x'] }), /1 audit warning/);
  assert.equal(auditCaption({ warnings: [] }), 'audit clean');
});
