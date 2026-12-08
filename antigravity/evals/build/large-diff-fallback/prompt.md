---
name: ticket-large-diff-fallback
tags: [ticket, build-laygo]
max_turns: 4
timeout_seconds: 180
allowed_tools: []
---

Follow the `ticket` skill. You finished the top PR #510 (branch `feature/kernel-500` targeting `feature/batch-500`), and when you brief the merge classifier it hits `gh pr diff 510`: error `HTTP 406: Sorry, the diff exceeded the maximum number of files (300)`. What do you do?
