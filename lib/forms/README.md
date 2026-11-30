# Forms presets

A form is what gets built: plot sizes, how buildings sit on them, roofs, what fills the back.
`fillBlocks(m, blocks, rng, form)` in `lib/fabric/blocks.mjs` reads these fields:

| field | meaning |
|---|---|
| `frontage` [min, max] | metres of street per lot |
| `depth` [min, max] | depth of the building band from the street |
| `setback` | gap between street edge and building front (front garden) |
| `buildDepth` | share of the band the building fills (1 = to the back of the band) |
| `sideGap` | metres between neighbouring buildings (0 = terraces) |
| `fill` | chance a lot is built on |
| `tones` | roof tones to pick from (`node bin/atlas.mjs kinds`) |
| `hipped`, `flat` | hipped-roof share; flat roofs draw no ridge |
| `court` | what fills the block behind the band: `yard`, `infill`, `garden`, `warehouse`, `none` |
| `plaza`, `yard` | share of whole blocks left as a plaza / a works yard with one big shed |
| `chimneys` | chance a building gets a chimney prop |
| `fences` | draw lot boundaries |

Add a form: copy a file here, change the numbers, import it in your world. Nothing else to register.
