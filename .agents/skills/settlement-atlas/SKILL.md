---
name: settlement-atlas
description: Makes scale-true, top-down maps of places for tabletop games (towns, villages, hamlets, landings, ruins, battle maps at 5 ft squares, river valleys) with this repo's procedural Node engine, and exports them for Roll20 and other VTTs (.uvtt, JPG, pins). Use when asked to make, change, extend or export a map of a settlement, district or battle site.
license: MIT (code); fonts SIL OFL
compatibility: Node 20+ and pnpm, in a checkout of the settlement-atlas repository. No browser or network needed after install.
---

# Settlement atlas

You write two small JavaScript modules per place and the engine draws them in a
painted-atlas style: a **world module** (geography and buildings, once, in metres)
and one or more **frame scripts** (views of that world at a chosen scale). You
then **look at the render**, fix what is wrong, and export.

## 0. Check the setup (once)

```
node --version                       # 20 or newer
pnpm install --frozen-lockfile       # pnpm 10 (tested 10.28.0); npm cannot read the lockfile
node examples/thornhedge/hamlet.mjs --draft
```

The last line prints a summary and `look at: out/thornhedge/thornhedge-sheet.png`.
Open that PNG with your image-viewing tool. If you cannot view images, say so to
the user: judging the render by eye is part of this job.

## 1. Turn the request into a brief

Decide and write down before coding (ask only if the request leaves the purpose open):

| Map is for | Square | Frame (typical) | pxPerSquare |
|---|---|---|---|
| battle / encounter | 5 ft (`squareFeet: 5`) | 25-50 squares a side | 70 |
| hamlet, village | 20-25 m | 400-900 m | 70 |
| town | 20 m | 1-1.6 km | 70 |
| district, valley, hex | 250-500 m | 3-10 km | 150-200 |

- Size: about 5 people per house. 200 people is about 35-45 houses; 1,500 is
  250-300 dwellings, denser at the centre.
- Frame width and height must be whole multiples of the square. Keep the long side
  under 10,000 px (squares × pxPerSquare).
- Name the features the request asks for (temple, wall, pier, mill...) and where they
  sit relative to water and roads. Invent the rest; say what you invented.

## 2. Scaffold and build the world

```
node bin/atlas.mjs new <name> "Title"     # maps/<name>/world.mjs + map.mjs, runs as is
node maps/<name>/map.mjs --draft
```

Rewrite `world.mjs` in this order. Each step uses the earlier ones:

1. **Water**: `river({ centre, width, calm })`, `lake({ centre, radius })`, or a stream
   (`meanderLine` + `m.addWater`). Run lines past every frame edge.
2. **Sites**: named points for the places that matter (`SITES`).
3. **Roads**: one `buildRoads` network; branches name their parent and leave it as
   curves. Parent before branch. Attach `r.d = polylineDistance(r.line)` for distance tests.
4. **Terrain**: `height(x, y)` in metres and `cover(x, y, h)` → RGB, from noise plus
   distance to water and the settlement. Low ground by water, a rise for a temple.
5. **Reserved areas**: compound footprints (`orientedRect`) so houses keep out.
6. **Builder** `build(m, rng)`: compounds (`templeCompound`, `marketSquare`,
   `gardenMansion`, `granaryYard`...), then houses with `streetFrontage` along roads
   (it faces them to the road and avoids water, roads and taken ground via `makeSpace`),
   walls with `enclosure` + `lineCrossings` + `townWall` / `hedgeWall`, then
   `for (const r of m.roofs) space.reserve(r.pts)` before any trees.
7. **Land use**: fields (`farmFields` with a `where` test), trees (`scatterTrees` with
   a density function), for region frames a canopy (`makeCanopy`).

The frame script picks the frame, renders the terrain raster, calls the builder,
adds roads and bridges, labels, legend and pins, and calls `finishMap`. Add more
frames later (a 5 ft battle map of one corner, a valley around it) by drawing the
same world with the same seed.

Read [references/api.md](references/api.md) for every function and option, and
[references/recipes.md](references/recipes.md) for shore villages, walled towns,
ruins, battle maps and region maps. Copy patterns from `examples/`:
`willow-ford/` (river town: `world.mjs` + `town.mjs`, `bridge-foot.mjs` at 5 ft,
`valley.mjs` at region scale) and `thornhedge/` (hedged hamlet).

## 3. Render, look, fix (the loop)

```
node maps/<name>/map.mjs --draft      # ~10 s; skips the full-size JPG and .uvtt
```

Each run writes `out/<name>/`: `<name>-sheet.png` (whole map with a coordinate grid,
plus three close-ups), `-preview.jpg`, `-report.json`, `.svg`, and prints `WARN` lines.

Every round: **open the sheet image**, read the warnings, then check against
[references/judging.md](references/judging.md). Fix the cause in the world or frame,
not the symptom. Use `node bin/atlas.mjs view out/<name>/<name>.svg x y w h --grid`
to zoom on a spot in map units. Stop when the warnings are gone (or explained) and the
judging checklist passes; three to six rounds is normal.

The common faults: a giant or tiny map (wrong units), houses in the water or on a road,
everything on a grid or a circle, labels on top of each other or too small to read,
an empty frame edge, roads that end nowhere.

## 4. Export and hand over

```
node maps/<name>/map.mjs              # full JPG + Roll20 .uvtt (+ pins JSON)
```

Tell the user the files (paths on disk; never say an image is "attached" unless your
tool really attached one), the grid (squares × squares at what size) and the import
steps in [references/roll20.md](references/roll20.md). Say which features you invented.
If you could not write files or run node, say so plainly instead of describing a map.
Keep `out/` out of commits unless the user wants the images versioned.

## Rules of thumb

- **No circles, ellipses or straight-edged blobs** for anything that grew: walls,
  hedges, clearings, woods, field areas, the edge of a town. Use `enclosure(...)` round
  what is inside, `blob({ centre, radius, lobes, ragged })` for a free shape, and noise in
  every boundary function. A perfect ring is the most common fault in agent-made maps.
- Units are metres (x east, y south). Buildings at true size: houses 6-12 m, halls
  15-30 m. The audit warns when the median roof is far off.
- Determinism: same seed, same map. Change `makeRng(seed)` for another arrangement;
  keep it fixed once the user likes one.
- Custom drawing for one map belongs in that map's files: write SVG for anything the
  library lacks (battle-map detail especially). Change `lib/` only for something general
  (a new prop or floor kind, with a rule in `lib/style.mjs`), and say so.
- Never hand-place hundreds of houses with coordinates; place generators along roads
  and shores and let the space index keep them apart.
