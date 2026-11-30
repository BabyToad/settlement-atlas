---
name: settlement-atlas
description: Makes scale-true, top-down maps of places for tabletop games (towns, villages, hamlets, canal cities, walled towns, ruins, battle maps at 5 ft squares, river valleys) with this repo's procedural Node engine, and exports them for Roll20 and other VTTs (.uvtt, JPG, pins). The engine is meant to be changed: add looks, symbol sets, building forms and street generators when a request needs them. Use when asked to make, change, extend or export a map of a settlement, district or battle site.
license: MIT (code); fonts SIL OFL
compatibility: Node 20+ and pnpm, in a checkout of the settlement-atlas repository. No browser or network needed after install.
---

# Settlement atlas

A small codebase that draws maps of places from code, plus this guide to using **and
changing** it. The shipped looks, symbols, building forms and street generators are worked
examples, not a menu. When a request needs something they do not cover (a desert town, a
fjord village, a neon city), write it: a new look, a new symbol set, a new generator. That is
the expected way to use this repo, and the audit and contact sheet are there so you can
change things boldly and still check your work.

## How it is put together

| Layer | What it decides | Where | Add your own |
|---|---|---|---|
| world | geography and buildings of one place, in metres | `maps/<name>/world.mjs` | `atlas new <name>` |
| frame | one view of a world: extent, scale, labels, export | `maps/<name>/map.mjs` | another frame file |
| fabric | how streets and blocks fill land | `streetFrontage` (lib/town), `lib/fabric/*.mjs` | `atlas add fabric <name>` |
| forms | what gets built on the lots (sizes, roofs, courts) | `lib/forms/*.mjs` | `atlas add form <name>` |
| generators | special buildings and compounds | `lib/urban.mjs`, `lib/generators/*.mjs` | `atlas add generator <name>` |
| symbols | how things are drawn (trees, roofs, props) | `lib/render.mjs`, `lib/symbols/*.mjs` | `atlas add symbols <name>` |
| look | paint: colours, fonts, paper, line, relief | `lib/style.mjs`, `lib/looks/*.mjs` | `atlas add look <name>` |
| checks | audit (WARN lines), contact sheet, tests | `lib/audit.mjs`, `lib/sheet.mjs`, `test/` | add a check |

`node bin/atlas.mjs add <kind> <name>` writes a working starter file in the right folder;
there is nothing to register. [references/architecture.md](references/architecture.md)
explains every seam and walks through how the existing extensions were added.

## 0. Check the setup (once)

```
node --version                       # 20 or newer
pnpm install --frozen-lockfile       # pnpm 10 (tested 10.28.0); npm cannot read the lockfile
node examples/thornhedge/hamlet.mjs --draft
```

The last line prints `look at: out/thornhedge/thornhedge-sheet.png`. Open that PNG with your
image tool. If you cannot view images, say so: judging the render by eye is part of the job.

## 1. Turn the request into a brief

| Map is for | Square | Frame (typical) | pxPerSquare |
|---|---|---|---|
| battle / encounter | 5 ft (`squareFeet: 5`) | 25-50 squares a side | 70 |
| hamlet, village | 20-25 m | 400-900 m | 70 |
| town, city district | 10-20 m | 0.5-1.6 km | 70 |
| valley, hex | 250-500 m | 3-10 km | 150-200 |

- About 5 people per house: 200 people is 35-45 houses; 1,500 is 250-300 dwellings.
- Frame sides are whole multiples of the square; the long side stays under 10,000 px.
- Decide the **kind of place** and which layers it needs. A village strung along roads uses
  the shipped fabric; a dense city, canal district, walled town or modern grid uses the block
  fabric; a setting none of the looks, symbols or forms fit needs new ones (section 3).
- Name the features asked for and where they sit. Invent the rest; say what you invented.

## 2. Build the world

```
node bin/atlas.mjs new <name> "Title"     # maps/<name>/world.mjs + map.mjs, runs as is
node maps/<name>/map.mjs --draft
```

Write `world.mjs` in this order; each step uses the earlier ones:

1. **Water**: `river`, `lake`, or a stream (`meanderLine` + `m.addWater`). Run lines past the frame.
2. **Sites**: named points for the places that matter.
3. **Roads**: one `buildRoads` network (parents before branches), or for a dense town the
   lattice from `streetGrid(area, ...)` plus `approaches(...)` from outside.
4. **Terrain**: `height(x, y)` and `cover(x, y, h)`; cover mixes `ground('meadow')`,
   `ground('dry')` and friends, so any look can repaint it.
5. **Reserved areas**: footprints for compounds so houses keep out (`makeSpace`).
6. **Builder**: compounds (`templeCompound`, `marketSquare`, your own generators), then the
   houses: `streetFrontage` along roads for villages, or `fillBlocks(m, blocks, rng, form)`
   for blocks; walls with `enclosure` + `lineCrossings` + `townWall` / `hedgeWall`.
7. **Land use**: `farmFields`, `scatterTrees`, canopy (`makeCanopy`) for woods.

The frame (`map.mjs`) chooses the look (`await useLook(...)` first: ground colours are read
while the terrain renders), the frame and square, draws terrain, calls the builder, adds labels,
and calls `finishMap`. More frames of the same world (a battle map of one corner, the valley
around it) read the same world with the same seed.

Examples to copy from: `willow-ford/` (river town; town, 5 ft battle map and valley frames;
`--look grim|soot|survey|kambara`), `thornhedge/` (hedged hamlet; `--look grim --forms blighted`),
`gloamwater/` (canal district, block fabric, soot look), `harrowgate/` (walled old town grown
from blocks), `fairview/` (modern grid, survey look). API: [references/api.md](references/api.md);
patterns: [references/recipes.md](references/recipes.md).

## 3. When nothing shipped fits: extend it

Pick the **lowest layer that fixes the problem**, then add a file:

- Wrong colours, fonts or mood, right shapes: a **look** (`atlas add look`). From a reference
  image: `atlas palette <image> 8`. See [references/looks.md](references/looks.md).
- Wrong drawings (trees should be palms, roofs should be flat domes, the setting needs
  gibbets or neon signs): a **symbol set** (`atlas add symbols`), optionally named in your look.
- Wrong buildings on the lots (courtyard houses, longhouses, tenements): a **form**
  (`atlas add form`) for block-filled towns, or a **generator** (`atlas add generator`) for a
  special building, a caravanserai, a longhouse, a factory.
- Wrong street pattern (radial, terraced hillside, canals everywhere, a planned grid): a
  **fabric** (`atlas add fabric`), or new numbers for `streetGrid`.

Then render, look, run `pnpm test` (it renders every shipped look, symbol set, form and
starter), and keep the base working. Prefer a new file over editing a shared one; when the
shared engine itself is wrong for your setting, change it and say so. Describe in your
handover what you added and how someone would use it again.

## 4. Render, look, fix (the loop)

```
node maps/<name>/map.mjs --draft      # ~10 s; skips the full-size JPG and .uvtt
```

Each run writes `out/<name>/`: `<name>-sheet.png` (whole map with a coordinate grid, plus
close-ups), `-preview.jpg`, `-report.json`, `.svg`, and prints `WARN` lines. Every round:
open the sheet, read the warnings, check [references/judging.md](references/judging.md), and
fix causes, not symptoms. Zoom with `node bin/atlas.mjs view out/<name>/<name>.svg x y w h --grid`.
Three to six rounds is normal. Common faults: wrong units, houses in water or on roads, circles
for walls and clearings, labels colliding, empty frame edges, roads ending nowhere, the wrong
*kind* of place (fix the layer, not the paint).

## 5. Export and hand over

```
node maps/<name>/map.mjs              # full JPG + Roll20 .uvtt (+ pins JSON)
```

Tell the user the files (paths on disk; never claim an image is "attached" unless your tool
attached it), the grid (squares × squares at what size), the import steps in
[references/roll20.md](references/roll20.md), what you invented, and what you added to the
engine (new files, changed files). If you could not write files or run node, say so plainly.

## Rules of thumb

- **No circles or ellipses** for anything that grew: walls, hedges, clearings, woods, town
  edges. Use `enclosure(...)` round what is inside, `blob(...)` for free shapes, noise in every
  boundary, and block fabric rather than ring roads for towns.
- Units are metres (x east, y south); buildings at true size (houses 6-12 m, halls 15-30 m).
  Props are true size too; on 20-25 m maps scale small ones with `s: 2-3` so they read.
- Same seed, same map. Change `makeRng(seed)` for another arrangement; keep it once liked.
- Never hand-place hundreds of buildings; place generators along roads or into blocks and let
  the space index and the audit keep them apart.
