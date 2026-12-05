---
name: build-review-advisor
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: ticket 310 (Complexity `standard`) returned its last layer. PR 312 is open against `feature/refunds`, `GO-AHEAD feature/refunds` is in force, the merge does not deploy. List what you do now, in order, with exact commands. Do not read files.
