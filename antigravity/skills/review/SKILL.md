---
name: review
description: "Reviews one PR against its ticket and principles.md: principles first, then claims, useless changes, and verbosity. Use when asked to review a PR, branch, or diff."
---

# review

Reviews one PR against its ticket and `principles.md` in **one unified pass** (code, types, tests, and docs together). Output **findings only** (no praise, summaries, or linter/formatting noise).

## Steps

- [ ] 1. Read the PR (`gh pr view <n> --json title,body,baseRefName`), its ticket (end state + Implementation criteria), `principles.md`, and the diff (`gh pr diff <n>`). For large diffs, fan out parallel read-only `research` subagents by area in one batch and wait for completion notices - never sleep or poll.
- [ ] 2. **Principles**: check each diff hunk against `principles.md`. Quote the principle line and hunk. Flag capability/surface leaks where absent methods or invalid combinations are exposed and only refuse at runtime. One violation ends the review immediately - report it alone as `HALT`.
- [ ] 3. **Claims**: verify every Implementation criterion by running its case or inspecting `file:line`, grep callers of changed signatures, and check consistency with sibling implementations (shared semantics and naming). Report only proven false claims or broken callers.
- [ ] 4. **Useless change**: map every diff hunk to a ticket line. Flag anything serving no ticket line (extra files, reformatting, renames, unrequested options/flags, single-caller abstractions, dead code, speculative try/catch/rethrow); fix is to delete it.
- [ ] 5. **Verbosity**: flag comments that restate code, docstrings longer than their unit, repetitive prose/README explanations, or needlessly verbose code/names; give the shorter version or say delete.
- [ ] 6. Report findings in axis order (**Principles**, **Claims**, **Useless change**, **Verbosity**), largest first within each axis, one line per finding (`<axis> <file:line> - <what> - <ticket or principle line> - <fix>`), quoting at most one line of code. Escalate owner-ruling blockers immediately. Write `none` for any axis with no findings, then stop.

## Do

- Judge only what the diff adds, moves, or removes; open every cited `file:line` before reporting and drop unproven findings.
- Run one unified pass (do not split quick, docs, and master reviews into separate fix/recheck loops).
