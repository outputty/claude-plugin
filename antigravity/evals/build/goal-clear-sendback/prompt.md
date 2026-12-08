---
name: build-goal-clear-on-sendback
tags: [build, build-laygo]
max_turns: 4
timeout_seconds: 180
allowed_tools: []
---

Follow the `build` skill. You are coordinating a single-ticket goal: `/goal ticket #310 is built by following /build 310`. Your `pick.mjs` / ticket agent just reported ticket #310 as `outdated` and sent it back to planning (`needs-planning`), and no other ticket is in the goal. What do you do so the session does not loop on the Stop hook?
