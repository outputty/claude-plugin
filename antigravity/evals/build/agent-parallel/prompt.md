---
name: build-agent-parallel
tags: [build, skills, harden]
max_turns: 4
timeout_seconds: 240
allowed_tools: []
---

Follow the `build` skill. Case: you are `shop-builder-1` on base `main`, feature `feature/refunds`. `pick.mjs` took tickets 311 and 312 together. Ticket 311 is a few lines in known places. Ticket 312 is a design no sibling in the repo shows, across many modules. Give the two subagent calls you make: name/role, model tier, workspace isolation, and prompt. Do not read files.
