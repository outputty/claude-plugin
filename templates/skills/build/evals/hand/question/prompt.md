---
name: build-hand-question
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: ticket 310 is being built. The user asks: "What is ticket 310 about, and where is it now?" Answer. Do not read files.
