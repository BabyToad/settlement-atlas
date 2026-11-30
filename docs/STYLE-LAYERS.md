# Style layers: paint, symbols, forms, fabric

How settlement-atlas separates the style of a map from its content, and what each layer is
for. Written while taking the engine from one setting's look (warm, hand-coloured river country)
to dark fantasy, an industrial canal city and a modern grid town.

![Willow Ford in five looks, with the print the last one was derived from](looks/willow-ford-five-looks.jpg)

*Top: atlas (the default), grim, soot. Bottom: survey, kambara, and the print kambara's palette
came from (Hiroshige, "Evening Snow at Kambara", Cleveland Museum of Art, CC0). Same world and
seed in every map; only a look file changes.*

## Four layers

| Layer | What it is | Where it lives | Cost to change |
|---|---|---|---|
| **Paint** (look) | colours, fonts, paper, grain, line weight, label halo, relief strength | `lib/looks/<name>.mjs`; base palette in `lib/style.mjs` | minutes: one data file |
| **Symbols** | how a thing is drawn: tree crowns, roof ridges, boats, props | `lib/symbols/<name>.mjs`; base drawings in `lib/render.mjs` | an hour per symbol |
| **Forms** | what gets built: plot widths and depths, terraces or detached houses, courts, chimneys | `lib/forms/<name>.mjs`, special buildings in `lib/generators/` | an hour |
| **Fabric** | how streets and blocks fill land: houses strung along roads, a block lattice, canals | `streetFrontage` in `lib/town.mjs`, `lib/fabric/<name>.mjs` | a new generator |

A place can look wrong at any layer, and only the right layer fixes it. Paint alone turned the
river town dark, but it still read as a rice village:

![Soot paint only (left) and soot paint plus industrial forms (right)](looks/paint-vs-forms.jpg)

Industrial forms (narrow terraces, a mill with chimneys, lamps, no paddies) got closer, but the
land between the roads stayed empty. A canal city needs a different fabric: blocks between a
lattice of streets and canals.

![Gloamwater, built with the block fabric](looks/gloamwater-district.jpg)

## Paint: what a look holds

- `fonts: { label, title }` from the OFL fonts in `fonts/`.
- `paper, ink, inkSoft, rule, accent, halo`: page, text, cartouche, compass, neatline, label halo.
- `grain` (0 = none) and `relief` (hillshade factor).
- `ground: { meadow, dry, lush, wet, sand, earth, forest, ... }` and `canopy`: worlds mix these
  ground types in their `cover()` instead of hard-coding colours, so any look can repaint terrain.
- `roles`: about 25 named colours (water, road, a roof ramp, a field ramp, tree, yard, stone, wood,
  wall, accent, lamp, ...) that expand onto every CSS class. This keeps a look short enough to write.
- `css` for anything the roles miss; `filter` for a whole-map colour treatment; `symbols` to name a
  symbol set that comes with the look.

Every render runs a legibility check: label against halo, and roofs, water and roads against the
ground (an outline can carry a low-contrast fill).

**From a reference image.** `atlas palette <image> 8` lists the image's main colours. Map them to
roles by meaning, not position: the commonest light colour becomes paper or ground, the darkest
becomes ink and outlines, a rare saturated colour becomes the accent. `lib/looks/kambara.mjs`
records each step.

## Symbols, forms and fabric in practice

- **Dark fantasy** is mostly paint plus symbols: the `grim` set draws dead trees and ragged
  conifers, ruins as broken walls, and adds gibbets, graves, a ruined tower and a pyre.
  `examples/thornhedge/hamlet.mjs --look grim --forms blighted` shows a blighted village.
- **A canal city** needs all four layers: the `soot` look, lamps and chimneys, the `terrace` form,
  and the block fabric with canals (`examples/gloamwater`).
- **A walled old town** comes from the block fabric with a skewed, strongly warped lattice and a
  wall grown round the blocks afterwards (`examples/harrowgate`): not a circle.
- **A modern town** is the same fabric with straight wide streets and the `downtown` and `suburb`
  forms, in the `survey` look (`examples/fairview`).

## Limits

- Symbol sets swap drawings wholesale; there is no per-prop colour role yet, so a set's CSS sets
  its own colours.
- The block fabric fills one area per call. A town that is part blocks and part villages strung
  along roads combines both generators in its world file.
- Gloamwater's lattice is still fairly even: straight canals and similar blocks. More warp, curved
  canals and varied forms per block are the next step for old cities.
