// ============================================================================
// RASTER — SVG to pixels with resvg (no browser), JPG encoding, crops, and the
// Roll20 Universal VTT package.
// ============================================================================
import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import { FONT_FILES, LABEL_FONT } from './fonts.mjs';
import { look } from './look.mjs';

const FONT_OPTS = { loadSystemFonts: false, fontFiles: FONT_FILES, defaultFontFamily: LABEL_FONT };

// resvg 2.6 panics (and kills the process) when an element is clipped by a clipPath
// lying wholly outside the view box. Hide such elements before rendering: they could
// not show anyway. Only clip paths drawn with absolute path data are judged; others are left.
export function hideOffscreenClips(svg) {
  const vb = svg.match(/viewBox="([^"]+)"/);
  if (!vb || !svg.includes('clip-path')) return svg;
  const [x0, y0, w, h] = vb[1].split(/[\s,]+/).map(Number);
  const off = [];
  for (const [, id, body] of svg.matchAll(/<clipPath id="([^"]+)"[^>]*>([\s\S]*?)<\/clipPath>/g)) {
    const ds = [...body.matchAll(/\sd="([^"]*)"/g)].map((d) => d[1]);
    if (!ds.length || ds.some((d) => /[a-df-ln-z]/.test(d))) continue;              // relative commands: cannot judge cheaply
    const nums = ds.join(' ').match(/-?\d*\.?\d+(?:e-?\d+)?/gi)?.map(Number) || [];
    if (nums.length < 2) { off.push(id); continue; }
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (let i = 0; i + 1 < nums.length; i += 2) { bx0 = Math.min(bx0, nums[i]); bx1 = Math.max(bx1, nums[i]); by0 = Math.min(by0, nums[i + 1]); by1 = Math.max(by1, nums[i + 1]); }
    if (bx1 < x0 || bx0 > x0 + w || by1 < y0 || by0 > y0 + h) off.push(id);
  }
  for (const id of off) svg = svg.split(`clip-path="url(#${id})"`).join(`clip-path="url(#${id})" display="none"`);
  return svg;
}

// Render an SVG string at a given pixel width. Returns { width, height, pixels (RGBA), png() }.
export function renderSvg(svg, width) {
  const img = new Resvg(hideOffscreenClips(svg), { fitTo: { mode: 'width', value: Math.round(width) }, font: FONT_OPTS, background: look().paper }).render();
  return { width: img.width, height: img.height, pixels: img.pixels, png: () => img.asPng() };
}

export function toJpg(img, quality = 88) {
  return jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, quality).data;
}

// Re-frame an SVG onto the map-unit box (x, y, w, h); overlay = extra SVG drawn on top.
export function cropSvg(svg, { x, y, w, h }, overlay = '') {
  let s = svg.replace(/viewBox="[^"]*"/, `viewBox="${x} ${y} ${w} ${h}"`).replace(/(<svg[^>]*?)\swidth="[^"]*"\s+height="[^"]*"/, `$1 width="${w}" height="${h}"`);
  if (overlay) s = s.replace(/<\/svg>\s*$/, `${overlay}</svg>`);
  return s;
}

// Universal VTT (Roll20: Page Menu > Create Page > Upload Background; dd2vtt/uvtt
// also load in Foundry with the Universal Battlemap Importer). One image and its grid; no walls or lights.
export function uvttJson(jpg, squaresW, squaresH, pxPerSquare) {
  return JSON.stringify({
    format: 0.3,
    resolution: { map_origin: { x: 0, y: 0 }, map_size: { x: squaresW, y: squaresH }, pixels_per_grid: pxPerSquare },
    line_of_sight: [], objects_line_of_sight: [], portals: [], lights: [],
    environment: { baked_lighting: true, ambient_light: 'ffffffff' },
    image: Buffer.from(jpg).toString('base64'),
  });
}
