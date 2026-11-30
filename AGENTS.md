# settlement-atlas

Procedural map engine for tabletop settlements. To make or change a map, use the
`settlement-atlas` skill: `.agents/skills/settlement-atlas/SKILL.md` (Claude Code finds
it through `.claude/skills/settlement-atlas/`).

- `lib/` the engine (one import: `lib/index.mjs`); each file's header says what it owns.
- `examples/` worked places; `templates/basic/` what `node bin/atlas.mjs new` copies.
- `maps/<name>/` your places (world.mjs + frame scripts); renders go to `out/` (git-ignored).
- `node --test test/smoke.test.mjs` after changing `lib/`.
- pnpm, exact pins, no new dependencies without a reason. No install scripts.
