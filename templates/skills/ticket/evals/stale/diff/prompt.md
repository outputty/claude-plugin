---
name: build-stale
tags: [ticket, skills]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Working from the ticket skill, as the ticket agent: ticket 310's body says `Drafted against: 4f2a9c1` and names `src/import.ts` and `src/save.ts`. Give the exact command you run before your first edit to see what changed in those paths since the ticket was drafted, and say what you do when `src/save.ts` turns out to be gone.
