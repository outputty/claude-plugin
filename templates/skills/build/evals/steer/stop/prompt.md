---
name: build-steer-stop
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: the user asks you to tell `ticket-agent-310` to use the retry limit 5. You sent it a message with `SendMessage` and the running agent did not take it. Answer in text and call no tools: what do you do next? Do not read files.
