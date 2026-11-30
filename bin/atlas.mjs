#!/usr/bin/env node
// ============================================================================
// atlas — small CLI around the engine.
//   atlas new <name> ["Title"]            scaffold maps/<name>/world.mjs + map.mjs (runs as is)
//   atlas view <file.svg> [x y w h] [--width 1400] [--grid] [--out file.png]
//                                         render a crop (map units) to PNG to look at, with a coordinate grid
//   atlas sheet <file.svg>                rebuild a contact sheet from a finished SVG
//   atlas kinds                           list floor kinds, roof tones, prop kinds, path classes
// Run with node bin/atlas.mjs ... or pnpm atlas ...
// ============================================================================
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSvg, cropSvg } from '../lib/raster.mjs';
import { gridOverlay } from '../lib/sheet.mjs';
import { MAP_CSS } from '../lib/style.mjs';
import { ROOF_TONES, PROP_KINDS } from '../lib/render.mjs';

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
} else if (cmd === 'kinds') {
  const floors = [...new Set([...MAP_CSS.matchAll(/\.floor-([a-z0-9-]+)[{,]/g)].map((x) => x[1]))].sort();
  console.log(`floor kinds ({ pts, kind }):\n  ${floors.join(' ')}`);
  console.log(`roof tones ({ pts, tone, hipped? }):\n  ${ROOF_TONES.join(' ')}`);
  console.log(`prop kinds ({ kind, x, y, ang, r?, s? }):\n  ${PROP_KINDS.join(' ')}`);
  const paths = ['plot-fence', 'field-ditch', 'ferry-line', 'contour', 'contour-major', 'marsh-symbol', 'fish-trap', 'river-flow', 'high-water', 'track', 'old-path', 'wash-drain', 'embankment-ticks', 'thorn-bramble', 'grass-tuft', 'town-wall', 'stone-walk'].filter((c) => MAP_CSS.includes(`.${c}{`));
  console.log(`path classes ({ d, cls, w? } in m.paths):\n  ${paths.join(' ')}`);
  console.log('vessel kinds ({ x, y, ang, kind }): sampan junk bigjunk barge');
} else {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(2, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  if (cmd) process.exit(1);
}
