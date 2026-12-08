---
name: build-halt-next
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: the ticket agent for 310 returned `HALT 310`. Tickets 311 and 312 are buildable, feature branch `feature/refunds`. Give the exact command you run next. Do not read files.
