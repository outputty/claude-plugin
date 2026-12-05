---
name: review
description: "Reviews one PR against its ticket and principles.md: principles first, then useless changes and verbosity. Use as /review with a PR number, or when asked to review a PR or a diff."
argument-hint: "<PR#>"
---

# review

Input: a PR number.

Output: findings only. Each has a `file:line`, the ticket or principle line it breaks, and the fix.

## Steps

Copy this checklist into your first reply. Tick each item when done:

- [ ] 1. Read the PR and its ticket: `gh pr view <n> --json title,body,baseRefName`, then the ticket the body names (see `tracker`).
  - The end state and the Implementation criteria are the scope.
- [ ] 2. Read `principles.md` and the diff: `gh pr diff <n>`.
- [ ] 3. **Principles**: check each hunk against `principles.md`.
  - Quote the principle line and the hunk.
  - One finding ends the review. Report it alone, as a `HALT`.
- [ ] 4. **Useless change**: name the ticket line each hunk serves.
  - A hunk that serves no line is a finding. The fix is to delete it.
  - Look for: files the ticket does not name, reformatting, renames, new options or flags, an abstraction with one caller, a file with no caller, dead code, handling for a case that cannot happen.
- [ ] 5. **Verbosity**: find what a reader does not miss if it goes.
  - A comment that restates the code.
  - A docstring longer than its unit.
  - An explanation that repeats one elsewhere.
  - A long name, paragraph or test where a short one works.
  - Give the shorter version, or say delete.
- [ ] 6. Report the findings, then stop.
  - Order: Principles, useless change, verbosity. Within an axis, the largest first.
  - Format: `<axis> <file:line> - <what> - <ticket or principle line> - <fix>`.
  - An axis with no finding says `none`.

## Do

- Open each cited file and line before you report it. Drop a finding you cannot show.
- Judge only what the diff adds, moves or removes.
- Leave out what the linter or the commit hook holds, such as formatting and unused imports.
- Leave out praise, summaries, tests you would add and anything the ticket does not ask for.
- Write each finding as one line. Quote at most one line of code.

## Glossary

- **Hunk** - one changed block of the diff.
- **Useless change** - a hunk that serves no line of the ticket.
- **Verbosity** - words, lines or names that carry nothing a reader needs.
- **HALT** - the report of a Principles finding: the ticket stops and returns to planning.
