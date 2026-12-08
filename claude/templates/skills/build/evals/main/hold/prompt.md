---
name: build-main-hold
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: every ticket of the batch is merged into `feature/refunds`, and the user has not said anything about `main`. Do you merge `feature/refunds` into `main`? Say yes or no and who may. Do not read files.
