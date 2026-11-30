# API reference

Import everything from `lib/index.mjs` (path relative to your script, e.g.
`'../../lib/index.mjs'`). Points are `[x, y]` arrays in map units (metres), x east,
y south. `rng` is `makeRng(seed)` → `{ R() 0..1, rnd(min, max), pick(array) }`.
Generators return layer bundles `{ roofs, floors, props, trees, walls, paths, vessels, decks }`;
pass them to `m.add(...)`.

Contents: map and output · water · roads · terrain · settlement helpers · building
generators · rural · geometry · vocabulary · looks · symbols · block fabric · CLI

## Map and output

`newMap()` → `m`, a collector. Paint order: ground (raw SVG) → underlay (raw SVG) →
water → roads → floors → paths → walls → props → vessels → roofs → trees → bridges →
overlay (raw SVG) → labels → cartouche, compass.

- `m.add(bundle)`; `m.ground.push(svgString)`; `m.underlay.push(svgString)`; `m.overlay.push(svgString)`
- `m.addWater(line, halfWidth, { marsh })` stream/ditch; `m.addWaterTest((x, y) => bool)` mark any area wet for the audit
- `m.addRoad(line, width)`; `m.addBridge(p1, p2, width, major)` (p1, p2 on either bank, a little past the water)
- `m.addLabel(text, x, y, { size, anchor: 'middle'|'start'|'end', italic, rotate })`; size in map units, default min(frame)/60
- `m.roofs.push({ pts, tone, hipped })`, `m.floors.push({ pts, kind })`, `m.props.push({ kind, x, y, ang, r, s })`,
  `m.trees.push([x, y, radius])`, `m.vessels.push({ x, y, ang, kind })`, `m.walls.push(ring)` (compound wall line),
  `m.paths.push({ d, cls, w })` (SVG path data + class)

`await finishMap(m, opts)` writes `out/<name>/` and returns `{ svg, squares, report, outDir }`.

| option | meaning |
|---|---|
| `name`, `frame: { x, y, w, h }` | required |
| `square` or `squareFeet` | map units per grid square (20 = 20 m), or feet (5) |
| `pxPerSquare` | default 70 (Roll20 native) |
| `title`, `subtitle` | cartouche text |
| `scaleMetres` / `scaleFeet` | scale bar length; default a round number near 1/5 of the frame |
| `legend: [{ label, swatch }]` | swatch is SVG in a 24 × 10 box, e.g. `'<rect width="24" height="10" class="floor-paddy"/>'` |
| `cartouche` | `'bl'` (default), `'tl'`, `'tr'`, `'br'`, or `false` |
| `compass`, `neatline`, `grain` | default true |
| `mode` | `'atlas'` (painted), `'ink'` (greyscale), `'flat'` (flat plan) |
| `lineScale` | stroke-width factor; default shrinks below 5 m squares |
| `pins: [{ title, at, notes, gmNotes }]` | written to `<name>-pins.json` in Roll20 page pixels |
| `outDir`, `png`, `draft` | output folder; also write a PNG; skip full JPG/UVTT (`--draft` on the command line does the same) |

`insetSvg({ file, x, y, w, h, target, caption })` → SVG for `m.overlay` (another map's image framed on this one).

## Water (`lib/water.mjs`)

- `river({ centre, width, seed, wave, amp, calm: [{ at, r }], bankJitter })` → `{ poly, left, right, centre, width, inside(x,y), dist(x,y) }`.
  `width` may be `(s, p) => metres`. `calm` holds the course straight near bridges and quays.
- `lake({ centre, radius | [rx, ry], ring, rotate, seed, ragged })` → `{ poly, centre, radius, inside, dist }`
- `drawRiver(m, river, rng, { shoal, flow, flowSkip })`, `drawLake(m, lake, rng, { reeds })` draw and register water.
- Small ponds inside a village: push `{ pts: lake.poly, kind: 'pond' }` as a floor and `m.addWaterTest(lake.inside)`.

## Roads (`lib/roads.mjs`)

`buildRoads([{ id, w, pts, branch?: { from, at }, end?: { to } }], { segs })` → `Map id → { line, w }`.
A branch starts on its parent's centreline nearest `at` and curves out; `end.to` snaps the
last point onto another road. List parents first. `nearestOnLine(line, p)` → `{ pt, d, i, tan }`.

## Terrain (`lib/terrain.mjs`)

- `makeNoise(seed)` → `{ n2(x, y), fbm(x, y, octaves) }` value noise in 0..1. Divide coordinates by a wavelength in metres.
- `landscapePng(frame, pxW, pxH, { height, cover, relief, canopy, step })` → PNG Buffer. Push as
  `` `<image href="data:image/png;base64,${png.toString('base64')}" x=.. y=.. width=.. height=.. preserveAspectRatio="none"/>` ``.
  1 px per metre is plenty at town scale; `step: 2-4` speeds big rasters.
- `contours(frame, height, { cell, interval, index, mask })` → `{ minor, major }` path data; classes `contour`, `contour-major`.
- `makeCanopy(seed, cell, (cx, cy, u) => ({ r, rgb, kind }) | null)` → sampler for `landscapePng({ canopy })`: woods as massed crowns at region scale.
- `polylineDistance(line)` → fast `(x, y) => distance`; `insidePoly(ring)` → fast `(x, y) => bool`; `mix(rgbA, rgbB, t)`.

## Settlement helpers (`lib/town.mjs`)

- `makeSpace()` → `{ reserve(poly), addTest(fn), blocked(x, y, pad), plots() }`: what is taken.
- `streetFrontage(m, road, side, rng, { space, from, to, core(x,y), ok(x,y), roadsAvoid, fill, coreFill, frontage, coreFrontage, depth, coreDepth, tones, coreTones })` → count.
  Lines one side (+1/−1) of a road with plots facing it: shophouses where `core` is true, long
  burgage plots elsewhere. `from`/`to` are metres along the road; `ok` limits where (e.g. a radius round the centre).
- `shopHouse(front, t, n, frontage, depth, rng)`; `alongLine(line, from, s)` → `{ p, t, n }` (point s metres along a road from the point nearest `from`).
- `enclosure(points, { pad, wobble, scale, hug, seed })` → ring wrapping points (e.g. `space.plots().flat()`); `hug` 0..1 shrink-wraps.
- `blob({ centre, radius | [rx, ry], lobes, ragged, rotate, seed })` → a ragged closed ring: clearings, woods, greens, a planned wall line.
- `lineCrossings(line, ring)` → gate points. `convexHull(points)`.
- `townWall(ring, { gates, gateGap, thick, towerEvery, towerR })` stone wall with towers and gatehouses.
- `scatterTrees(m, frame, rng, { tries, density(x,y), blocked(x,y), radius })`.
- `farmFields(m, frame, rng, { where(x,y), block, strip, fallow, kinds, seed })` bunded field blocks under the roads.
- `strip(line, halfWidth, kind)` a ribbon floor (beach, towpath, quay edge).

## Building generators (`lib/urban.mjs`)

Compounds take a polygon and its box: `f(poly, polyObb(poly), rng)`:
`templeCompound` (walled precinct, hall, stupa, cells, fig), `marketSquare` (plaza, well, stalls),
`granaryYard` (silos, shed), `gardenMansion` (walled house, wings, pond, garden).

Others: `housePlot(c, angDeg, w, d, rng, { tone, yard, extras })` single farmhouse with yard ·
`burgagePlot(front, t, n, frontage, depth, rng)` · `shackInfill(poly, rng)` dense poor quarter ·
`stiltWaterfront(shoreLine, isWater(p), rng, { step, clear, avoid })` pile houses over water ·
`dressCanal(line, halfW, rng)` canal-side life · `periUrbanFringe(edge, outward(p), rng)` gardens, kilns, orchards beyond a city edge ·
`rampartRemnant(line, rng, { gates })` old earth bank · `avenueTrees(line, rng)` · `carveSoi(block, poly, rng)` dead-end lane ·
`hedgeWall(ring, { gates, gateGap, hw, kind: 'thorn'|'palisade', tick })` · `bambooThicket(c, radius, rng, count)` ·
`stripedPlot(c, t, n, width, depth, { rowW, kinds })` · `grassTufts(frame, rng, { count, size, mask })` ·
`walkPolyline(line, step)` → `[{ p, t, n }]` points along a line.

## Rural (`lib/rural.mjs`)

`fieldBlocks(...)` (used by `farmFields`) · `drownedPaddies(poly, rng, { axis, cellL, cellW, state(x,y,u) → 'water'|'reeds'|'mud' })` → SVG (flooded or overgrown fields) ·
`marshSymbols(frame, rng, { count, size, where })` → SVG · `fishTraps([[x, y, angDeg]], { size })` → SVG.

## Geometry (`lib/geom.mjs`)

`add sub mul len norm dot cross lerp` · `orientedRect(c, u, v, halfU, halfV)` · `octPoly(c, r)` ·
`polyObb(poly)` → `{ uAxis, vAxis, uMin, vMin, w, h }` · `polyCentroid` `polyAreaSigned` `pointInPoly(pt, poly)` ·
`clipPolyToPoly` `clipPolyHalfPlane` `insetPolygonByEdges` · `overlapArea(a, b)` (exact shared area, convex or not) `triangulate` `isConvex` `segmentsCross` `ringsCross(a, b)` · `sampleSpline` `sampleSplineCentripetal(pts, segs, closed)` ·
`resampleLine(pts, step)` · `meanderLine(pts, { step, wave, amp(s, p), phase })` · `ribbonPoly(line, halfW)` ·
`offsetPolyline(line, dist, side)` · `ringToPath` `lineToPath` (SVG path data).

## Vocabulary

`node bin/atlas.mjs kinds` prints the live lists. Floor kinds:
plaza, stall, farmyard, beaten-earth, garden, garden-plot, bed, bed2, pond, deck, planks, stone, cobbles,
rubble, sand, mud, scrub, reeds, paddy, paddy2, paddy-water, stubble, fallow, granary-yard, kiln-yard, wat,
lane, rampart, grave, cremation, basalt-court, thorn-wall, palisade-wall, meadow.
Roof tones: thatch, roofA-roofD (tiles), slate, indigo, verdigris, vault, godown, godown2, inner, inner2,
shrine, tannery, ruin (roofless, dashed). Props: well, steps, crates, barrels, cart, rubble, tower, waterwheel, crane,
slipway, rack, kettle, kiln, kiln-lg, lime-heap, pens, stupa, silo, bamboo, haystack, pile. Most props are
town-scale symbols (crates ~9 m); on battle maps pass `s` (0.3) or use barrels, cart, rubble, tower at true size.
Vessels: sampan, barge, junk, bigjunk. `waterwheel` (r ≈ 2.2 m, true scale) for mills.

## Looks (`lib/look.mjs`, `lib/looks/*.mjs`)

`await useLook('grim')` (or a look object) before the terrain renders; `lookArg()` reads `--look` from
the command line. `ground('meadow')` / `canopyColor('forest')` give the current look's colours for
`cover()` and canopies. Ground types: meadow, dry, lush, wet, sand, earth, forest, forestDeep, scrub.
`rolesCss(roles)` expands roles to CSS; `contrast(a, b)`, `lookWarnings()` check legibility.
Shipped: atlas (default), grim, soot, survey, kambara.

## Symbols (`lib/symbols.mjs`, `lib/symbols/*.mjs`)

`await useSymbols('grim')`, or `symbols: 'grim'` in a look. `symbols()` gives the active drawing
functions and `propKinds`. `propTransform(p)` makes the transform attribute for a prop drawing.
grim adds props: `dead-tree` (r), `gibbet`, `headstone`, `grave-mound`, `ruined-tower` (r), `pyre` (r),
and draws `ruin` roofs as broken walls. Base props now include `lamp` (r = glow radius) and `chimney`.

## Block fabric (`lib/fabric/blocks.mjs`, forms in `lib/forms/`)

- `streetGrid(area, { spacing: [u, v], angle, warp, merge, seed, street, mainStreet, mainEvery, canals, canalHW, quay, exclude, excludeAreas })`
  → `{ blocks, streets, canals, bridges }`. `canals`: lattice columns as an array or `(i) => bool`.
  `area` and `excludeAreas` (rings: a park, a castle yard) are tested exactly; `exclude(x, y)` is only
  sampled 7 × 7 per cell, so pass anything thinner than about a seventh of a cell as a ring.
- `drawStreets(m, G)`: streets, canals with stone quays, bridges.
- `fillBlocks(m, blocks, rng, form)` → `{ roofs, lots }`: lots facing the streets, court behind.
- `approaches(G, farPoints, w)` → roads from outside to the nearest main street (for gates).
- Forms: `terrace`, `old-town`, `suburb`, `downtown` (`import terrace from '../../lib/forms/terrace.mjs'`).

## CLI (`bin/atlas.mjs`)

`new <name> ["Title"]` · `add <look|symbols|form|generator|fabric> <name>` · `view <svg> [x y w h] [--grid] [--width] [--out]`
· `sheet <svg>` · `palette <image> [k]` · `kinds [--symbols name]`.
