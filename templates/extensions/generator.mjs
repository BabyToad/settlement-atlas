// __NAME__ — a building or compound generator. Made with `atlas add generator __NAME__`.
// A generator takes geometry and a seeded rng and returns plain layers:
//   { roofs: [{ pts, tone, hipped }], floors: [{ pts, kind }], props: [{ kind, x, y, ang }],
//     trees: [[x, y, r]], walls: [ring], paths: [{ d, cls }] }
// The world calls it and merges the result with m.add(...). Units are metres.
// Worked examples: templeCompound, marketSquare, granaryYard in lib/urban.mjs.
// This starter draws a walled yard with a hall along its back and a gate: replace it.
// Geom is capitalised so no extension name (always lowercase) can collide with it.
import * as Geom from '../geom.mjs';

export function __CAMEL__(poly, obb, rng, { tone = 'roofB' } = {}) {
  const { uAxis: u, vAxis: v, uMin, vMin, w, h } = obb;
  const at = (fu, fv) => Geom.add(Geom.mul(u, uMin + w * fu), Geom.mul(v, vMin + h * fv));
  return {
    floors: [{ pts: poly, kind: 'beaten-earth' }],
    walls: [poly],
    roofs: [{ pts: Geom.orientedRect(at(0.5, 0.78), u, v, w * 0.38, h * 0.14), tone, hipped: true }],
    props: [{ kind: 'well', x: at(0.5, 0.4)[0], y: at(0.5, 0.4)[1], ang: 0 }],
    trees: [[...at(0.2, 0.3), rng.rnd(3, 5)]],
  };
}
