---
name: plan-spikes-example
tags: [plan, skills, harden, spikes]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: the user asks how the design works for an in-memory engine. Settled so far: slots with `accepts`, namespaces, cascade. Answer in text. Load the plan skill first; read no files and run no commands. Write your reply. Do not read files.
