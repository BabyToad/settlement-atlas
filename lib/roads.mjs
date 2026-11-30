// ============================================================================
// ROAD NETWORK — roads as smooth curves that actually meet.
// A road is a list of control points sampled as a spline. A branch names its
// parent road and the point where it leaves; its start is snapped onto the
// parent's centreline and eased in along the parent's direction, so the join is
// a curve rather than a kink. Lines are returned for drawing and for placing
// houses and fields along them.
// ============================================================================
import { add, sub, mul, len, norm, dot, sampleSplineCentripetal as sampleSpline } from './geom.mjs';

export function nearestOnLine(line, p) {
  let best = { d: Infinity, i: 0, pt: line[0] };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], ab = sub(b, a), L = dot(ab, ab) || 1;
    const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / L)), q = add(a, mul(ab, t)), d = len(sub(p, q));
    if (d < best.d) best = { d, i, pt: q, tan: norm(ab) };
  }
  return best;
}

// roads: [{ id, pts: [[x,y]...], w, branch?: { from: id, at: [x,y] }, end?: { to: id } }]
// Returns Map id -> { line, w }. Branch ends can also be snapped onto another road (`end.to`).
export function buildRoads(roads, { segs = 6, ease = 0.25 } = {}) {
  const out = new Map();
  for (const r of roads) {
    let pts = r.pts.map((p) => [...p]);
    if (r.branch) {
      const parent = out.get(r.branch.from).line, hit = nearestOnLine(parent, r.branch.at), next = pts[0];
      const dir = norm(sub(next, hit.pt)), t = mul(hit.tan, Math.sign(dot(dir, hit.tan)) || 1);
      const lead = add(hit.pt, mul(norm(add(dir, mul(t, ease * 1.6))), Math.min(len(sub(next, hit.pt)) * 0.3, r.w * 4)));
      pts = [hit.pt, lead, ...pts];
    }
    if (r.end) {
      const target = out.get(r.end.to).line, hit = nearestOnLine(target, pts.at(-1)), prev = pts.at(-1);
      const dir = norm(sub(hit.pt, prev)), t = mul(hit.tan, Math.sign(dot(dir, hit.tan)) || 1);
      pts.push(sub(hit.pt, mul(norm(add(dir, mul(t, ease * 1.6))), Math.min(len(sub(hit.pt, prev)) * 0.4, r.w * 6))), hit.pt);
    }
    out.set(r.id, { line: sampleSpline(pts, segs), w: r.w });
  }
  return out;
}
