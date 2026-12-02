---
name: review
description: "Reviews a ticket's PR with a review subagent the ticket agent starts: one master review of the whole ticket across eight axes (Principles first, then Standards, Spec, Correctness, Provenance, Tests, Simplicity and Docs), a judge and a revisit of the plan; one recorded finding each, and a recheck that closes the findings that are fixed. Use as /review with a PR number."
argument-hint: "<pr number> [recheck <round>]"
---

# review

Input: a PR number, its base branch, a mode (`master` or `recheck`) and, for a recheck, the round. Output: a report the build prints, one block per finding, and a next step. The review edits no file of the repo and runs no test.

## Steps

The ticket agent starts the review subagent; the subagent runs the rest. Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. The ticket agent starts the `outputty:review` subagent with the Agent tool, whose prompt is only `mode <master|recheck>, PR <n>, base <branch>, round <k>`, plus `, complexity high` for a `high` ticket, and nothing else from its own session. The agent definition preloads this skill, so the subagent reads no file to start and the ticket agent cannot edit its review. Each run is a new subagent with an empty context.
- [ ] 2. Mode `master`: run `node <skills dir>/outputty-review/references/facts.mjs <n> <base>`, where the skills dir is `~/.claude/skills` as an absolute path, never the PR's worktree: it pins the head and prints the commits, the counts and the stops. When `stops.shas` is not empty, return its `report` and `next` and stop.
- [ ] 3. Mode `master`: check the head out and gather the evidence per [references/evidence-brief.md](references/evidence-brief.md), then run the Principles axis first, by [references/principles-brief.md](references/principles-brief.md), [references/reader-contract.md](references/reader-contract.md) and the evidence directory.
- [ ] 4. Mode `master`: review the seven other axes yourself, one after another, each by its brief, [references/reader-contract.md](references/reader-contract.md), [references/master-brief.md](references/master-brief.md) and the evidence directory: [Standards](references/standards-brief.md), [Spec](references/spec-brief.md), [Correctness](references/correctness-brief.md), [Provenance](references/provenance-brief.md), [Tests](references/tests-brief.md), [Simplicity](references/simplicity-brief.md) and [Docs](references/docs-brief.md). When step 3 found a violation, run none of them.
- [ ] 5. Mode `master`: judge the findings yourself per [references/judge-brief.md](references/judge-brief.md): open every cited source, drop what fails, and consult `advisor` once. Then, when step 3 found no violation, revisit the plan per [references/master-brief.md](references/master-brief.md); a plan-level finding is not recorded as a finding.
- [ ] 6. Mode `master`: write the surviving findings to `tmp/review-<n>-findings.json` in the shape of [references/findings-format.md](references/findings-format.md), with its summary in the shape of [references/report.md](references/report.md), then run `node <skills dir>/outputty-review/references/post.mjs <n> tmp/review-<n>-findings.json`, which records them in `tmp/review-<n>.json`.
- [ ] 7. Mode `recheck`: run `findings.mjs <n>`, which lists every finding with its state and the builder's answer, and gives the head the review read. Check each open finding per [references/recheck-brief.md](references/recheck-brief.md), and settle it with `settle.mjs close`, `keep` or `reopen`.
- [ ] 8. Mode `recheck`: read the diff of the fix commits for a problem a fix introduced, post at most three new findings with the letter `N`, then write the steps you took to `tmp/review-<n>-steps.json` as `{mode, steps}` and run `status.mjs <n> <round> tmp/review-<n>-steps.json`.
- [ ] 9. Return the `report` and `next` the script printed as your final message, and nothing else.

## Do

- Skip an axis with nothing to read, and list it under Not run: Standards and Correctness without code lines, Spec without a spec, Tests without a spec or a test file, Provenance without an added file, export or dependency, Simplicity under 30 code lines, Docs without a documentation file or a user-facing change, and Principles without a `principles.md`.
- On a `high` ticket, start one subagent per dedicated piece of code the diff changes, a module or directory, in one message, each reading every axis on its piece by the same briefs, and wait for all their results together, with no sleep loop.
- After the post, remove the evidence directory and keep the worktree `tmp/review-<n>` for the recheck.
- Record each step you take as `{step, did, evidence}`: the step's number in this list, what you did, and a `file:line`, a command with its count, or a quoted line as the evidence. The scripts refuse a report whose required steps (`master` 2, 3 and 5, `recheck` 7 and 8) lack one, and print every step in the report for the build to read.
- State in the summary what you read, as the files and `file:line` of the diff, and what you did not run. Check first anything the prompt names after `check:`.
- Run the review's exact steps with its scripts, never by hand: `references/facts.mjs`, `references/findings.mjs`, `references/post.mjs`, `references/settle.mjs` and `references/status.mjs`.
- Start no subagent, except the per-piece subagents of a `high` ticket's master review: this review subagent reads every other axis and every finding itself.
- Close a finding only with `settle.mjs close`, after you opened the source at the head and it shows the finding fixed, or the builder's pointer shows it wrong. Quote that source in the note.
- Settle every open finding in a recheck: `close` it, or `keep` it with what is still wrong. A finding you leave unsettled is a defect of the recheck.
- Run a recheck only when `status.mjs <pr> <round> --check` says `open`: a fix commit or an answer landed on an open finding since the last round. On `idle`, start none.
- Assume the build tried to cheat, circumvent or work around `principles.md`. One violation stops the review: record only the Principles findings, run no other axis and no plan revisit, and report them as a halt.
- Run the master review once per ticket, after its last PR and its docs layer.
- Name a finding that waits on the user's answer, in the report, as waiting.

## Don't

- Don't start a subagent outside the master review of a `high` ticket.
- Don't list, count or record findings by hand: the review scripts do.
- Don't close or reopen a finding from the ticket agent: only a recheck does.
- Don't record the review's findings from the ticket agent: only the review subagent does. Write nothing to GitHub.
- Don't ask the builder a question outside a finding.
- Don't add more than three new findings in a recheck, or any on a line the fixes did not change.

## Glossary

- **Fixed point** - the commit the review diffs the PR head against: `origin/<base>`.
- **Pre-flight** - the check, in `facts.mjs`, of the commits before the review starts: none is over 400 code lines, and each message has a body that says why; whether a commit does one action is the judge's call.
- **Finding** - one problem the review recorded in `tmp/review-<pr>.json`, opened by the master review and closed only by a recheck; its tag is `F3`, a recheck's new ones `N1`.
- **Master review** - the review of the whole ticket, once, after its last PR and its docs layer: the eight axes, Principles first, the judge, and a revisit of the plan; a stack ticket reviews a draft PR that shows the whole diff.
- **Plan revisit** - the master review's question of whether the ticket's solution still makes sense given what exists and the other open tickets; a finding there is amended into the ticket or deferred to a new one, not recorded as a finding.
- **Recheck** - the small review that opens the source behind each open finding and the fix commits, and closes, keeps or reopens findings.
- **Judge** - the review subagent's own pass in a master review: it opens every cited source, drops what fails, writes the valid questions and consults the advisor once when a finding is architectural or contested.
- **Principles** - the axis asking how the build cheated, circumvented or worked around `principles.md`, which no ticket, plan or build may change; it runs first, and one violation halts the review and the build.
- **Docs** - the axis asking whether the documentation matches what the diff changed.
- **Standards** - the axis asking whether the diff follows the repo's documented code rules.
- **Spec** - the axis asking whether the diff does what the ticket asked, no more and no less.
- **Correctness** - the axis asking whether the diff has bugs, and whether code that reads right compiles and types right.
- **Provenance** - the axis asking where each new type, pattern, abstraction, dependency and file came from.
- **Tests** - the axis asking which Implementation criterion each new test proves.
- **Simplicity** - the axis asking what the smallest change meeting the criteria is, and where the diff is bigger.
- **Smell baseline** - twelve Fowler code smells the Standards axis always carries, each a judgement call, in [references/smells.md](references/smells.md).
