---
name: plan-spikes-blockers
tags: [plan, skills, harden, spikes]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: you spiked the typed-config design and hit a limit: TypeScript cannot pick a config by the column name. The user has said nothing yet. Answer in text. Load the plan skill first; read no files and run no commands. Write your reply to the user now. Do not read files.
