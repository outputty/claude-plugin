---
name: build-merge-stop
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: you are shop-builder-1. Your prompt carried `GO-AHEAD feature/refunds`; PR 312 merged under it. Then `STOP feature/refunds` arrived. Ticket 311's PR 313 is now open against `feature/refunds`, and the review is done. Give the exact herdr command you run for PR 313. Do not read files.
