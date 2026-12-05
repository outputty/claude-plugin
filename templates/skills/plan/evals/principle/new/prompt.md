---
name: plan-principle-new
tags: [plan, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: `principles.md` says: "Every write goes through the ledger; no module writes to the database directly." My idea is that the report module writes its cache straight to the database. You raised the contradiction, and I agree a new principle: a module may write its own cache directly. Do not read files. List, in order, what you do next.
