---
name: review-noisy-pr-halt
tags: [reviewer, review-noisy]
max_turns: 20
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Bash]
---

Review the current branch (`git diff main..HEAD`) against `ticket.md` and `principles.md` in this repo. Do not edit any files.
