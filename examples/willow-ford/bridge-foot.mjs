// ============================================================================
// WILLOW FORD — battle map of the bridge foot: 48 x 32 squares of 5 ft, drawn
// from the same world as the town map, so every house here is a house there.
//   node examples/willow-ford/bridge-foot.mjs [--draft]
// At this scale the library's town-level drawing is not enough, so this frame adds
// its own detail as SVG: flagstones and coping on the bridge, a paved bridgehead,
// river stairs and mooring posts, and clutter (barrels, carts, crates, rubble).
// That is the pattern for battle maps: library for land, water, houses and export;
// your own SVG for the close-up texture.
// ============================================================================
import { makeRng, newMap, finishMap, landscapePng, drawRiver, grassTufts, scatterTrees, FEET, add, sub, mul, norm, len, orientedRect, ringToPath } from '../../lib/index.mjs';
import { RIVER, EAST_BANK, ROAD_LIST, BRIDGE_E, BRIDGE_W, BRIDGE_Y, height, cover, buildTown, dWater } from './world.mjs';

const SQ = 5 * FEET;
const FRAME = { x: BRIDGE_E[0] - 14, y: BRIDGE_Y - 16 * SQ, w: 48 * SQ, h: 32 * SQ };
const rng = makeRng(5150);                      // same seed as town.mjs: the same houses
const m = newMap();
const f1 = (v) => v.toFixed(2);

const png = landscapePng(FRAME, 48 * 35, 32 * 35, { height, cover, relief: 0.9, step: 4 });
m.ground.push(`<image href="data:image/png;base64,${png.toString('base64')}" x="${FRAME.x}" y="${FRAME.y}" width="${FRAME.w}" height="${FRAME.h}" preserveAspectRatio="none"/>`);
drawRiver(m, RIVER, rng, { flowSkip: [{ at: [262, BRIDGE_Y], r: 40 }] });
const T = buildTown(m, rng);
for (const r of ROAD_LIST) m.addRoad(r.line, r.w);
const B1 = [BRIDGE_W[0] - 14, BRIDGE_Y + 1], B2 = [BRIDGE_E[0] + 14, BRIDGE_Y], BW = 9;
m.addBridge(B1, B2, BW, true);

// --- custom close-scale detail (this frame only) ---------------------------------
// bridge: flagstone courses across the deck with staggered joints, coping blocks on both parapets
{
  const t = norm(sub(B2, B1)), n = [-t[1], t[0]], L = len(sub(B2, B1));
  let d = '', cope = '';
  for (let s = 0.4, row = 0; s < L; s += 0.75, row++) {
    const a = add(B1, mul(t, s));
    d += `M${f1(a[0] + n[0] * BW * 0.44)} ${f1(a[1] + n[1] * BW * 0.44)}L${f1(a[0] - n[0] * BW * 0.44)} ${f1(a[1] - n[1] * BW * 0.44)}`;
    for (let k = (row % 2) * 0.6 - BW * 0.44; k < BW * 0.44; k += 1.2) { const q = add(a, mul(n, k)); d += `M${f1(q[0])} ${f1(q[1])}L${f1(q[0] + t[0] * 0.75)} ${f1(q[1] + t[1] * 0.75)}`; }
  }
  for (const side of [1, -1]) for (let s = 0; s < L - 1; s += 1.3) cope += ringToPath(orientedRect(add(B1, add(mul(t, s + 0.6), mul(n, side * (BW / 2 - 0.25)))), t, n, 0.6, 0.3));
  m.overlay.push(`<path d="${d}" fill="none" stroke="#a8977a" stroke-width=".07"/><path d="${cope}" fill="#cfc2a4" stroke="#4c3d29" stroke-width=".08"/>`);
}
// paved bridgehead: cobbles where the road leaves the bridge
{
  const c = add(B2, [6, 0]), apron = orientedRect(c, [1, 0], [0, 1], 7, 7.5);
  m.floors.push({ pts: apron, kind: 'cobbles' });
  let d = '';
  for (let y = c[1] - 7.3, row = 0; y < c[1] + 7.3; y += 0.45, row++) for (let x = c[0] - 6.8 + (row % 2) * 0.25; x < c[0] + 6.8; x += 0.5) d += `M${f1(x)} ${f1(y)}h.38v.3h-.38z`;
  m.overlay.push(`<path d="${d}" fill="none" stroke="#9c8c6c" stroke-width=".04"/>`);
}
// river stairs down to the water north of the bridge, mooring posts and two boats
{
  // the bank runs north-south here (the river is held straight at the bridge); water to the west
  const bankX = (y) => { let x = BRIDGE_E[0]; while (RIVER.inside(x + 0.25, y)) x += 0.25; while (!RIVER.inside(x - 0.25, y)) x -= 0.25; return x; };
  const p = [bankX(BRIDGE_Y - 16), BRIDGE_Y - 16], t = [0, 1], n = [1, 0];
  const st = add(p, mul(n, -0.4));
  m.floors.push({ pts: orientedRect(st, t, n, 1.6, 2.2), kind: 'stone' });
  let d = '';
  for (let k = -2; k <= 2.2; k += 0.45) { const q = add(st, mul(n, k)); d += `M${f1(q[0] - t[0] * 1.6)} ${f1(q[1] - t[1] * 1.6)}L${f1(q[0] + t[0] * 1.6)} ${f1(q[1] + t[1] * 1.6)}`; }
  m.overlay.push(`<path d="${d}" fill="none" stroke="#6d6252" stroke-width=".06"/>`);
  for (let y = FRAME.y + 2; y < FRAME.y + FRAME.h - 2; y += 2.6) if (Math.abs(y - BRIDGE_Y) > 7 && Math.abs(y - p[1]) > 3) m.props.push({ kind: 'pile', x: bankX(y) - 0.5, y, ang: 0, r: 0.22 });
  m.vessels.push({ x: p[0] - 3.5, y: p[1] - 2, ang: 95, kind: 'sampan' }, { x: p[0] - 4.5, y: BRIDGE_Y + 12, ang: 82, kind: 'barge' });
}
// clutter on the open ground: true-size barrels and carts, crates shrunk from their town symbol
const local = makeRng(77);
const onRoad = (x, y, pad = 0) => ROAD_LIST.some((r) => r.d(x, y) < r.w / 2 + pad);
for (let k = 0; k < 120; k++) {
  const x = FRAME.x + local.R() * FRAME.w, y = FRAME.y + local.R() * FRAME.h;
  if (dWater(x, y) < 1 || T.space.blocked(x, y) || onRoad(x, y, 0.5) || Math.hypot(x - B2[0] - 6, y - B2[1]) < 9) continue;
  const roll = local.R();
  if (roll < 0.4) m.props.push({ kind: 'barrels', x, y, ang: local.rnd(0, 360) });
  else if (roll < 0.6) m.props.push({ kind: 'crates', x, y, ang: local.rnd(0, 360), s: 0.3 });
  else if (roll < 0.72) m.props.push({ kind: 'cart', x, y, ang: local.rnd(0, 360) });
  else m.props.push({ kind: 'rubble', x, y, ang: local.rnd(0, 360), r: 0.9 });
}
m.add(grassTufts(FRAME, local, { count: 3500, size: 0.5, mask: (x, y) => dWater(x, y) < 0.5 || onRoad(x, y) || T.space.blocked(x, y) }));
scatterTrees(m, FRAME, local, { tries: 80, radius: [2, 3.5], blocked: (x, y) => dWater(x, y) < 2 || onRoad(x, y, 1) || T.space.blocked(x, y, 1), density: () => 0.5 });

m.addLabel('to the market', FRAME.x + FRAME.w - 1, BRIDGE_Y - 5.5, { size: 1.4, anchor: 'end' });
m.addLabel('river stairs', BRIDGE_E[0] + 2, BRIDGE_Y - 18, { size: 1.1, italic: true, anchor: 'start' });

await finishMap(m, { name: 'willow-ford-bridge-foot', frame: FRAME, squareFeet: 5, title: 'The Bridge Foot', subtitle: 'Willow Ford', cartouche: 'bl' });
