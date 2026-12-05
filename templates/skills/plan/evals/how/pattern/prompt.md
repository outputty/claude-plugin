---
name: plan-how-pattern
tags: [plan, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: I ask: retry a failed webhook send 3 times. `src/jobs/retry.ts` already exports `withRetry`, and three jobs use it. Write your first reply. Do not read files.
