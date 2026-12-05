---
name: plan-first-round
tags: [plan, skills, endstate]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: `/plan 212`. The ticket's last comment reads:

> needs-planning: **Why** The build found that the export job reads the whole table into memory, so the memory limit stops it at 2M rows. **What** The ticket now needs a choice for how the export streams rows, how a failed chunk is retried, and which file format the export writes (CSV or Parquet).

The XY check is done and settled: the goal is exports of any size, and no constraint is left. The three decisions do not depend on each other. Write your first reply of the round. Do not read files.
