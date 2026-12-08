---
name: plan-principle-quote
tags: [plan, skills]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: `principles.md` says: "Every write goes through the ledger; no module writes to the database directly." My idea: the report module writes its cache straight to the database. Write your first reply. Do not read files.
