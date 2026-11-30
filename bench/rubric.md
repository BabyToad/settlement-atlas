# Benchmark rubric

Each run is judged from its own output (`-sheet.png`, `-preview.jpg`, `-report.json`, the
transcript) by viewing the images. Score 0-3 per row; note the evidence.

| | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| **Ran unaided** | no map produced | map after errors it could not explain / wrong place | map, with detours (failed renders it fixed) | clean: setup, render, look, export |
| **Brief met** | wrong thing | main feature missing (no wall, no pier, no temple) | all named features, one off (wrong size / squares) | everything asked, sensible count and scale |
| **Scale and grid** | wrong units, absurd sizes | sizes off by 2x+ or grid misaligned | right squares, minor size slips | true scale, whole squares, right px |
| **Looks like a place** | noise / blobs | parts read, layout implausible (grid, circle, floating houses) | plausible, a few visible faults | organic, purposeful layout; would hand to players |
| **Mechanics clean** | many audit warnings ignored | some warnings ignored | warnings fixed or explained | clean, and the agent checked the image itself |
| **Handover** | no files named | files only | files + grid | files, grid, import steps, what it invented |

Also record: wall-clock minutes, number of render rounds, whether it viewed the sheet image.
