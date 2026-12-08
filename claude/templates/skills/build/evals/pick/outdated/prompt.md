---
name: build-pick-outdated
tags: [build, skills, harden]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 300
allowed_tools: [Skill]
---

Load the build skill (Skill tool, `outputty:build`) and follow it. Case: you are shop-builder-1 on base `main`, feature `feature/refunds`. `pick.mjs` printed `{"take":[311],"skip":[{"ticket":310,"reason":"outdated","why":"src/save.ts gone from the feature branch"},{"ticket":312,"reason":"overlap","why":"src/refund.ts is also in #311"}]}`. Give each exact command or agent prompt you run now, in order. Do not read files.
