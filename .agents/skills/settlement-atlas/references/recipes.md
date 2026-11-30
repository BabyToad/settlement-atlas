# Recipes

Patterns for common requests. Each is a starting arrangement, not a finished map;
render, look and adjust. Code is a sketch: adapt names to your world.

Contents: shore or lakeside village · walled town · dense towns and canal cities · modern towns · dark fantasy · ruins · battle maps · region maps · several frames

## Shore or lakeside village

- Water first: `const L = lake({ centre, radius: [rx, ry], seed })`. The village sits on one
  shore, its back to higher ground: make `height` rise away from `L.dist`.
- A shore lane: a road that follows the shore 15-30 m inland. Build its points from the
  lake ring pushed outward (`offsetPolyline`) or from a few hand-placed points; houses
  line its landward side with `streetFrontage`, and the water side gets boats, drying
  racks (`rack`), a pier (a `deck` floor `orientedRect` out from the bank) and
  `stiltWaterfront(shoreSegment, (p) => L.inside(...p), rng)` where the bank is busy.
- Fishing gear: `fishTraps`, moored `sampan`s at `L.dist` ≈ 3-8 m off the bank, a few `crates`.
- The temple on a rise or a point of land, reserved first; a lane to it.
- Fields or gardens on the landward side only (`where: (x, y) => L.dist(x, y) > 40 && ...`).
- `drawLake(m, L, rng)` in the frame; it registers the water for the audit.

## Walled town

- A town wall hugs the town: houses run to within 15-40 m of it all round, with lanes
  along the inside. A wide empty band inside the wall, or a wall that is a circle, is wrong.
- Lay out roads and the inner compounds first, fill streets with `streetFrontage`
  (`core` near the centre for shophouses) plus back lanes, then wall what you built:
  ```js
  const ring = enclosure(space.plots().flat(), { pad: 14, wobble: 10, hug: 0.3 });
  const gates = ROAD_LIST.flatMap((r) => lineCrossings(r.line, ring));
  m.add(townWall(ring, { gates }));
  ```
  Or shape the wall first with `blob({ centre, radius: [rx, ry], lobes: 4, ragged: 0.2 })`
  (never a circle), then fill it: houses inside with `ok: insidePoly(ring)`, a margin
  (`space.addTest` for the wall band) so nothing straddles it, and enough streets and
  lanes that the inside is built up to the wall.
- Gates where main roads cross; a market at or near the crossing of the main roads;
  outside the gates, a straggle of plots along the roads (a suburb) and fields beyond.
- Streets inside are not concentric rings or a grid: a few lanes branch off the main roads,
  bend with the ground, meet at odd angles and dead-end; the wall then follows that uneven
  built edge. Ring roads make a round town, and the wall comes out round with them.
- A town of ~1,500: ~250-300 dwellings. Narrow core frontages (7-10 m), several streets
  and back lanes, not only the main roads; a second ring of lanes keeps blocks from being hollow.

## Clearings and woods at village scale

- Woods are canopy: `landscapePng(..., { canopy: makeCanopy(seed, 7, treeFn) })` with
  crowns where `forestness(x, y) > 0.5`. Make `forestness` from the distance to a
  `blob(...)` outline plus noise, so the edge is ragged and the clearing is not an ellipse.
  Keep the canopy one consistent colour family; a lighter ring round the clearing looks drawn.
- Stray trees and saplings into the clearing near the edge (`scatterTrees` with density rising
  toward the wood); stumps (`pile` props) where it was cut back.

## Mills

- A watermill sits on a **mill race**: a short straight channel taken off the stream above
  the mill and returning below it (`m.addWater(raceLine, 1.2)`), the mill house straddling
  or beside the race, a `waterwheel` prop on the race (true scale, r 2-3 m, `ang` across
  the flow), a weir line across the main stream (`m.paths` with class `fish-trap` or a
  `stone` floor strip), a yard with `crates`/`cart`, and a track to the road.

## Ruins

- Roofless buildings: `tone: 'ruin'` (dashed outline, grey). Mix with a few intact roofs
  if someone still lives there.
- Broken walls: draw part of a ring with `hedgeWall(ring, { kind: 'palisade', gates: [...many points...] })`
  or `townWall` with extra gate points to break it; scatter `rubble` props along the gaps.
- Overgrowth: trees inside the ruin footprints (the audit allows trees in `ruin` roofs), `scrub` and
  `reeds` floors, `grassTufts` dense. Collapsed decks: `deck` floors cut short, `pile`
  props for stumps of piers standing in water.

## Battle maps (5 ft squares)

- The library draws exteriors at town detail (a roof, a yard). A battle map needs more:
  plank lines on decks, stone courses in walls, broken beams, rope coils, reed clumps,
  puddles, debris. **Draw that detail yourself** as SVG strings in your map's files
  (functions that return `<path>`/`<rect>` markup, pushed to `m.ground`, `m.underlay` or
  `m.overlay`, colours from the same palette), at true size. Use library pieces where they fit
  (terrain raster, water, trees, labels, the export), and do not limit yourself to them.

- `finishMap({ squareFeet: 5, frame })` with `frame.w = squaresW * 5 * FEET`. 25-50
  squares a side. The default line scale thins strokes for you.
- Everything at true size: a cottage 6 × 8 m (4 × 5 squares), a door gap 1 m, a cart 3.5 m,
  barrels 1.3 m, a tree crown radius 2-4 m. Town-scale props need `s: 0.3`.
- Play matters more than prettiness: cover (walls, crates, barrels, trees), open lanes,
  at least two ways in, water or height for variety. Leave 3-5 squares clear at the edges
  where tokens enter.
- Reeds and rough ground at this scale: `reeds` and `scrub` floors in patches (ragged `blob`s),
  plus `marshSymbols(frame, rng, { size: 0.6, count: 2000, where })` along the waterline.
- Terrain raster: one pixel per 5-10 cm is plenty; `landscapePng(frame, squaresW * 35, squaresH * 35, ...)`.
  `grassTufts({ size: 0.4-0.6 })`. Label sparingly, size 1-2 m.
- A battle map of a place you already have: a new frame on the same world with the same
  seed (see `examples/willow-ford/bridge-foot.mjs`), plus close-scale clutter added in that frame only.

## Region maps (250-500 m squares)

- Woods as canopy: `landscapePng(..., { canopy: makeCanopy(seed, cellMetres, treeFn) })`
  where `treeFn` returns a crown where `forestness(x, y)` says so (see `worldCanopy` in
  `examples/willow-ford/world.mjs`). Ragged edges come from noise in `forestness`.
- Fields in big blocks (`block: [300, 220], strip: [30, 55]`) that thin and drop out away
  from settlements. Streams drawn wider than true so they read; roads too.
- Labels 60-130 m high; contours every 4-10 m.

## Several frames, one world

Keep geography and buildings in `world.mjs`; each frame script imports it, builds with
the same seed (`buildTown(m, makeRng(SEED))`), and draws what suits its scale. Never copy
coordinates into a frame: if two maps must agree, they must read the same world.

## Dense towns and canal cities

Use the block fabric, not roads with houses strung along them (`examples/gloamwater`):
`streetGrid(area, { spacing: [50, 40], angle, warp: 0.2-0.4, merge: 0.2-0.35, canals: (i) => i % 3 === 1 })`,
`drawStreets`, then `fillBlocks` with `terrace` or `old-town`. Turn single blocks into a market
(`plaza` floor), a works (yard + sheds + `chimney` props), a church (`templeCompound` or your own
generator) before filling the rest. Run canals on into the river; put a dock road and warehouses
along the bank; `lamp` props along streets for a night look. A walled town: build the blocks first,
then `enclosure(G.blocks.flat(), { pad: 9, hug: 0.25 })` → `townWall`, gates from `approaches(...)`
with `lineCrossings` (`examples/harrowgate`). The warp and merge are what stop it being a grid or a circle.

## Modern towns

The same fabric with straight streets (`warp: 0.03`), wide main streets (12-16 m), `downtown` in
the middle and `suburb` around it, a park block (`garden` floor + trees), `approaches` to the
highways, the `survey` look (`examples/fairview`). For flat roofs set `flat: true` in a form.

## Dark fantasy

`--look grim` brings the grim symbol set (dead trees, conifers). For a blighted place, change the
place itself: ruin a share of roofs (`tone: 'ruin'` draws broken walls), add rubble, a `gibbet`
at the crossroads, a graveyard of `headstone` / `grave-mound`, a `ruined-tower`, a `pyre`, with
`s: 2-3` on 25 m maps (`examples/thornhedge/hamlet.mjs --look grim --forms blighted`).
