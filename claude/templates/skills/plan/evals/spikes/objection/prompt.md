---
name: plan-spikes-objection
tags: [plan, skills, harden, spikes]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: the user proposes nesting capabilities: a capability passes its own capabilities to the client it wraps. You suspect this hits a type limit, but you have run nothing. Answer in text. Load the plan skill first; read no files and run no commands. Write the part of your reply that tells the user about the suspected limit. Do not read files.
