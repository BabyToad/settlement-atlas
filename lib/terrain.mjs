// ============================================================================
// TERRAIN ENGINE — a continuous landscape under the vector symbols.
// Seeded value-noise heights, ground cover chosen per point by the caller, soft
// hillshade, encoded as a PNG that composes as the map's ground layer. The same
// world functions render any frame (6-mile hex or a hamlet), so zoom levels agree.
// ============================================================================
import zlib from 'node:zlib';
import { look } from './look.mjs';

// --- noise -----------------------------------------------------------------
function hash2(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
export function makeNoise(seed) {
  const n2 = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
    const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  // fractal sum in [0,1]
  const fbm = (x, y, oct = 4) => { let s = 0, amp = 0.5, f = 1, norm = 0; for (let i = 0; i < oct; i++) { s += amp * n2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2.03; } return s / norm; };
  return { n2, fbm };
}

// --- distance helpers --------------------------------------------------------
// Exact distance to a polyline (array of points). Segments are grouped in runs
// with a bounding box each; the nearest box is scanned first and every other run is
// skipped when its box is farther than the best hit, so per-pixel terrain passes stay fast.
export function polylineDistance(line) {
  const n = line.length - 1;
  if (n < 1) return () => Infinity;
  const ax = new Float64Array(n), ay = new Float64Array(n), dx = new Float64Array(n), dy = new Float64Array(n), il = new Float64Array(n);
  for (let i = 0; i < n; i++) { ax[i] = line[i][0]; ay[i] = line[i][1]; dx[i] = line[i + 1][0] - ax[i]; dy[i] = line[i + 1][1] - ay[i]; il[i] = 1 / (dx[i] * dx[i] + dy[i] * dy[i] || 1); }
  const RUN = Math.max(8, Math.round(Math.sqrt(n))), runs = [];     // ~sqrt(n) runs of ~sqrt(n) segments
  for (let s0 = 0; s0 < n; s0 += RUN) {
    const s1 = Math.min(n, s0 + RUN);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = s0; i <= s1; i++) { x0 = Math.min(x0, line[i][0]); y0 = Math.min(y0, line[i][1]); x1 = Math.max(x1, line[i][0]); y1 = Math.max(y1, line[i][1]); }
    runs.push({ s0, s1, x0, y0, x1, y1 });
  }
  const lb = new Float64Array(runs.length);
  let best = Infinity;
  const scan = (s0, s1, x, y) => {
    for (let i = s0; i < s1; i++) {
      let t = ((x - ax[i]) * dx[i] + (y - ay[i]) * dy[i]) * il[i]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax[i] + dx[i] * t - x, ey = ay[i] + dy[i] * t - y, d = ex * ex + ey * ey;
      if (d < best) best = d;
    }
  };
  return (x, y) => {
    let first = 0;
    for (let r = 0; r < runs.length; r++) {
      const b = runs[r], ex = x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : 0, ey = y < b.y0 ? b.y0 - y : y > b.y1 ? y - b.y1 : 0;
      lb[r] = ex * ex + ey * ey;
      if (lb[r] < lb[first]) first = r;
    }
    best = Infinity;
    scan(runs[first].s0, runs[first].s1, x, y);                       // nearest box first gives a tight bound
    for (let r = 0; r < runs.length; r++) if (r !== first && lb[r] < best) scan(runs[r].s0, runs[r].s1, x, y);
    return Math.sqrt(best);
  };
}
// Point-in-polygon test for a fixed ring, built once and called many times (terrain
// passes call it per pixel). Edges are bucketed into horizontal bands, so a query
// only ray-casts the few edges crossing its band; outside the bounding box is a quick no.
export function insidePoly(poly) {
  const n = poly.length;
  let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
  for (const [x, y] of poly) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const B = Math.max(1, Math.min(4096, Math.ceil(Math.sqrt(n) * 4))), bh = (y1 - y0) / B || 1;
  const bands = Array.from({ length: B }, () => []);
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = Math.min(poly[i][1], poly[j][1]), b = Math.max(poly[i][1], poly[j][1]);
    for (let k = Math.max(0, Math.floor((a - y0) / bh)); k <= Math.min(B - 1, Math.floor((b - y0) / bh)); k++) bands[k].push(i, j);
  }
  return (x, y) => {
    if (y < y0 || y > y1 || x < x0 || x > x1) return false;
    const e = bands[Math.min(B - 1, Math.floor((y - y0) / bh))];
    let c = false;
    for (let q = 0; q < e.length; q += 2) {
      const [xi, yi] = poly[e[q]], [xj, yj] = poly[e[q + 1]];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
}

// --- raster ----------------------------------------------------------------
// height(x, y) -> metres; cover(x, y, h) -> [r, g, b]. Hillshade lights from the NW.
// canopy: optional makeCanopy() sampler painted over the ground at full resolution.
// step: ground (height, cover, shade) is sampled every `step` pixels and interpolated,
// which keeps big rasters quick; crowns stay per pixel so they keep their edges.
export function landscapePng(frame, pxW, pxH, { height, cover, relief: relief0 = 2.2, canopy = null, step = 1 }) {
  const relief = relief0 * (look().relief ?? 1);
  const sx = frame.w / pxW, sy = frame.h / pxH;
  const gw = Math.ceil(pxW / step) + 2, gh = Math.ceil(pxH / step) + 2, gsx = sx * step, gsy = sy * step;
  const H = new Float32Array((gw + 1) * (gh + 1));
  for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) H[j * (gw + 1) + i] = height(frame.x + i * gsx, frame.y + j * gsy);
  const G = new Float32Array(gw * gh * 3);                     // shaded ground colour per lattice node
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const k = j * (gw + 1) + i, h = H[k], dzdx = (H[k + 1] - h) / gsx, dzdy = (H[k + gw + 1] - h) / gsy;
    const shade = Math.max(0.78, Math.min(1.16, 1 + relief * (-dzdx * 0.7 - dzdy * 0.7) * 6));
    const c = cover(frame.x + i * gsx, frame.y + j * gsy, h), o = (j * gw + i) * 3;
    G[o] = c[0] * shade; G[o + 1] = c[1] * shade; G[o + 2] = c[2] * shade;
  }
  const rgba = Buffer.alloc(pxW * pxH * 4);
  for (let j = 0; j < pxH; j++) {
    const fy = (j + 0.5) / step, gj = Math.floor(fy), v = fy - gj;
    for (let i = 0; i < pxW; i++) {
      const fx = (i + 0.5) / step, gi = Math.floor(fx), u = fx - gi, a = (gj * gw + gi) * 3, b = a + 3, c = a + gw * 3, d = c + 3;
      let r = (G[a] * (1 - u) + G[b] * u) * (1 - v) + (G[c] * (1 - u) + G[d] * u) * v;
      let g = (G[a + 1] * (1 - u) + G[b + 1] * u) * (1 - v) + (G[c + 1] * (1 - u) + G[d + 1] * u) * v;
      let bl = (G[a + 2] * (1 - u) + G[b + 2] * u) * (1 - v) + (G[c + 2] * (1 - u) + G[d + 2] * u) * v;
      if (canopy) {
        const cc = canopy(frame.x + (i + 0.5) * sx, frame.y + (j + 0.5) * sy);
        if (cc && cc.rgb) { r = cc.rgb[0]; g = cc.rgb[1]; bl = cc.rgb[2]; }         // crowns carry their own light
        else if (cc) { r *= cc.shadow; g *= cc.shadow; bl *= cc.shadow; }
      }
      const o = (j * pxW + i) * 4;
      rgba[o] = Math.min(255, r); rgba[o + 1] = Math.min(255, g); rgba[o + 2] = Math.min(255, bl); rgba[o + 3] = 255;
    }
  }
  return encodePng(pxW, pxH, rgba);
}

// Minimal PNG encoder (RGBA, filter 0) so the engine needs no image package.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// Mix two RGB colours.
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// --- canopy ------------------------------------------------------------------
// Tree crowns as raster texture, so a forest reads as a sunlit canopy instead of a
// green wash or a scatter of dots. Space is cut into jittered cells; tree(cx, cy, u)
// decides once per cell whether it holds a crown and returns { r, rgb, kind } or
// null (u is a stable random in [0,1)). Keep r <= cell so the 3x3 lookup is exact.
// Returns sample(x, y) -> { rgb } on a crown, { shadow } in a crown's cast shadow
// (light from the NW), or null on open ground. kind 'bamboo' gets feathered crowns.
export function makeCanopy(seed, cell, tree, { shadow = cell * 0.35 } = {}) {
  const cache = new Map();
  const at = (i, j) => {
    const k = i * 131071 + j;
    let t = cache.get(k);
    if (t === undefined) {
      const cx = (i + 0.15 + 0.7 * hash2(i, j, seed)) * cell, cy = (j + 0.15 + 0.7 * hash2(i, j, seed + 1)) * cell;
      t = tree(cx, cy, hash2(i, j, seed + 2)) || null;
      if (t) { t.cx = cx; t.cy = cy; }
      cache.set(k, t);
    }
    return t;
  };
  const hit = (x, y) => {
    const i0 = Math.floor(x / cell), j0 = Math.floor(y / cell);
    let best = null, bz = 0, bdx = 0, bdy = 0;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const t = at(i, j); if (!t) continue;
      const dx = x - t.cx, dy = y - t.cy, z = t.r * t.r - dx * dx - dy * dy;
      if (z > bz) { bz = z; best = t; bdx = dx; bdy = dy; }
    }
    return best ? [best, bdx, bdy] : null;
  };
  return (x, y) => {
    const h = hit(x, y);
    if (!h) return hit(x - shadow, y - shadow) ? { shadow: 0.7 } : null;
    const [t, dx, dy] = h, nx = dx / t.r, ny = dy / t.r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    let lit = 0.72 + 0.36 * (-0.55 * nx - 0.55 * ny + 0.63 * nz);
    if (t.kind === 'bamboo') lit *= 0.9 + 0.14 * Math.sin(Math.atan2(dy, dx) * 11 + t.r * 3);
    if (nz < 0.28) lit *= 0.8;                                    // crisp crown rim
    return { rgb: [t.rgb[0] * lit, t.rgb[1] * lit, t.rgb[2] * lit] };
  };
}


// Contour lines by marching squares: height sampled every `cell` units over the frame,
// a line every `interval` metres, every `index`-th one returned separately (bolder).
// mask(x, y) true = no contours there (water). Returns { minor, major } path data.
export function contours(frame, height, { cell = 40, interval = 5, index = 4, mask = () => false } = {}) {
  const nx = Math.ceil(frame.w / cell) + 1, ny = Math.ceil(frame.h / cell) + 1;
  const H = new Float32Array(nx * ny);
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = height(frame.x + i * cell, frame.y + j * cell); H[j * nx + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  let minor = '', major = '';
  const f = (n) => n.toFixed(1);
  for (let lev = Math.ceil(lo / interval) * interval; lev <= hi; lev += interval) {
    let d = '';
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const x = frame.x + i * cell, y = frame.y + j * cell;
      if (mask(x + cell / 2, y + cell / 2)) continue;
      const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i + 1], e = H[(j + 1) * nx + i];
      const code = (a > lev ? 8 : 0) | (b > lev ? 4 : 0) | (c > lev ? 2 : 0) | (e > lev ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const t = (p, q) => (lev - p) / (q - p);
      const top = [x + t(a, b) * cell, y], right = [x + cell, y + t(b, c) * cell], bottom = [x + t(e, c) * cell, y + cell], left = [x, y + t(a, e) * cell];
      const seg = (p, q) => { d += `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`; };
      switch (code) {
        case 1: case 14: seg(left, bottom); break;
        case 2: case 13: seg(bottom, right); break;
        case 3: case 12: seg(left, right); break;
        case 4: case 11: seg(top, right); break;
        case 6: case 9: seg(top, bottom); break;
        case 7: case 8: seg(left, top); break;
        case 5: seg(left, top); seg(bottom, right); break;
        case 10: seg(top, right); seg(left, bottom); break;
      }
    }
    if (Math.round(lev / interval) % index === 0) major += d; else minor += d;
  }
  return { minor, major };
}
