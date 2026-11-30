// ============================================================================
// RURAL FEATURES — countryside symbols that aren't settlements: drowned fields,
// marsh, fish traps. Each returns raw SVG for a map's ground layer (they clip to
// their own region), so any map can drop them in with m.ground.push(...).
// ============================================================================
import { add, mul, fmt, ringToPath, lineToPath } from './geom.mjs';
import { insidePoly } from './terrain.mjs';

let clipSeq = 0;

// Old paddies drowned into a marsh: a grid of long cells along `axis`, each open
// water, reeds or mud (state(x, y, u) -> 'water' | 'reeds' | 'mud'); the bunds
// between them survive in broken lengths. Everything is clipped to `poly`.
// cls renames the layers (water, reeds, mud, bund) so the same cutter draws overgrown dry fields.
export function drownedPaddies(poly, rng, { axis = [1, 0], cellL = 140, cellW = 50, state, bundKeep = 0.7, bundW = 3, cls = {} }) {
  const k = { water: 'mere-shallow', reeds: 'mere-reeds', mud: 'mere-mud', bund: 'mere-bund', ...cls };
  const { R } = rng;
  const id = `clip-drowned-${++clipSeq}`, u = axis, v = [-axis[1], axis[0]];
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const half = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + cellL;
  const at = (a, b) => add(c, add(mul(u, a), mul(v, b)));
  const cells = { water: [], reeds: [], mud: [] }, bunds = [], inside = insidePoly(poly);
  for (let b = -half; b < half; b += cellW) {
    const stagger = R() * cellL;
    for (let a = -half - stagger; a < half; a += cellL) {
      const l = cellL * (0.7 + R() * 0.6), mid = at(a + l / 2, b + cellW / 2);
      if (!inside(mid[0], mid[1]) && R() < 0.8) continue;
      const st = state(mid[0], mid[1], R());
      cells[st].push(ringToPath([at(a, b), at(a + l, b), at(a + l, b + cellW), at(a, b + cellW)]));
      if (R() < bundKeep) bunds.push(lineToPath([at(a + R() * 10, b), at(a + l - R() * 10, b)]));       // long bund
      if (R() < bundKeep * 0.8) bunds.push(lineToPath([at(a, b + R() * 6), at(a, b + cellW - R() * 6)]));   // cross bund
    }
  }
  return `<clipPath id="${id}"><path d="${ringToPath(poly)}"/></clipPath><g clip-path="url(#${id})">`
    + `<path class="${k.mud}" d="${cells.mud.join('')}"/><path class="${k.reeds}" d="${cells.reeds.join('')}"/><path class="${k.water}" d="${cells.water.join('')}"/>`
    + `<path class="${k.bund}" stroke-width="${bundW}" d="${bunds.join('')}"/></g>`;
}

// Marsh symbols (a short base line with three reed blades) scattered where where(x, y).
export function marshSymbols(frame, rng, { count = 400, size = 20, where }) {
  const { R } = rng;
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = frame.x + R() * frame.w, y = frame.y + R() * frame.h;
    if (!where(x, y)) continue;
    const s = size * (0.7 + R() * 0.6);
    d += `M${fmt(x - s * 0.6)} ${fmt(y)}h${fmt(s * 1.2)}M${fmt(x)} ${fmt(y)}v${fmt(-s * 0.8)}M${fmt(x - s * 0.3)} ${fmt(y)}l${fmt(-s * 0.15)} ${fmt(-s * 0.55)}M${fmt(x + s * 0.3)} ${fmt(y)}l${fmt(s * 0.15)} ${fmt(-s * 0.55)}`;
  }
  return `<path class="marsh-symbol" d="${d}"/>`;
}

// Fish traps: V-shaped stake fences pointing downstream (dir), as drawn on old charts.
export function fishTraps(points, { size = 30 } = {}) {
  const d = points.map(([x, y, ang]) => {
    const a = (ang * Math.PI) / 180, f = [Math.cos(a), Math.sin(a)], s = [-f[1], f[0]], tip = [x, y];
    const l = add(tip, add(mul(f, -size), mul(s, size * 0.6))), r = add(tip, add(mul(f, -size), mul(s, -size * 0.6)));
    return lineToPath([l, tip, r]);
  }).join('');
  return `<path class="fish-trap" d="${d}"/>`;
}

// Farmed land seen from a league up: a noise-warped grid of field blocks, each cut
// into strips (paddies) across its long side. A block is one holding, so its strips
// share a planting phase (flooded, green, ripening or stubble). Ditches follow some
// block edges; a farmstead sits at some block corners. where(x, y) limits the area.
// Returns { blocks (the holdings' quads), floors, paths, farmsteads: [[x, y]] }. Put the floors under the roads
// (m.underlay with floorsSvg) so roads and streams cross the fields cleanly.
// kind(x, y, R) may return a block's floor kind (e.g. 'fallow') to override the planting phase.
export function fieldBlocks(frame, rng, { block = [420, 300], strip = [28, 55], where, warp = 0.35, seedNoise, kind = null }) {
  const { R, rnd } = rng;
  const nx = Math.ceil(frame.w / block[0]) + 1, ny = Math.ceil(frame.h / block[1]) + 1;
  const corner = (i, j) => {
    const x = frame.x + i * block[0], y = frame.y + j * block[1];
    const a = (seedNoise.fbm(x / 900, y / 900) - 0.5) * 0.5;                         // grids rotate a little across the land
    return [x + (seedNoise.fbm(x / 300 + 4, y / 300) - 0.5) * block[0] * warp * 2 + a * (y - frame.y) * 0.05, y + (seedNoise.fbm(x / 300, y / 300 + 9) - 0.5) * block[1] * warp * 2];
  };
  const C = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) C.push(corner(i, j));
  const at = (i, j) => C[j * (nx + 1) + i];
  const phases = ['paddy-water', 'paddy', 'paddy2', 'paddy', 'stubble'];
  const floors = [], ditches = [], farmsteads = [], blocks = [];
  const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const A = at(i, j), B = at(i + 1, j), Cc = at(i + 1, j + 1), D = at(i, j + 1);
    const mid = [(A[0] + Cc[0]) / 2, (A[1] + Cc[1]) / 2];
    if (!where(mid[0], mid[1]) || ![A, B, Cc, D].every((p) => where(p[0], p[1]))) continue;
    blocks.push([A, B, Cc, D]);
    const phase = (kind && kind(mid[0], mid[1], R)) || phases[Math.floor(R() * phases.length)];
    const mixed = !phases.includes(phase) ? 0.95 : 0.82;           // fallow blocks stay fallow
    // strips run across the longer side: split along AB/DC or AD/BC
    const along = Math.hypot(B[0] - A[0], B[1] - A[1]) > Math.hypot(D[0] - A[0], D[1] - A[1]);
    const [P0, P1, Q0, Q1] = along ? [A, B, D, Cc] : [A, D, B, Cc];
    const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
    let t = 0;
    while (t < 1) {
      const t1 = Math.min(1, t + rnd(strip[0], strip[1]) / L);
      const t2 = 1 - t1 < (strip[0] * 0.6) / L ? 1 : t1;               // fold a last sliver into this strip
      const quad = [lerp2(P0, P1, t), lerp2(P0, P1, t2), lerp2(Q0, Q1, t2), lerp2(Q0, Q1, t)];
      floors.push({ pts: quad, kind: R() < mixed ? phase : phases[Math.floor(R() * phases.length)] });
      t = t2;
    }
    if (R() < 0.35) ditches.push([A, B]);
    if (R() < 0.2) ditches.push([A, D]);
    if (R() < 0.12) farmsteads.push(A);
  }
  return { blocks, floors, paths: [{ d: ditches.map(([p, q]) => `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''), cls: 'field-ditch' }], farmsteads };
}
