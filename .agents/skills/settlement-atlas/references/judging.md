# Judging a render

Open `out/<name>/<name>-sheet.png` every round. The top image is the whole frame with a
coordinate grid in map units; the red boxes are the three close-ups below it; magenta
rings mark audit issues. Then go down this list. Fix causes in the world module.

## Mechanical (the audit checks these; WARN lines and `-report.json`)

- No roofs in water (unless on a deck/stilts), on roads or half inside each other.
- No trees in water, on roads or growing out of roofs.
- No unknown kinds, tones or classes (they render black or not at all).
- Labels inside the sheet and not on top of each other.
- Frame is whole squares; image under 10,000 px a side.
- Median roof size plausible (true scale).

## Scale and sense (you check these)

- **Size reads right.** A house is a small rectangle at town scale, 4-6 squares long at
  5 ft. The settlement fills a sensible part of the frame: not a speck, not cut off.
- **Count matches the brief.** Roofs ≈ dwellings + outbuildings (about 1.5 roofs per house).
  `report.counts.roofs` helps; say the estimate to the user.
- **Roads are a network.** Branches leave roads in curves, every road goes somewhere
  (off the frame, to a gate, to a site), junctions do not overlap into blobs.
- **Houses face their road** and line it in rows, with plots behind them. Denser and
  narrower at the centre, longer plots outward. No houses floating in open fields
  unless they are farmsteads.
- **Nothing is a circle or ellipse.** Walls, hedges, clearings, woods and field areas
  have irregular, grown outlines. Look at the overview for any shape a compass could draw.
- **Walls hug what they protect**, with houses up to them; no empty belt inside.
- **The right kind of place.** If the map reads as a village where the user asked for a city, or
  as a rice town where they asked for a desert, more paint will not fix it: change the fabric,
  forms, generators or symbols (SKILL.md section 3).
- **The land shapes the place.** Settlement on dry ground above water, fields on the
  flat, woods on the rough; temple on a rise; quays on the water side. Nothing follows the
  frame edge or a perfect circle. Walls and hedges wander.
- **Water wanders and connects.** Streams meander and reach the frame edge or a lake;
  bridges where roads cross water; boats in water, not on land.
- **Edges are alive.** Fields, trees, grass or water all the way to the frame; no blank strip.
- **Labels legible** at the size the map will be used: town names 30-50 m tall on a 1 km
  map, place labels 12-16 m; battle maps few labels, 1-2 m. Labels sit beside what they
  name, not on top of a building.
- **Battle maps play.** Cover, lanes, more than one approach, clear entry edges,
  interesting terrain (water, height, ruins). Features align with the grid sensibly.

## What makes these maps good (from the maps players loved)

- True scale everywhere, so one world serves a village map and a battle map.
- Few, strong features with lots of ordinary life between them: plots, gardens, wells,
  haystacks, boats, fields with ditches.
- Organic order: rows along roads, but irregular lengths, gaps, odd plots out.
- A painted-atlas finish: cartouche with scale bar, compass, neatline, paper grain.

## When to stop

Warnings gone or explained, the checklist passes, and the close-ups look like a place
someone lives in. Then run the full render (without `--draft`).
