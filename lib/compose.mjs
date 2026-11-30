// ============================================================================
// COMPOSER — turns collected features into a finished map.
//   const m = newMap();                  // feature collector, layers in paint order
//   m.add(housePlot(...));               // any generator result from urban/town/water
//   await finishMap(m, { name, frame, square, title, ... });
// Writes out/<name>/: <name>.svg, <name>.jpg, <name>.uvtt (Roll20), <name>-pins.json,
// <name>-preview.jpg, <name>-sheet.png (look at this) and <name>-report.json (the audit).
// Map units are metres unless a world says otherwise; x runs east, y runs south.
// Run a frame script with --draft to skip the full-size JPG/UVTT while iterating.
// ============================================================================
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ringToPath, lineToPath, ribbonPoly, offsetPolyline } from './geom.mjs';
import { MAP_CSS } from './render.mjs';
import { symbols } from './symbols.mjs';
import { fontCss, LABEL_FONT } from './fonts.mjs';
import { look, lookWarnings } from './look.mjs';
import { renderSvg, toJpg, uvttJson } from './raster.mjs';
import { polylineDistance } from './terrain.mjs';
import { auditMap } from './audit.mjs';
import { contactSheet } from './sheet.mjs';

export const FEET = 0.3048;            // metres per foot: square: 5 * FEET is a 5 ft square

// Feature collector. Paint order, bottom to top:
// ground (raw SVG: terrain image, rivers, marsh) -> underlay (raw SVG: fields under roads)
// -> water (streams) -> roads -> floors -> paths -> walls -> props -> vessels -> roofs
// -> trees -> bridges -> overlay (raw SVG over everything) -> labels -> cartouche, compass.
export function newMap() {
  const m = { ground: [], underlay: [], water: [], roads: [], floors: [], paths: [], walls: [], props: [], vessels: [], roofs: [], trees: [], bridges: [], overlay: [], labels: [], waterTests: [] };
  // Merge a generator result ({ roofs, floors, props, trees, walls, paths, vessels, decks }).
  m.add = (f) => {
    for (const k of ['floors', 'paths', 'walls', 'props', 'vessels', 'roofs', 'trees']) if (f[k]) m[k].push(...f[k]);
    if (f.decks) m.floors.push(...f.decks.map((pts) => ({ pts, kind: 'deck' })));
    if (f.ground) m.ground.push(...[].concat(f.ground));
    return m;
  };
  // A stream or ditch: centre line + half width (+ an optional marshy margin).
  m.addWater = (line, hw, { marsh = 0 } = {}) => { m.water.push({ line, hw, marsh }); const d = polylineDistance(line); m.waterTests.push((x, y) => d(x, y) < hw); return m; };
  // Register any area as water for the audit (rivers and lakes from lib/water.mjs do this themselves).
  m.addWaterTest = (inside) => { m.waterTests.push(inside); return m; };
  m.addRoad = (line, w) => { m.roads.push({ line, w }); return m; };
  m.addBridge = (p1, p2, w, major = false) => { m.bridges.push({ p1, p2, w, major }); return m; };
  // size in map units; omit it for a size that suits the frame (min side / 60).
  m.addLabel = (text, x, y, { size, anchor = 'middle', italic = false, rotate = 0 } = {}) => { m.labels.push({ text, x, y, size, anchor, italic, rotate }); return m; };
  return m;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const scaleCss = (css, k) => (k === 1 ? css : css.replace(/stroke-width:([\d.]+)/g, (_, v) => `stroke-width:${+(v * k).toFixed(3)}`));
const niceLength = (target) => { const p = 10 ** Math.floor(Math.log10(target)); return [1, 2, 2.5, 5, 10].map((f) => f * p).filter((v) => v <= target).pop() || p; };

function svgFor(m, o) {
  const { frame, title, subtitle, unitsPerMetre, legend, neatline, grain, compass, lineScale: ls } = o;
  const { x: X0, y: Y0, w: FW, h: FH } = frame;
  const L = look(), S = symbols();
  const roadEdges = m.roads.map(({ line, w }) => `<path class="village-road-edge" d="${lineToPath(line)}" stroke-width="${(w + Math.max(1.6 * ls, w * 0.25)).toFixed(2)}"/>`).join('');
  const roadFills = m.roads.map(({ line, w }) => `<path class="village-road" d="${lineToPath(line)}" stroke-width="${w}"/>`).join('');
  const ruts = m.roads.filter((r) => r.w >= 5 && r.w <= 12).map(({ line, w }) => `<path class="road-rut" d="${lineToPath(offsetPolyline(line, w * 0.22, 1))} ${lineToPath(offsetPolyline(line, w * 0.22, -1))}"/>`).join('');
  const water = ({ line, hw, marsh }) => (marsh ? `<path class="marsh" d="${ringToPath(ribbonPoly(line, hw + marsh))}"/>` : '') + `<path class="water-canal" d="${ringToPath(ribbonPoly(line, hw))}"/>`;
  const defSize = Math.min(FW, FH) / 60;
  const label = (l) => { const size = l.size || defSize; return `<text class="map-label${l.anchor === 'start' ? ' start' : l.anchor === 'end' ? ' end' : ''}" x="${l.x}" y="${l.y}" font-size="${size.toFixed(2)}" style="stroke-width:${(size * 0.22).toFixed(2)}px"${l.italic ? ' font-style="italic"' : ''}${l.rotate ? ` transform="rotate(${l.rotate} ${l.x} ${l.y})"` : ''}>${esc(l.text)}</text>`; };
  // cartouche: title, scale bar, subtitle, optional legend; drawn in its own units (s = map units per cartouche unit)
  const s = Math.min(FW, FH) / 900 * (o.cartoucheScale || 1);
  const barU = o.scaleUnits * unitsPerMetre;
  const cw = Math.max(210, barU / s + 120, legend.length ? 300 : 0), legendH = Math.ceil(legend.length / 2) * 17 + (legend.length ? 10 : 0), ch = 72 + legendH;
  const legendSvg = legend.map((l, k) => `<g transform="translate(${20 + (k % 2) * (cw / 2 - 10)},${80 + Math.floor(k / 2) * 17})">${l.swatch}<text x="30" y="8" font-family="${L.fonts.label}" font-size="11" fill="${L.ink}">${esc(l.label)}</text></g>`).join('');
  const corner = o.cartouche;
  const cx = corner === 'tr' || corner === 'br' ? X0 + FW - (cw + 24) * s : X0 + 24 * s, cy = corner === 'tl' || corner === 'tr' ? Y0 + 20 * s : Y0 + FH - (ch + 24) * s;
  const cartouche = corner ? `<g transform="translate(${cx},${cy}) scale(${s})">
    <rect width="${cw}" height="${ch}" fill="${L.paper}" fill-opacity=".94" stroke="${L.rule}" stroke-width="1.4"/>
    <text x="${cw / 2}" y="32" text-anchor="middle" font-family="${L.fonts.title}" font-size="26" fill="${L.ink}">${esc(title)}</text>
    <line x1="20" y1="48" x2="${20 + barU / s}" y2="48" stroke="${L.rule}" stroke-width="1.4"/><line x1="20" y1="44" x2="20" y2="52" stroke="${L.rule}"/><line x1="${20 + barU / s}" y1="44" x2="${20 + barU / s}" y2="52" stroke="${L.rule}"/>
    <text x="${20 + barU / s / 2}" y="64" text-anchor="middle" font-family="${L.fonts.label}" font-size="9" fill="${L.inkSoft}">${esc(o.scaleLabel)}</text>
    <text x="${cw - 12}" y="64" text-anchor="end" font-family="${L.fonts.label}" font-size="9" fill="${L.inkSoft}">${esc(subtitle)}</text>
    ${legend.length ? `<line x1="14" y1="72" x2="${cw - 14}" y2="72" stroke="${L.inkSoft}" stroke-width=".6"/>${legendSvg}` : ''}
  </g>` : '';
  const compassSvg = compass ? `<g transform="translate(${corner === 'tr' ? X0 + 40 * s : X0 + FW - 40 * s},${Y0 + 44 * s}) scale(${s})"><circle r="22" fill="${L.paper}" fill-opacity=".93" stroke="${L.rule}" stroke-width="1.2"/><path d="M0,-16 L4,-3 L0,-6 L-4,-3Z" fill="${L.accent}"/><path d="M0,16 L4,3 L0,6 L-4,3Z" fill="${L.inkSoft}"/><text y="-26" text-anchor="middle" font-family="${L.fonts.label}" font-size="12" font-weight="bold" fill="${L.ink}">N</text></g>` : '';
  const body = `
  <g${L.filter ? ' filter="url(#look-filter)"' : ''}>
  <rect class="floor-meadow" x="${X0}" y="${Y0}" width="${FW}" height="${FH}"/>
  ${m.ground.join('')}
  ${m.underlay.join('')}
  ${m.water.map(water).join('')}
  ${roadEdges}${roadFills}${ruts}
  ${S.floors(m.floors)}
  ${m.paths.map((p) => `<path class="${p.cls}" d="${p.d}"${p.w ? ` stroke-width="${p.w}"` : ''}/>`).join('')}
  <path class="compound-wall" d="${m.walls.map(ringToPath).join(' ')}"/>
  <g class="arch-props">${m.props.map(S.prop).join('')}</g>
  ${m.vessels.map(S.vessel).join('')}
  ${S.roofs(m.roofs)}
  ${S.trees(m.trees)}
  ${m.bridges.map((b) => S.bridge(b.p1, b.p2, b.w, b.major)).join('')}
  ${m.overlay.join('')}
  </g>
  ${m.labels.map(label).join('')}
  ${cartouche}
  ${compassSvg}
  ${grain && L.grain ? `<filter id="paper-grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="${(0.9 / (FW / 1000)).toFixed(4)}" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .16  0 0 0 0 .1  0 0 0 -1.6 1.05"/></filter><rect x="${X0}" y="${Y0}" width="${FW}" height="${FH}" filter="url(#paper-grain)" opacity="${L.grain}" style="mix-blend-mode:multiply"/>` : ''}
  ${neatline ? `<rect x="${X0 + 6 * s}" y="${Y0 + 6 * s}" width="${FW - 12 * s}" height="${FH - 12 * s}" fill="none" stroke="${L.rule}" stroke-width="${2.2 * s}"/><rect x="${X0 + 10 * s}" y="${Y0 + 10 * s}" width="${FW - 20 * s}" height="${FH - 20 * s}" fill="none" stroke="${L.rule}" stroke-width="${0.7 * s}"/>` : ''}`;
  const css = scaleCss(MAP_CSS + S.css + L.css, ls) + `.map-label{font-family:'${L.fonts.label}',serif;fill:${L.ink};stroke:${L.halo}}`;
  const filterDef = L.filter ? `<filter id="look-filter" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${L.filter}</filter>` : '';
  return (mode) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${X0} ${Y0} ${FW} ${FH}" width="${FW}" height="${FH}" data-mode="${mode}"><style>${fontCss([L.fonts.label, L.fonts.title])}${css}</style>${filterDef}${body}</svg>`;
}

// Finish a map. Required: name, frame { x, y, w, h } (map units), and either square
// (map units per grid square, e.g. 20 for 20 m) or squareFeet (e.g. 5).
// Options: title, subtitle, pxPerSquare (70 = Roll20's native), scaleMetres / scaleFeet
// (bar length; default: a round number near 1/5 of the frame), legend [{ label, swatch }],
// cartouche 'bl' | 'tl' | 'tr' | 'br' | false, compass, neatline, grain, mode 'atlas' | 'ink' | 'flat',
// lineScale (stroke widths; default shrinks for squares under 5 m), unitsPerMetre (1),
// pins [{ title, at: [x, y], notes, gmNotes }], outDir (default out/<name>), png (also write a PNG).
export async function finishMap(m, opts) {
  const { name, frame, title = opts.name, subtitle = '', pxPerSquare = 70, legend = [], cartouche = 'bl', compass = true, neatline = true, grain = true, mode = 'atlas', unitsPerMetre = 1, pins = [] } = opts;
  if (!name || !frame) throw new Error('finishMap needs { name, frame }');
  const square = opts.squareFeet ? opts.squareFeet * FEET * unitsPerMetre : opts.square;
  if (!(square > 0)) throw new Error('finishMap needs square (map units per grid square) or squareFeet');
  const feet = !!opts.squareFeet || opts.scaleFeet !== undefined;
  const squareM = square / unitsPerMetre;
  const lineScale = opts.lineScale ?? Math.max(0.25, Math.min(1, squareM / 5));
  const frameM = frame.w / unitsPerMetre;
  let scaleUnits, scaleLabel;
  if (feet) { const ft = opts.scaleFeet || niceLength(frameM / FEET / 5); scaleUnits = ft * FEET; scaleLabel = opts.scaleLabel || `${ft} FEET`; }
  else { const mt = opts.scaleMetres || niceLength(frameM / 5); scaleUnits = mt; scaleLabel = opts.scaleLabel || (mt >= 1000 ? `${mt / 1000} KM` : `${mt} METRES`); }
  const draft = opts.draft ?? process.argv.includes('--draft');
  const outDir = path.resolve(opts.outDir || path.join('out', name));
  const svg = svgFor(m, { frame, title, subtitle, unitsPerMetre, legend, neatline, grain, compass, cartouche, cartoucheScale: opts.cartoucheScale, scaleUnits, scaleLabel, lineScale });
  const sqW = frame.w / square, sqH = frame.h / square;
  const pxW = Math.round(sqW * pxPerSquare), pxH = Math.round(sqH * pxPerSquare);
  await mkdir(outDir, { recursive: true });
  const file = (ext) => path.join(outDir, `${name}${ext}`);
  const s = svg(mode);
  await writeFile(file('.svg'), s);

  const report = auditMap(m, { frame, square, sqW, sqH, pxW, pxH, labelDefault: Math.min(frame.w, frame.h) / 60 });
  report.warnings.push(...lookWarnings());
  const pg = ([x, y]) => ({ x: Math.round(((x - frame.x) / square) * 70), y: Math.round(((y - frame.y) / square) * 70) });
  await writeFile(file('-pins.json'), JSON.stringify({ squares: [sqW, sqH], unitsPerSquare: square, note: 'x, y are Roll20 page pixels (70 per square) from the top-left', pins: pins.map((p) => ({ ...p, ...pg(p.at) })) }, null, 2));
  if (!draft) {
    const img = renderSvg(s, pxW);
    const jpg = toJpg(img);
    await writeFile(file('.jpg'), jpg);
    if (opts.png) await writeFile(file('.png'), img.png());
    await writeFile(file('.uvtt'), uvttJson(jpg, sqW, sqH, pxPerSquare));
  }
  const prev = renderSvg(s, Math.min(1600, pxW));
  await writeFile(file('-preview.jpg'), toJpg(prev, 85));
  await writeFile(file('-sheet.png'), contactSheet(s, frame, m, report, { metres: Math.max(frame.w, frame.h) / unitsPerMetre }));
  await writeFile(file('-report.json'), JSON.stringify(report, null, 2));

  console.log(`${name}: ${m.roofs.length} roofs, ${m.trees.length} trees, ${m.labels.length} labels; ${+sqW.toFixed(2)} x ${+sqH.toFixed(2)} squares of ${+squareM.toFixed(3)} m, ${pxW} x ${pxH} px${draft ? ' (draft: no JPG/UVTT)' : ''}`);
  for (const w of report.warnings) console.log(`  WARN ${w}`);
  console.log(`  look at: ${file('-sheet.png')}`);
  return { svg, squares: [sqW, sqH], report, outDir };
}

// An inset: another map's image framed on this one, with a leader line to the place
// it shows. Push the result into m.overlay. file = a JPG/PNG on disk (embedded); the
// box is in this map's units. leader: false marks the target with a ring only.
export async function insetSvg({ file, x, y, w, h, target = null, caption = '', captionAbove = false, leader = true }) {
  const { readFile } = await import('node:fs/promises');
  const b64 = (await readFile(file)).toString('base64'), mime = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const sw = Math.max(w, h) / 220;
  const lead = target ? (() => {
    const cx = Math.max(x, Math.min(x + w, target[0])), cy = Math.max(y, Math.min(y + h, target[1]));
    return (leader ? `<path d="M${cx} ${cy}L${target[0]} ${target[1]}" stroke="#362d1e" stroke-width="${sw}" stroke-dasharray="${sw * 4} ${sw * 3}" fill="none"/>` : '') + `<circle cx="${target[0]}" cy="${target[1]}" r="${sw * 7}" fill="none" stroke="#362d1e" stroke-width="${sw}"/>`;
  })() : '';
  return `${lead}<rect x="${x + sw * 3}" y="${y + sw * 4}" width="${w}" height="${h}" fill="#1d1710" fill-opacity=".35"/>`
    + `<image href="data:${mime};base64,${b64}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#efe4c6" stroke-width="${sw * 3}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#362d1e" stroke-width="${sw}"/>`
    + (caption ? `<text x="${x + w / 2}" y="${captionAbove ? y - sw * 7 : y + h + sw * 17}" text-anchor="middle" font-family="${LABEL_FONT}" font-style="italic" font-size="${sw * 15}" fill="#2f2517" paint-order="stroke" stroke="#efe4c6" stroke-width="${sw * 4}">${esc(caption)}</text>` : '');
}
