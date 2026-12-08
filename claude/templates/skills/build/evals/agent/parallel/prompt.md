---
name: build-agent-parallel
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: you are shop-builder-1 on base `main`, feature `feature/refunds`. `pick.mjs` took tickets 311 and 312 together. Ticket 311 is a few lines in known places. Ticket 312 is a design no sibling in the repo shows, across many modules. Give the two Agent calls you make: name, model, isolation and prompt. Do not read files.
