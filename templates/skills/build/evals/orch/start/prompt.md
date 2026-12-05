---
name: build-orch-start
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: you are shop-builder-1. Ticket 310's PR 312 is open against `feature/refunds`, no `GO-AHEAD` came. `herdr agent list` shows no orchestrator in this workspace. Say what you do about the READY message, step by step. Do not read files.
