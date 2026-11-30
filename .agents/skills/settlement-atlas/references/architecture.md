# Architecture and how to extend it

Contents: how a map is made · the seams · how the shipped extensions were added · checking a change · what you may rip out

## How a map is made

```
world.mjs  (water, sites, roads, terrain, builder)       maps/<name>/ or examples/<name>/
   │  generators, fabric and forms add plain data to a map collector m:
   │  m.roofs [{pts, tone}], m.floors [{pts, kind}], m.props [{kind, x, y}], m.trees [[x, y, r]],
   │  m.roads, m.water, m.paths, m.walls, m.vessels, m.bridges, m.ground/overlay (raw SVG)
frame (map.mjs): useLook → terrain raster → builder → labels → finishMap
   │
finishMap (lib/compose.mjs)
   ├─ symbols (lib/symbols.mjs → current set, else lib/render.mjs) turn data into SVG
   ├─ look (lib/look.mjs → lib/looks/<name>.mjs) supplies CSS, fonts, paper, ground colours
   ├─ audit (lib/audit.mjs) checks the data → WARN lines, -report.json
   └─ resvg renders → JPG, .uvtt, preview, contact sheet (lib/sheet.mjs)
```

Data stays plain (points, kinds, tones) until the very end. That is why the same world can be
painted any way and why every layer can be swapped without touching the others.

## The seams

| Seam | Contract | Lives in | Start one |
|---|---|---|---|
| look | `export default { name, fonts, paper, ink, inkSoft, rule, accent, halo, grain, relief, ground, canopy, roles, css, filter?, symbols? }` | `lib/looks/<name>.mjs`, loaded by name | `atlas add look <name>` |
| symbol set | `export default { name, trees?(trees), roofs?(roofs), floors?(floors), vessel?(v), bridge?(p1, p2, w, major), props: { kind: (p, tr) => svg }, css }` | `lib/symbols/<name>.mjs`, loaded by name | `atlas add symbols <name>` |
| form | plain object read by `fillBlocks` (fields in `lib/forms/README.md`) | `lib/forms/<name>.mjs`, imported | `atlas add form <name>` |
| generator | `(poly, obb, rng, opts) => { roofs, floors, props, trees, walls, paths }` | `lib/generators/<name>.mjs`, imported; built-ins in `lib/urban.mjs` | `atlas add generator <name>` |
| fabric | `(area, opts) => { streets: [{ line, w }], blocks: [ring], ... }` | `lib/fabric/<name>.mjs`, imported | `atlas add fabric <name>` |
| floor kind / roof tone / path class | a CSS rule `.floor-<kind>{...}` (or `.roof-<tone>`, `.<class>`) in a look's or symbol set's `css`, or in `lib/style.mjs` | wherever the rule lives | add the rule; the audit flags unknown ones |
| check | push a string onto `report.warnings` in `lib/audit.mjs` | `lib/audit.mjs` | edit it |

Loaded by name means `useLook('desert')` imports `lib/looks/desert.mjs`; no list to update.
Units are metres; colours are CSS or `[r, g, b]` for ground and canopy.

## How the shipped extensions were added

### A symbol set: grim (dead trees, ruins, gibbets)
Dark fantasy needed drawings the base set lacks. `lib/symbols/grim.mjs` overrides `trees`
(half dead forked silhouettes, half ragged conifers, chosen by a hash of the position so
rebuilds are stable), overrides `roofs` so roofs of tone `ruin` become broken wall outlines
with rubble while every other roof still uses the base drawing (`roofsSvg` imported from
`lib/render.mjs`), and adds props `gibbet`, `headstone`, `grave-mound`, `ruined-tower`, `pyre`,
`dead-tree` with their CSS. `lib/looks/grim.mjs` names it (`symbols: 'grim'`). First render:
ruins looked like dark roofs and headstones were invisible at 25 m squares; the fixes were the
ruin override and `s: 2-3` on small props in the frame.

### A fabric: blocks (canal city, walled town, modern grid)
Villages strung along roads could not make a city. `lib/fabric/blocks.mjs` lays a noise-warped
street lattice over an area ring, keeps cells fully inside it, fuses some neighbours (uneven
blocks), turns chosen lattice lines into canals with stone quays and bridges, then
`fillBlocks` lines each block with lots facing its streets (lots are cut between the block
edge and an inset ring, so corner lots meet without overlapping) and fills the court behind.
What the buildings are comes from a form (`lib/forms/terrace.mjs`, `old-town`, `suburb`,
`downtown`). One generator, three places: `examples/gloamwater` (canals, terraces, soot look),
`examples/harrowgate` (crooked lattice, wall grown round the blocks with `enclosure`),
`examples/fairview` (straight lattice, downtown and suburb forms, survey look). The extension
test then caught a bug: small blocks folded their inner ring and lots crossed; the band depth
is now capped by the block's width.

### A look from a reference image: kambara
`atlas palette <print.jpg> 8` gave the colours; each went to a role by meaning (snow paper →
ground and roofs, ink → outlines and water, the rare blue → accent). Trees first came out as
black blobs; making crowns light with dark outlines fixed it. The file's header records the mapping.

### A variant in a frame: blighted Thornhedge
`examples/thornhedge/hamlet.mjs --forms blighted` changes nothing in the world or engine: after
the hamlet is built, the frame turns a share of roofs to tone `ruin`, adds rubble, a gibbet at
the crossroads, a graveyard, a ruined watchtower and a pyre from the grim symbol set. Use this
pattern for one-off variants of a place.

## Checking a change

1. Render a draft and open the sheet; zoom on the new things with `atlas view`.
2. Read the WARN lines: unknown kinds mean a missing CSS rule; overlaps and roofs in water mean
   geometry bugs; `look '<name>': ... contrast` means the look is hard to read. Overlap is the
   real shared area of two footprints (convex or not; more than 3% of the smaller one), and a roof
   wholly inside another counts as a tiered roof. Roofs in water and on roads are judged by their
   centre point only, so a roof can still hang over a bank or a road edge unflagged.
3. `pnpm test`: renders every shipped look, symbol set and form, runs every `atlas add` starter,
   and the core smoke tests. Add a case to `test/extend.test.mjs` if you add a seam.

## What you may rip out

Anything that does not fit the setting: the paddy fields (`farmFields` kinds), the sampans and
junks (`vessel`), the stupa in `templeCompound`, the warm palette in `lib/style.mjs`, the base
tree drawing. Replace rather than patch around: a new symbol set or look is cleaner than CSS
overrides piled on the wrong base. Keep the audit and the sheet working; they are how you know
the map is right.
