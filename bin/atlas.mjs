#!/usr/bin/env node
// ============================================================================
// atlas — small CLI around the engine.
//   atlas new <name> ["Title"]            scaffold maps/<name>/world.mjs + map.mjs (runs as is)
//   atlas view <file.svg> [x y w h] [--width 1400] [--grid] [--out file.png]
//                                         render a crop (map units) to PNG to look at, with a coordinate grid
//   atlas sheet <file.svg>                rebuild a contact sheet from a finished SVG
//   atlas add <kind> <name>               start an extension from a working template:
//                                         look | symbols | form | generator | fabric  (lib/<folder>/<name>.mjs)
//   atlas kinds [--symbols name]          list floor kinds, roof tones, prop kinds, path classes
//   atlas palette <image> [k=8]           the main colours of a reference image (for a new look)
// Run with node bin/atlas.mjs ... or pnpm atlas ...
// ============================================================================
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { renderSvg, cropSvg } from '../lib/raster.mjs';
import { FOLDERS, extensionPath, camel } from '../lib/extension.mjs';
import { gridOverlay } from '../lib/sheet.mjs';
import { MAP_CSS } from '../lib/style.mjs';
import { ROOF_TONES } from '../lib/render.mjs';
import { useSymbols, symbols } from '../lib/symbols.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const [cmd, ...args] = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(`--${name}`); if (i < 0) return dflt; const v = args[i + 1]; args.splice(i, 2); return v; };
const bool = (name) => { const i = args.indexOf(`--${name}`); if (i < 0) return false; args.splice(i, 1); return true; };
const die = (msg) => { console.error(msg); process.exit(1); };
// Output paths are built from the parsed input name (any case of .svg), must be .png, and may
// never resolve to the input itself: a PNG written over the source SVG destroys the map.
const siblingOf = (file, suffix) => { const p = path.parse(file); return path.join(p.dir, `${p.name}${suffix}`); };
const safeOut = (input, dest) => {
  if (!/\.png$/i.test(dest)) die(`refusing to write ${dest}: output must be a .png file`);
  if (path.resolve(dest).toLowerCase() === path.resolve(input).toLowerCase()) die(`refusing to write ${dest}: it is the input file`);
  return dest;
};
// Write to a fresh temp file, then rename over the destination: a destination that is a hard
// link or symlink to the source gets its directory entry replaced, never its target truncated.
const writeOut = (dest, data) => {
  const tmp = path.join(path.dirname(dest), `.${path.basename(dest)}.${process.pid}.tmp`);
  writeFileSync(tmp, data, { flag: 'wx' });
  try { renameSync(tmp, dest); } catch (e) { rmSync(tmp, { force: true }); throw e; }
};
// Read an image's type and pixel size from its header; exit with a message for anything else.
// Bounded: at most 40 MB and 20000 px a side, so a stray file can't exhaust memory.
function imageHeader(file) {
  let size;
  try { size = statSync(file).size; } catch { die(`cannot read ${file}`); }
  if (size > 40e6) die(`${file} is ${(size / 1e6).toFixed(0)} MB; the palette reader takes images up to 40 MB`);
  const b = readFileSync(file);
  let type = null, w = 0, h = 0;
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) { type = 'png'; w = b.readUInt32BE(16); h = b.readUInt32BE(20); }
  else if (b.length > 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) { type = 'gif'; w = b.readUInt16LE(6); h = b.readUInt16LE(8); }
  else if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    type = 'webp';
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') { w = 1 + b.readUIntLE(24, 3); h = 1 + b.readUIntLE(27, 3); }
    else if (kind === 'VP8 ') { w = b.readUInt16LE(26) & 0x3fff; h = b.readUInt16LE(28) & 0x3fff; }
    else if (kind === 'VP8L') { const v = b.readUInt32LE(21); w = 1 + (v & 0x3fff); h = 1 + ((v >> 14) & 0x3fff); }
  } else if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    type = 'jpeg';
    for (let i = 2; i + 9 < b.length;) {                             // walk the markers to the frame header
      if (b[i] !== 0xff) { i++; continue; }
      const mk = b[i + 1], len = b.readUInt16BE(i + 2);
      if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; }
      i += 2 + len;
    }
  }
  if (!type) die(`${file} is not a PNG, JPEG, GIF or WebP image`);
  if (!(w >= 1 && h >= 1 && w <= 20000 && h <= 20000)) die(`${file}: unreadable or unsupported size (${w} x ${h} px; up to 20000 a side)`);
  return { type, w, h };
}
const viewBoxOf = (svg) => { const v = svg.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number); return { x: v[0], y: v[1], w: v[2], h: v[3] }; };

if (cmd === 'new') {
  const [name, title = name && name.replace(/(^|-)(\w)/g, (_, a, b) => (a ? ' ' : '') + b.toUpperCase())] = args;
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) die('usage: atlas new <name> ["Title"]   (name: lowercase letters, digits, hyphens)');
  const dir = path.join(ROOT, 'maps', name);
  if (existsSync(dir)) die(`${dir} already exists`);
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(path.join(ROOT, 'templates', 'basic'))) {
    // the name is validated above; the title goes in once, as a JSON string literal (quotes,
    // backslashes, newlines and $ are all safe), never into comments or other strings
    const src = readFileSync(path.join(ROOT, 'templates', 'basic', f), 'utf8');
    writeFileSync(path.join(dir, f), src.replaceAll('__NAME__', name).replace(/__TITLE_JSON__/g, () => JSON.stringify(title)));
  }
  console.log(`created maps/${name}/world.mjs and map.mjs\nnext: node maps/${name}/map.mjs --draft   then look at out/${name}/${name}-sheet.png`);
} else if (cmd === 'view') {
  const width = Number(flag('width', 1400)), out = flag('out', null), grid = bool('grid');
  const [file, ...box] = args;
  if (!file) die('usage: atlas view <file.svg> [x y w h] [--width 1400] [--grid] [--out file.png]');
  const svg = readFileSync(file, 'utf8');
  const b = box.length === 4 ? { x: +box[0], y: +box[1], w: +box[2], h: +box[3] } : viewBoxOf(svg);
  const k = b.w / width;
  const img = renderSvg(cropSvg(svg, b, grid ? gridOverlay(b, k) : ''), width);
  const dest = safeOut(file, out || siblingOf(file, `-view-${Math.round(b.x)}-${Math.round(b.y)}-${Math.round(b.w)}x${Math.round(b.h)}.png`));
  writeOut(dest, img.png());
  console.log(`${dest} (${img.width} x ${img.height} px, ${(b.w / img.width).toFixed(3)} map units per px)`);
} else if (cmd === 'sheet') {
  const [file] = args;
  if (!file) die('usage: atlas sheet <file.svg>');
  const { contactSheet } = await import('../lib/sheet.mjs');
  const svg = readFileSync(file, 'utf8'), frame = viewBoxOf(svg);
  // reuse the audit finishMap wrote next to the SVG; without one, the sheet says "not assessed"
  const reportFile = siblingOf(file, '-report.json');
  let report;
  if (existsSync(reportFile)) report = JSON.parse(readFileSync(reportFile, 'utf8'));
  else {
    const side = Math.max(frame.w, frame.h) / 5;
    const hotspots = [[0.25, 0.3], [0.5, 0.5], [0.75, 0.7]].map(([u, v]) => ({ x: frame.x + frame.w * u - side / 2, y: frame.y + frame.h * v - side / 2, w: side, h: side }));
    report = { hotspots, issues: {}, warnings: [], assessed: false };
  }
  const dest = safeOut(file, siblingOf(file, '-sheet.png'));
  writeOut(dest, contactSheet(svg, frame, null, report, { metres: Math.max(frame.w, frame.h) }));
  console.log(`${dest} (${report.assessed === false ? 'no -report.json next to the SVG: audit not assessed' : `audit: ${report.warnings.length} warning(s)`})`);
} else if (cmd === 'palette') {
  // decode a PNG/JPEG/GIF/WebP through resvg, then k-means the pixels into k colours
  const [file, kArg] = args;
  if (!file) die('usage: atlas palette <image> [k=8]');
  const k = Number(kArg ?? 8);
  if (!Number.isInteger(k) || k < 2 || k > 24) die(`k must be a whole number from 2 to 24 (got '${kArg}')`);
  const head = imageHeader(file);                                   // type and size from the file's own header, or exit
  const b64 = readFileSync(file).toString('base64');
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  // rendered on a transparent page: an image that does not decode leaves every pixel transparent
  const img = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160"><image href="data:image/${head.type};base64,${b64}" width="160" height="160" preserveAspectRatio="none"/></svg>`).render();
  const px = [];
  for (let i = 0; i < img.pixels.length; i += 4) if (img.pixels[i + 3] > 0) px.push([img.pixels[i], img.pixels[i + 1], img.pixels[i + 2]]);
  if (!px.length) die(`could not decode ${file} as ${head.type} (or it is fully transparent)`);
  const distinct = new Map(); for (const p of px) { const key = p.join(','); distinct.set(key, (distinct.get(key) || 0) + 1); }
  if (distinct.size <= k) {                                          // fewer colours than asked: list them all
    const few = [...distinct].map(([key, n]) => [...key.split(',').map(Number), n]).sort((a, b) => lum(b) - lum(a));
    console.log(`colour   share  lightness  (light to dark; the image has only ${few.length} colour${few.length > 1 ? 's' : ''})`);
    for (const c of few) console.log(`${hex(c)}  ${String(Math.round(100 * c[3] / px.length)).padStart(3)}%   ${Math.round(lum(c) / 2.55)}`);
    process.exit(0);
  }
  // farthest-point seeding: each new seed is the pixel farthest from all seeds so far
  const d2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
  let cs = [px.reduce((a, p) => [a[0] + p[0] / px.length, a[1] + p[1] / px.length, a[2] + p[2] / px.length], [0, 0, 0])];
  while (cs.length < k) { let best = px[0], bd = -1; for (const p of px) { const d = Math.min(...cs.map((c) => d2(p, c))); if (d > bd) { bd = d; best = p; } } cs.push(best); }
  for (let it = 0; it < 20; it++) {
    const sum = cs.map(() => [0, 0, 0, 0]);
    for (const p of px) { let bi = 0, bd = Infinity; cs.forEach((c, i) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); const s2 = sum[bi]; s2[0] += p[0]; s2[1] += p[1]; s2[2] += p[2]; s2[3]++; }
    cs = sum.map((s2, i) => (s2[3] ? [s2[0] / s2[3], s2[1] / s2[3], s2[2] / s2[3], s2[3]] : cs[i]));
  }
  cs.sort((a, b) => lum(b) - lum(a));
  console.log('colour   share  lightness  (light to dark)');
  for (const c of cs) console.log(`${hex(c)}  ${String(Math.round(100 * (c[3] || 0) / px.length)).padStart(3)}%   ${Math.round(lum(c) / 2.55)}`);
} else if (cmd === 'add') {
  // one file per extension, in the folder the engine already looks in; nothing to register
  const USE = {
    look: (n) => `useLook('${n}') before the world builds, or --look ${n}`,
    symbols: (n) => `await useSymbols('${n}'), or symbols: '${n}' in a look`,
    form: (n) => `import ${camel(n)} from '../../lib/forms/${n}.mjs'; fillBlocks(m, blocks, rng, ${camel(n)})`,
    generator: (n) => `import { ${camel(n)} } from '../../lib/generators/${n}.mjs'; m.add(${camel(n)}(poly, polyObb(poly), rng))`,
    fabric: (n) => `import { ${camel(n)} } from '../../lib/fabric/${n}.mjs'; const { streets, blocks } = ${camel(n)}(area)`,
  };
  const [kind, name] = args;
  if (!FOLDERS[kind] || !name) die('usage: atlas add <look|symbols|form|generator|fabric> <name>   (name: lowercase words joined by single hyphens)');
  let dest;
  try { dest = extensionPath(kind, name); } catch (e) { die(e.message); }       // the same name rule the loaders use
  if (existsSync(dest)) die(`${dest} already exists`);
  const src = readFileSync(path.join(ROOT, 'templates', 'extensions', `${kind}.mjs`), 'utf8');
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, src.replaceAll('__NAME__', name).replaceAll('__CAMEL__', camel(name)), { flag: 'wx' });
  console.log(`created lib/${FOLDERS[kind]}/${name}.mjs (a working starter: edit it)\nuse it: ${USE[kind](name)}`);
} else if (cmd === 'kinds') {
  const floors = [...new Set([...MAP_CSS.matchAll(/\.floor-([a-z0-9-]+)[{,]/g)].map((x) => x[1]))].sort();
  console.log(`floor kinds ({ pts, kind }):\n  ${floors.join(' ')}`);
  console.log(`roof tones ({ pts, tone, hipped? }):\n  ${ROOF_TONES.join(' ')}`);
  const set = flag('symbols', 'atlas');
  await useSymbols(set);
  console.log(`prop kinds in symbol set '${set}' ({ kind, x, y, ang, r?, s? }):\n  ${symbols().propKinds.join(' ')}`);
  const paths = ['plot-fence', 'field-ditch', 'ferry-line', 'contour', 'contour-major', 'marsh-symbol', 'fish-trap', 'river-flow', 'high-water', 'track', 'old-path', 'wash-drain', 'embankment-ticks', 'thorn-bramble', 'grass-tuft', 'town-wall', 'stone-walk'].filter((c) => MAP_CSS.includes(`.${c}{`));
  console.log(`path classes ({ d, cls, w? } in m.paths):\n  ${paths.join(' ')}`);
  console.log('vessel kinds ({ x, y, ang, kind }): sampan junk bigjunk barge');
} else {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(2, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  if (cmd) process.exit(1);
}
