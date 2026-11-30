// ============================================================================
// GEOMETRY — seeded RNG (makeRng), 2D vectors as [x, y] arrays, polygons,
// splines, ribbons, offsets, clipping and lot splitting. Pure functions.
// ============================================================================

export const fmt = (n) => Number(n).toFixed(1);

export function makeRng(seed) {
  let a = seed | 0;
  const R = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rnd = (min = 1, max) => (max === undefined ? R() * min : min + R() * (max - min));
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  return { R, rnd, pick };
}

export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const mul = (a, s) => [a[0] * s, a[1] * s];
export const len = (v) => Math.hypot(v[0], v[1]);
export const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

export function polyAreaSigned(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s * 0.5;
}
export function ensureCW(pts) { return polyAreaSigned(pts) < 0 ? [...pts].reverse() : [...pts]; }
export function polyCentroid(pts) {
  let sx = 0, sy = 0;
  for (const p of pts) { sx += p[0]; sy += p[1]; }
  return [sx / pts.length, sy / pts.length];
}
export function pointInPoly(pt, poly) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    const hit = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}
export function pointToSegDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  if (l2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
export function pointToPolyEdgeDist(p, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = pointToSegDist(p, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) best = d;
  }
  return best;
}
export function sampleSpline(pts, segsPerSpan = 8, closed = false) {
  const out = [];
  const n = pts.length, spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = pts[i], p2 = pts[(i + 1) % n];
    const p3 = pts[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    for (let s = 0; s < segsPerSpan; s++) {
      const t = s / segsPerSpan, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
export function ringToPath(pts) { return !pts || pts.length < 3 ? '' : 'M' + pts.map((p) => `${fmt(p[0])} ${fmt(p[1])}`).join('L') + 'Z'; }
export function lineToPath(pts) { return !pts || pts.length < 2 ? '' : 'M' + pts.map((p) => `${fmt(p[0])} ${fmt(p[1])}`).join('L'); }
export function ribbonPoly(pts, halfW) {
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    const t = norm(sub(next, prev)), n = [-t[1], t[0]];
    const w = typeof halfW === 'function' ? halfW(i / Math.max(1, pts.length - 1)) : halfW;
    left.push(add(pts[i], mul(n, w)));
    right.push(sub(pts[i], mul(n, w)));
  }
  return ensureCW([...left, ...right.reverse()]);
}
export function offsetPolyline(pts, dist, side = 1) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    const t = norm(sub(next, prev)), n = [(-t[1]) * side, t[0] * side];
    out.push(add(pts[i], mul(n, dist)));
  }
  return out;
}
export function intersectLines(p1, d1, p2, d2) {
  const det = cross(d1, d2);
  if (Math.abs(det) < 1e-6) return lerp(p1, p2, 0.5);
  return add(p1, mul(d1, cross(sub(p2, p1), d2) / det));
}
export function insetPolygonByEdges(rawPts, edgeOffsets) {
  const pts = ensureCW(rawPts);
  const n = pts.length;
  const offs = Array.isArray(edgeOffsets) ? edgeOffsets : Array(n).fill(edgeOffsets);
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const t = norm(sub(b, a)), nrm = [-t[1], t[0]];
    lines.push({ p: add(a, mul(nrm, offs[i] ?? offs[0] ?? 1.5)), dir: t });
  }
  const out = [];
  for (let i = 0; i < n; i++) out.push(intersectLines(lines[(i - 1 + n) % n].p, lines[(i - 1 + n) % n].dir, lines[i].p, lines[i].dir));
  if (polyAreaSigned(out) <= 10) return null;
  const c = polyCentroid(out);
  for (const p of out) if (len(sub(p, c)) > 420) return null;
  return out;
}
export function clipPolyHalfPlane(poly, origin, normal) {
  if (!poly || poly.length < 3) return [];
  const out = [];
  const val = (p) => dot(sub(p, origin), normal);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const va = val(a), vb = val(b);
    if (va >= 0) {
      out.push(a);
      if (vb < 0) out.push(lerp(a, b, va / (va - vb)));
    } else if (vb >= 0) {
      out.push(lerp(a, b, va / (va - vb)));
    }
  }
  return out;
}
export function clipPolyToPoly(poly, container) {
  let cur = ensureCW(poly);
  const cPoly = ensureCW(container);
  for (let i = 0; i < cPoly.length; i++) {
    const a = cPoly[i], b = cPoly[(i + 1) % cPoly.length];
    const e = sub(b, a);
    cur = clipPolyHalfPlane(cur, a, [-e[1], e[0]]);
    if (cur.length < 3) return null;
  }
  return Math.abs(polyAreaSigned(cur)) > 8 ? ensureCW(cur) : null;
}
// --- Polygon overlap: exact for any simple polygons (convex or not) ----------------------
export function isConvex(p) {
  let sign = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length];
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(z) < 1e-9) continue;
    if (sign && Math.sign(z) !== sign) return false;
    sign = Math.sign(z);
  }
  return true;
}
// Ear-clipping triangulation of a simple polygon -> [[a, b, c], ...], or null if it is not simple.
export function triangulate(poly) {
  const p = polyAreaSigned(poly) < 0 ? [...poly].reverse() : [...poly];
  const z = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const idx = p.map((_, i) => i), tris = [];
  while (idx.length > 3) {
    let cut = false;
    for (let i = 0; i < idx.length && !cut; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length], a = p[ia], b = p[ib], c = p[ic];
      const t = z(a, b, c);
      if (Math.abs(t) < 1e-9) { idx.splice(i, 1); cut = true; continue; }       // collinear: drop the middle point
      if (t < 0) continue;                                                       // reflex corner
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && z(a, b, p[j]) >= 0 && z(b, c, p[j]) >= 0 && z(c, a, p[j]) >= 0)) continue;
      tris.push([a, b, c]); idx.splice(i, 1); cut = true;
    }
    if (!cut) return null;
  }
  if (idx.length === 3) tris.push(idx.map((i) => p[i]));
  return tris;
}
// Area of subject inside a CONVEX clip polygon (Sutherland-Hodgman; the subject may be concave).
function clippedArea(subject, clip) {
  const o = Math.sign(polyAreaSigned(clip)) || 1;
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const p = clip[i], q = clip[(i + 1) % clip.length], side = (r) => o * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const inp = out; out = [];
    for (let k = 0; k < inp.length; k++) {
      const cur = inp[k], prev = inp[(k + inp.length - 1) % inp.length], sc = side(cur), sp = side(prev);
      if ((sc >= 0) !== (sp >= 0)) { const t = sp / (sp - sc); out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]); }
      if (sc >= 0) out.push(cur);
    }
  }
  return out.length >= 3 ? Math.abs(polyAreaSigned(out)) : 0;
}
// Area two simple polygons share. A concave clip is split into triangles first. null only if
// both are concave and one cannot be triangulated (it crosses itself).
export function overlapArea(a, b) {
  if (isConvex(b)) return clippedArea(a, b);
  if (isConvex(a)) return clippedArea(b, a);
  const tris = triangulate(b);
  return tris ? tris.reduce((s, t) => s + clippedArea(a, t), 0) : null;
}
// Do two segments cross (proper intersection, not just touching at an end)?
export function segmentsCross(p1, p2, q1, q2) {
  const z = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = z(q1, q2, p1), d2 = z(q1, q2, p2), d3 = z(p1, p2, q1), d4 = z(p1, p2, q2);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
// Do two polygons' boundaries cross anywhere?
export function ringsCross(a, b) {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) if (segmentsCross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
  return false;
}
export function polyObb(poly) {
  let bestLen = 0, uAxis = [1, 0];
  for (let i = 0; i < poly.length; i++) {
    const d = sub(poly[(i + 1) % poly.length], poly[i]), l = len(d);
    if (l > bestLen) { bestLen = l; uAxis = [d[0] / l, d[1] / l]; }
  }
  const vAxis = [-uAxis[1], uAxis[0]];
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (const p of poly) {
    const u = dot(p, uAxis), v = dot(p, vAxis);
    if (u < uMin) uMin = u; if (u > uMax) uMax = u;
    if (v < vMin) vMin = v; if (v > vMax) vMax = v;
  }
  return { uAxis, vAxis, uMin, uMax, vMin, vMax, w: uMax - uMin, h: vMax - vMin };
}
export function slicePolyStrips(poly, ax, aMin, aMax, count, gap = 0.7, rndFn = Math.random) {
  const strips = [], span = aMax - aMin;
  const weights = Array.from({ length: count }, () => 0.58 + rndFn() * 0.98);
  const totalW = weights.reduce((s, x) => s + x, 0);
  let acc = 0;
  for (let i = 0; i < count; i++) {
    const t0 = acc / totalW; acc += weights[i]; const t1 = acc / totalW;
    const v0 = aMin + t0 * span + (i === 0 ? 0 : gap * 0.5);
    const v1 = aMin + t1 * span - (i === count - 1 ? 0 : gap * 0.5);
    if (v1 - v0 < 2.2) continue;
    let piece = clipPolyHalfPlane(poly, mul(ax, v0), ax);
    piece = clipPolyHalfPlane(piece, mul(ax, v1), mul(ax, -1));
    if (piece.length >= 3 && Math.abs(polyAreaSigned(piece)) > 10) strips.push(ensureCW(piece));
  }
  return strips;
}
export function orientedRect(c, uAx, vAx, hw, hh) {
  return ensureCW([
    add(c, add(mul(uAx, -hw), mul(vAx, -hh))),
    add(c, add(mul(uAx,  hw), mul(vAx, -hh))),
    add(c, add(mul(uAx,  hw), mul(vAx,  hh))),
    add(c, add(mul(uAx, -hw), mul(vAx,  hh))),
  ]);
}
export function octPoly(c, r, rotRad = Math.PI / 8) {
  return ensureCW(Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 + rotRad;
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  }));
}
export function buildRoofRidge(clean, hipped = false) {
  if (!clean || clean.length < 3) return null;
  if (clean.length === 8) {
    // Radial octagonal hipped pavilion ribs!
    const c = polyCentroid(clean);
    return clean.map((p) => `M${fmt(p[0])} ${fmt(p[1])}L${fmt(c[0])} ${fmt(c[1])}`).join('');
  }
  const o = polyObb(clean);
  const minD = Math.min(o.w, o.h), maxD = Math.max(o.w, o.h);
  if (minD < 2.8 || maxD < 4.5) return null;
  const c = polyCentroid(clean);
  const rAx = o.w >= o.h ? o.uAxis : o.vAxis;
  const half = hipped ? Math.max(0.8, maxD * 0.5 - minD * 0.44) : maxD * 0.42;
  const r0 = sub(c, mul(rAx, half)), r1 = add(c, mul(rAx, half));
  const segs = [`M${fmt(r0[0])} ${fmt(r0[1])}L${fmt(r1[0])} ${fmt(r1[1])}`];
  if (hipped && minD > 4.4 && clean.length >= 4 && clean.length <= 6) {
    for (const p of clean) {
      const target = len(sub(p, r0)) <= len(sub(p, r1)) ? r0 : r1;
      segs.push(`M${fmt(p[0])} ${fmt(p[1])}L${fmt(target[0])} ${fmt(target[1])}`);
    }
  }
  return segs.join('');
}
export function edgeWingStrip(poly, edgeIdx, depth, trimStart = 1.5, trimEnd = 1.5) {
  const n = poly.length;
  const a = poly[edgeIdx], b = poly[(edgeIdx + 1) % n];
  const d = sub(b, a), edgeLen = len(d);
  if (edgeLen < trimStart + trimEnd + 8) return null;
  const t = [d[0] / edgeLen, d[1] / edgeLen];
  const inNrm = [-t[1], t[0]];
  let strip = ensureCW(poly);
  strip = clipPolyHalfPlane(strip, add(a, mul(inNrm, depth)), mul(inNrm, -1));
  strip = clipPolyHalfPlane(strip, add(a, mul(t, trimStart)), t);
  strip = clipPolyHalfPlane(strip, sub(b, mul(t, trimEnd)), mul(t, -1));
  if (strip.length < 3 || Math.abs(polyAreaSigned(strip)) < 22) return null;
  return ensureCW(strip);
}
export function splitPolyOrganic(poly, targetMax, depth = 0, maxDepth = 3, rndFn = Math.random) {
  const area = Math.abs(polyAreaSigned(poly));
  if (depth >= maxDepth || area < targetMax * targetMax * 0.45) return [poly];
  let bestLen = 0, bestDir = [1, 0];
  for (let i = 0; i < poly.length; i++) {
    const d = sub(poly[(i + 1) % poly.length], poly[i]), l = len(d);
    if (l > bestLen) { bestLen = l; bestDir = [d[0] / l, d[1] / l]; }
  }
  if (bestLen < targetMax * 0.95) return [poly];
  const jitter = -0.11 + rndFn() * 0.22, ca = Math.cos(jitter), sa = Math.sin(jitter);
  const splitAxis = [bestDir[0] * ca - bestDir[1] * sa, bestDir[0] * sa + bestDir[1] * ca];
  let minP = Infinity, maxP = -Infinity;
  for (const p of poly) { const v = dot(p, splitAxis); if (v < minP) minP = v; if (v > maxP) maxP = v; }
  const span = maxP - minP;
  if (span < targetMax * 0.85) return [poly];
  const cutVal = minP + span * (0.40 + rndFn() * 0.20);
  const alleyHalf = depth === 0 ? 2.0 : depth === 1 ? 1.45 : 1.1;
  const c = polyCentroid(poly), cProj = dot(c, splitAxis);
  const pA = clipPolyHalfPlane(poly, add(c, mul(splitAxis, (cutVal + alleyHalf) - cProj)), splitAxis);
  const pB = clipPolyHalfPlane(poly, add(c, mul(splitAxis, (cutVal - alleyHalf) - cProj)), mul(splitAxis, -1));
  const out = [];
  if (pA.length >= 3 && Math.abs(polyAreaSigned(pA)) > 160) out.push(...splitPolyOrganic(ensureCW(pA), targetMax, depth + 1, maxDepth, rndFn));
  if (pB.length >= 3 && Math.abs(polyAreaSigned(pB)) > 160) out.push(...splitPolyOrganic(ensureCW(pB), targetMax, depth + 1, maxDepth, rndFn));
  return out.length ? out : [poly];
}
export function embankmentTicks(pts, spacing = 5.5, tickLen = 2.6, side = 1) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], d = sub(b, a), l = len(d);
    const steps = Math.max(1, Math.floor(l / spacing));
    const n = [(-d[1] / l) * side, (d[0] / l) * side];
    for (let s = 1; s < steps; s++) {
      const p = lerp(a, b, s / steps), q = add(p, mul(n, tickLen));
      segs.push(`M${fmt(p[0])} ${fmt(p[1])}L${fmt(q[0])} ${fmt(q[1])}`);
    }
  }
  return segs.join(' ');
}
export function chasmHachures(poly, spacing = 5.5, tickLen = 4.2) {
  const segs = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const l = len(sub(b, a)), steps = Math.max(1, Math.floor(l / spacing));
    const dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
    let nx = -dy, ny = dx;
    const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
    if (!pointInPoly([mx + nx * 2, my + ny * 2], poly)) { nx = -nx; ny = -ny; }
    for (let s = 1; s < steps; s++) {
      const p = lerp(a, b, s / steps), tl = tickLen * (0.72 + (s % 2) * 0.48);
      segs.push(`M${fmt(p[0])} ${fmt(p[1])}L${fmt(p[0] + nx * tl)} ${fmt(p[1] + ny * tl)}`);
    }
  }
  return segs.join(' ');
}

// Centripetal Catmull-Rom (alpha 0.5): passes through every point like sampleSpline
// but does not overshoot or loop when control points are unevenly spaced. Use it for
// networks built from mixed short and long spans (roads, hedges).
export function sampleSplineCentripetal(pts, segsPerSpan = 8, closed = false) {
  const n = pts.length, out = [];
  if (n < 2) return pts.slice();
  const P = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const tj = (ti, a, b) => ti + Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    let p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    if (!closed && i === 0) p0 = [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    if (!closed && i === spans - 1) p3 = [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
    for (let s = 0; s < segsPerSpan; s++) {
      const t = t1 + ((t2 - t1) * s) / segsPerSpan;
      const L = (a, b, ta, tb) => [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)];
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

// Resample a polyline at a fixed arc-length step (keeps both ends).
export function resampleLine(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = len(sub(b, a));
    let d = step - carry;
    while (d <= L) { out.push(lerp(a, b, d / L)); d += step; }
    carry = L - (d - step);
  }
  if (len(sub(out[out.length - 1], pts[pts.length - 1])) > step * 0.3) out.push(pts[pts.length - 1]);
  return out;
}

// Meander a smooth centre line: a lateral offset of skewed sines whose wavelength
// drifts along the course, so bends vary like a real stream's. amp(s, p) gives the
// amplitude at arc length s / point p; return 0 to hold the line still (a bridge, a
// junction). wave = mean wavelength in the same units.
export function meanderLine(pts, { step, wave, amp, phase = 0 }) {
  const r = resampleLine(pts, step);
  const off = r.map((p, i) => {
    const s = i * step, th = (2 * Math.PI * s) / wave + phase + 1.7 * Math.sin((2 * Math.PI * s) / (wave * 4.3) + phase * 0.7);
    return amp(s, p) * (Math.sin(th) + 0.22 * Math.sin(3 * th + 0.9));
  });
  return r.map((p, i) => {
    const t = norm(sub(r[Math.min(r.length - 1, i + 1)], r[Math.max(0, i - 1)]));
    return add(p, mul([-t[1], t[0]], off[i]));
  });
}
