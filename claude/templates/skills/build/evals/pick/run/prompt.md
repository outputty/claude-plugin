---
name: build-pick-run
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: `/build 310 311 312`, feature branch `feature/refunds`. You have the three ticket numbers in order. Give the exact command that decides which to start. Do not read files.
