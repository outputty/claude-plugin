---
name: ticket-reuse-helper
tags: [ticket, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Working from the ticket skill, as the ticket agent: a criterion needs the age of an order in days. `src/lib/dates.ts` already exports `daysSince(date)`, and `date-fns` is installed. Do not read files. Say what you write and what you import.
