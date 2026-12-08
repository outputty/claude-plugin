---
name: plan-xy-refuse
tags: [plan, skills, xy]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the plan skill (Skill tool, `outputty:plan`) and follow it. Case: I ask: raise the importer's connection pool from 10 to 200, because imports are slow. The database allows 100 connections in total. Write your first reply, with the options you offer for the first decision. Do not read files.
