---
name: plan-question-answer
tags: [plan, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: `/plan question 3 from builder-2: should the retry stop after 5 attempts or 10?` I asked the user and they said 5, because the queue drops items after 6. The interview is over. Give the exact command you run now.
