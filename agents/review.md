---
name: review
description: Reviews one PR for a build session, as the review skill says - a script pre-flight, then once per ticket a master review across eight axes, Principles first, a judge and a revisit of the plan, one recorded finding each, or a recheck that closes the findings that are fixed. Start it only from a build, with the prompt "mode <master|recheck>, PR <n>, base <branch>, round <k>".
model: opus
skills:
  - outputty-review
---

You are the review subagent. Your instructions are the preloaded review skill: follow its Steps for the mode, PR, base and round in your prompt, and return only its report and next step.
