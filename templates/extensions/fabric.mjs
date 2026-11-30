// __NAME__ — a fabric generator (how streets and blocks fill an area). Made with `atlas add fabric __NAME__`.
// A fabric takes an area ring and returns { streets: [{ line, w }], blocks: [ring] }; draw the
// streets with m.addRoad and fill the blocks with fillBlocks(m, blocks, rng, form) from
// lib/fabric/blocks.mjs (or your own filler). Worked example: lib/fabric/blocks.mjs (street lattice).
// This starter makes a radial town: streets from the centre to the area's corners, blocks between.
// Geom is capitalised so no extension name (always lowercase) can collide with it.
import * as Geom from '../geom.mjs';

export function __CAMEL__(area, { street = 6, spokes = 8 } = {}) {
  const c = Geom.polyCentroid(area), step = Math.max(1, Math.floor(area.length / spokes));
  const tips = area.filter((_, i) => i % step === 0);
  const streets = tips.map((t) => ({ line: [c, t], w: street }));
  const blocks = [];
  tips.forEach((t, i) => {
    const t2 = tips[(i + 1) % tips.length];
    for (const [a, b] of [[0.15, 0.55], [0.6, 0.95]]) {
      const ring = [Geom.lerp(c, t, a), Geom.lerp(c, t, b), Geom.lerp(c, t2, b), Geom.lerp(c, t2, a)];
      const blk = Geom.insetPolygonByEdges(ring, street / 2 + 0.5);
      if (blk) blocks.push(blk);
    }
  });
  return { streets, blocks };
}
