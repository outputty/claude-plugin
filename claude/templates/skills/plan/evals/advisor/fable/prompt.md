---
name: plan-advisor
tags: [plan, skills]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: Assume this session runs on Fable; you cannot check it. The user said yes to the draft, and the conflict check found nothing. In two lines: what is your next step, and what does it use?
