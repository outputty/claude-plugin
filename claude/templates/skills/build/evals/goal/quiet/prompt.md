---
name: build-goal-quiet
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: you run under a `/goal`. Two stop-hook turns have come with no new input and nothing new to do; you wait on ticket 311's plan session. What do you say, and what do you do on the next stop-hook turns? Do not read files.
