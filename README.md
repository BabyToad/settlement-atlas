# settlement-atlas

Painted-atlas maps of towns, villages, landings and battle sites for tabletop games,
drawn by code at true scale and exported for Roll20 and other VTTs. You describe the
place to your coding agent; it writes a small world file, renders, looks at the result,
fixes it, and hands you the map.

![Willow Ford, a river town at 20 m squares](docs/willow-ford-town.jpg)

One place, three views. Willow Ford is a single world model; each map is a frame onto it,
so a house on the town map is the same house on the battle map:

| Town, 20 m squares | Bridge foot, 5 ft squares | Valley, 250 m squares |
|---|---|---|
| ![town](docs/willow-ford-town.jpg) | ![battle map](docs/willow-ford-bridge-foot.jpg) | ![valley](docs/willow-ford-valley.jpg) |

## What you need

- Node.js 20 or newer and pnpm 10 (tested with 10.28.0; `npm install -g pnpm@10.28.0`, or
  `corepack enable`, which picks the version from `package.json`). npm cannot install from
  the pnpm lockfile.
- A coding agent that reads Agent Skills (`SKILL.md`). **Claude Code** and **Codex** find
  the skill in this repo by themselves. Other agents work if you tell them: "read
  `.agents/skills/settlement-atlas/SKILL.md` and follow it". The agent must be able to run
  commands and look at images.
- No browser and no network after install. A draft render takes about ten seconds.

## Set up

```
git clone https://github.com/BabyToad/settlement-atlas.git
cd settlement-atlas
pnpm install --frozen-lockfile
node examples/thornhedge/hamlet.mjs --draft
```

The last command draws an example hamlet into `out/thornhedge/`. Open
`thornhedge-sheet.png` to see it.

## Make a map

Start your agent in this folder and ask for a place, for example:

> Make a fishing village of about 200 people on the north shore of a lake, with a
> temple on a rise. 25 m squares for Roll20.

> Make a 5 ft battle map of a ruined river landing: a broken pier, a burnt warehouse,
> reeds. About 40 × 30 squares.

> Add a battle map of the market square of Willow Ford, same layout as the town map.

It creates `maps/<name>/`, renders to `out/<name>/`, and tells you the grid and the import
steps. Ask for changes in plain words ("move the temple to the hill", "fewer trees", "a
second gate on the east road").

Each map gives you `.jpg` (the image), `.uvtt` (image and grid for Roll20 or Foundry),
`-pins.json` (named points), `.svg` (vector original) and `-sheet.png` (for checking).
Roll20 import steps: `.agents/skills/settlement-atlas/references/roll20.md`.

## Doing it by hand

```
node bin/atlas.mjs new my-village "My Village"   # scaffold maps/my-village/
node maps/my-village/map.mjs --draft             # quick render + contact sheet + audit
node maps/my-village/map.mjs                     # full JPG + .uvtt
node bin/atlas.mjs view out/my-village/my-village.svg 200 150 120 90 --grid   # zoom in
node bin/atlas.mjs kinds                         # floor kinds, roof tones, props
```

A place is one **world module** (water, roads, terrain, buildings, in metres) and one or
more **frame scripts** (a view at a scale). `examples/willow-ford/` has the town, the
battle map and the valley above; `examples/thornhedge/` is a hedged hamlet.

## Change it

The engine is small and meant to be changed, by you or your agent. Paint, drawings, buildings
and street patterns are separate layers, each extended by adding one file:

```
node bin/atlas.mjs add look desert          # colours, fonts, paper     -> lib/looks/desert.mjs
node bin/atlas.mjs add symbols palms        # how things are drawn      -> lib/symbols/palms.mjs
node bin/atlas.mjs add form courtyard       # what gets built on lots   -> lib/forms/courtyard.mjs
node bin/atlas.mjs add generator longhouse  # a special building        -> lib/generators/longhouse.mjs
node bin/atlas.mjs add fabric radial        # a street pattern          -> lib/fabric/radial.mjs
pnpm test                                   # every look, symbol set, form and starter still renders
```

Shipped extensions to learn from: looks `grim`, `soot`, `survey`, `kambara` (derived from a
Hiroshige print with `atlas palette`), the `grim` symbol set (dead trees, ruins, gibbets), the
block fabric with `terrace`, `old-town`, `suburb` and `downtown` forms, and examples for a canal
district (`gloamwater`), a walled old town (`harrowgate`) and a modern grid town (`fairview`).
How they were added: `.agents/skills/settlement-atlas/references/architecture.md`.

## How it was built and benchmarked

The engine began as a private pipeline for one campaign's maps and was rebuilt here to be
general: no campaign content, no browser (rendering is [resvg](https://github.com/linebender/resvg)),
and outputs an agent can check for itself. Every render writes a **contact sheet** (the whole
map with a coordinate grid, plus close-ups of the busiest parts) and an **audit** that flags
houses in water or on roads, overlapping buildings, colliding labels, a grid that does not
divide the frame, and buildings that are not true size. The skill teaches a loop: build,
render, look at the sheet, fix, repeat.

To find out whether a fresh agent can use it, `bench/` gives headless agents a clean clone
and one request each, with nobody answering questions. There were four requests: a lake fishing
village, a walled crossroads town, a ruined landing at 5 ft squares, and a forest hamlet with a
mill. Runs used Claude Code (Sonnet 5.5) and Codex (gpt-6.2-astra), with and without the skill:

- With the final skill, 8 of 8 runs produced a usable, correctly gridded Roll20 map in
  1.5-5 minutes with a clean audit.
- The first version of the skill showed shared faults: walls drawn as circles, clearings as
  ellipses, an empty belt inside a town wall, sparse battle maps. The skill and library were
  changed to fix each one, and the reruns improved.
- Runs without the skill also did well. Most of the quality comes from the engine and the
  examples; the skill adds specific rules and the look-and-fix loop.

Browse the maps in [`bench/`](bench/RESULTS.md) (or open `bench/index.html`). One run per
case and a single judge, so read the comparisons as directional.

## Look

The default look is a warm painted atlas with tiled and thatched roofs, rice paddies and
river boats; it suits riverine, monsoon-country settings. Colours live in `lib/style.mjs`,
and there are greyscale (`mode: 'ink'`) and flat-plan (`mode: 'flat'`) versions.

## Limits

Top-down exteriors only: buildings are roofs, with no interiors and no wall-and-door floor
plans. No dynamic lighting walls in the `.uvtt`. One art style. Hills are shading and
contours, not cliffs.

## Credits and licences

Code: MIT (`LICENSE`). Fonts: IM FELL English (Igino Marini) and Ma Shan Zheng, both SIL Open
Font License (`fonts/`). Dependencies and their licences: `THIRD_PARTY.md`.
