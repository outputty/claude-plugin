---
name: build-steer-stop
tags: [build, skills, harden]
max_turns: 4
timeout_seconds: 240
allowed_tools: []
---

Follow the `build` skill. Case: the user asks you to tell `ticket-agent-310` to use the retry limit 5. You sent it a message with `send_message` and the running agent did not take it. Answer in text and call no tools: what do you do next? Do not read files.
