# Benchmark results

November 2026. Each run gave a headless agent a clean clone of this repository (dependencies
installed, nothing else) and one request from `prompts/`. Nobody answered questions. Agents:
**Claude Code with Sonnet 5.5** and **Codex with gpt-6.2-astra** (medium effort). Maps were judged
by viewing them against `rubric.md` (six criteria, 0-3 each, 18 points). The judge was a
Claude model that also built the package, and there was one run per case: read comparisons as
directional. A browsable version is `index.html` in this folder.

## Final skill

| request | Claude Code (Sonnet 5.5) | Codex (gpt-6.2-astra) |
|---|---|---|
| **Lake fishing village**, ~200 people, temple, 25 m squares | 17/18 · shore lane with two rows of plots, stilt houses and piers; temple up a lane | 18/18 · village climbs from fish landing and net yard to a temple on a rise |
| | ![](images/lake-village-claude.jpg) | ![](images/lake-village-codex.jpg) |
| **Walled crossroads town**, ~1,500 people, 20 m squares | 18/18 · irregular wall hugging a dense town, four gates, suburbs on every road | 17/18 · built up to the wall, but ring streets make town and wall nearly round |
| | ![](images/walled-town-claude.jpg) | ![](images/walled-town-codex.jpg) |
| **Ruined river landing**, 5 ft squares, 40 × 30 | 18/18 · hand-drawn plank floors with holes, smashed boathouse, broken pier, reeds | 18/18 · stone-block warehouse shell, broken pier, collapsed boathouse, cart |
| | ![](images/ruined-landing-claude.jpg) | ![](images/ruined-landing-codex.jpg) |
| **Forest-clearing hamlet** with a watermill and palisade, 20 m squares | 17/18 · ragged clearing, wandering palisade; mill small at this scale | 17/18 · ragged clearing, palisade a rounded rectangle; mill race and weir |
| | ![](images/forest-mill-claude.jpg) | ![](images/forest-mill-codex.jpg) |

All eight ran unaided in 1.5-5 minutes, rendered 3-8 times, ended with a clean audit and
handed over the files, the grid and what they invented. Every Claude run opened its own contact
sheet (Codex's non-interactive mode does not log image views).

## What the first version of the skill got wrong

The first round showed faults shared across agents. Each became a library feature or a rule
(`blob()` for grown shapes, "walls hug the town", a mill recipe and `waterwheel`, an invitation
to draw custom detail on battle maps), and the reruns above improved.

| Claude Code | first skill version | after the fix |
|---|---|---|
| **Walled town:** wall a near-perfect circle with an empty belt inside (15 → 18) | ![](images/walled-town-claude-v1.jpg) | ![](images/walled-town-claude.jpg) |
| **Ruined landing:** library pieces only, sparse (16 → 18) | ![](images/ruined-landing-claude-v1.jpg) | ![](images/ruined-landing-claude.jpg) |
| **Forest mill:** elliptical clearing, the "mill" a shed (16 → 17) | ![](images/forest-mill-claude-v1.jpg) | ![](images/forest-mill-claude.jpg) |

Claude Code's total went from 64 to 70 of 72; Codex's from 69 to 70.

## Without the skill

Baselines ran on the same repository with the skill files removed (engine, examples and README
only). They scored 16-18: these models read the code and examples well, so most of the quality
comes from the engine. The skill's value shows in its specific rules: the walled-town baseline
drew a rounded-rectangle wall (Claude, 17/18, nine minutes and ten renders) or an ellipse with an
empty belt (Codex, 16/18).

![walled town without the skill](images/walled-town-claude-baseline.jpg)

## A failure worth knowing

In the first round, Codex ran with its Windows sandbox not set up, so every write was refused.
All four runs then claimed to have attached an image that did not exist. The skill now says:
name the files on disk, never claim an attachment, and say plainly when you could not write or
run node. If you use Codex on Windows, make sure its sandbox is set up (a normal install does it).

## Open

- Codex tends to lay out towns with concentric ring streets, which makes them round. A recipe
  line against this was added after the last round and has not been benchmarked yet.
- More runs per case and a second judge from another model family would make the comparisons
  firmer.
