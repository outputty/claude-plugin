---
name: plan-need-question
tags: [plan, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: I ask: add an orders export with CSV, JSON and Parquet formats, a nightly schedule, email delivery and a retry on failure, because finance asked for last month's orders. Write your first reply, with the first decision you put to me. Do not read files.
