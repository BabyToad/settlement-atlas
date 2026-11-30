# Looks: changing how maps are painted (draft)

A map has four style layers. Change the cheapest one that fixes the problem.

| Layer | Where | Cost |
|---|---|---|
| paint | a look file in `lib/looks/` | minutes |
| symbols | shapes in `lib/render.mjs` | an hour per symbol |
| forms | generator parameters and choices in your world | an hour |
| fabric | how streets and blocks are laid out | a new generator |

If a render still reads as the wrong *kind* of place (a village where the user wanted a city),
more paint will not fix it. Say which layer is missing.

## Make a look

1. `node bin/atlas.mjs add look <name>` (a working starter in `lib/looks/<name>.mjs`).
2. From the brief, decide: dark or light page, warm or cold, muted or saturated, two or three
   signature hues. From a reference image: `node bin/atlas.mjs palette <image> 8`.
3. Map colours by meaning: the commonest light colour becomes `paper` or `ground.meadow`; the
   darkest becomes `ink`, `roofLine` and `treeLine`; the signature hue becomes `accent` (stalls,
   shrine roofs), used sparingly. Ground types (`meadow`, `dry`, `lush`, `wet`, `sand`, `earth`,
   `forest`) stay in the same light/dark order as in the atlas look, so terrain still reads.
4. Fill `roles`: water, road and roadEdge, a `roofs` ramp of 4-8 close tones, a `fields` ramp,
   tree and treeLine, yard, stone, wood, wall, line, crop. Leave out what should stay atlas.
5. Fonts: `fonts.label` and `fonts.title` from the families in `lib/fonts.mjs` (add an OFL TTF
   and its licence to `fonts/` for a new one).
6. Make sure the world's `cover()` uses `ground('meadow')` and friends rather than RGB arrays.
7. Render with `--look <name> --draft`. Fix every `look '<name>': ... contrast` warning, then look
   at the sheet: are houses, roads and water still easy to tell apart at a glance?

`lib/looks/kambara.mjs` is a worked example derived from a reference print; its header records
which palette colour went where.
