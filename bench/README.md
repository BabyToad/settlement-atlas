# Benchmark

Does a fresh agent with only this repository make good maps? Each run gives a headless
agent a clean clone (dependencies installed, nothing else) and one request from
`prompts/`, the way a player would, then collects what it made.

## Run

```
node bench/run.mjs --all --agents claude,codex --parallel 4          # every prompt, both agents, with the skill
node bench/run.mjs --prompt 03-ruined-landing --agent codex --condition baseline
node bench/summarize.mjs                                              # facts table -> results/SUMMARY.md
```

- `ATLAS_BENCH_DIR` sets where clones go (default: the OS temp dir). Each run is 2-6 minutes.
- Conditions: `skill` (repo as shipped) and `baseline` (`.agents/`, `.claude/`, `AGENTS.md`,
  `CLAUDE.md` removed: engine, examples and README only). Earlier results are stripped from clones.
- Agents: `claude` runs `claude -p` (Sonnet 5.5 by default, `--claude-model`), auto permission
  mode, project settings only, no MCP servers. `codex` runs `codex exec` (`--codex-model`,
  default gpt-6.2-astra, medium effort), workspace-write sandbox, user config ignored, Windows
  elevated sandbox.
- A run's result folder holds the transcript, `meta.json`, the agent's `maps/` sources and its
  preview, audit report and pins (contact sheets and full-size JPG/UVTT stay in the clone).

## Judge

Open each run's `-preview.jpg` (in `results/<run>/out/`) and score it with `rubric.md`; write
the scores and evidence into `RESULTS.md`. Judge by looking; the audit only catches mechanical
faults. The published results are `RESULTS.md`, the gallery `index.html` and `images/`; raw run
folders (transcripts, agent sources) stay local and are not part of the published repository.

## Known limits of the setup

- Runs happen on your own machine. Claude runs load no user settings, skills or MCP servers.
  Codex runs still see your global `AGENTS.md` and user skills; the prompt tells them to
  ignore instructions about other projects.
- Codex `exec --json` does not log image views, so whether a Codex run looked at its sheet is
  unknown.
- One run per cell: differences between two runs of the same cell can be as large as
  differences between conditions. Read single comparisons as anecdotes.
