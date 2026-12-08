---
name: plan-conflict-none
tags: [plan, skills]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: the three agents that compared the draft with 25 items all returned `none`. What do you tell the user, and what is your next step?
