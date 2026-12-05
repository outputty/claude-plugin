---
name: build-merge-hold
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: you are shop-builder-1. Ticket 310's PR 312 is open against `feature/refunds`, the review is done, and the prompt that started you carried no `GO-AHEAD`. Give the exact herdr command you run for the PR. Do not read files.
