---
name: ticket
description: "Builds one ticket, or one layer of a stack ticket, to a PR ready for review with its docs layer last, and returns the PR and what it delivered. Run by the outputty:ticket agent that a build session starts; not typed."
argument-hint: "<number> [layer <k>]"
---

# ticket

Input: the ticket number `<n>` in your prompt, and `layer <k>` for one layer of a `stack` ticket. Output: a PR ready for review, its docs layer last, and the report. You are the **ticket agent**: you build in your own context and return to the coordinator, the build session that started you. Every ticket, board and PR command is in the `tracker` skill. A ticket lands as one PR; only a ticket labelled `stack` lands one PR per layer.

## Steps

Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. Read the ticket: body, labels, comments. Its **Implementation criteria** are the end state.
- [ ] 2. Run its **How to validate** before the first edit.
- [ ] 3. Stop at a ticket labelled `spike`: run it, comment the findings, ship no code.
- [ ] 4. Settle each ruling its body leaves open per [references/blocked.md](references/blocked.md), recording `Inferred: <ruling> - <source>`. Amend this ticket or defer a part of it, per [references/blocked.md](references/blocked.md#amend-or-defer), instead of asking.
- [ ] 5. Send the ticket back, per the same file, only when it has no **How to validate**, or when step 7 says so.
- [ ] 6. Run `drift.mjs <n>`, which lists each path the ticket names as changed, unchanged or gone since its **Drafted against** commit.
- [ ] 7. A premise that fails on behaviour or shape sends the ticket back, per step 5; a count that moved never does. Post no plan.
- [ ] 8. Claim the ticket with `tickets.mjs claim <n>` and move it with `board.mjs move <n> "in progress"`.
- [ ] 9. Read the docs and rules the project's `CLAUDE.md` names for what the ticket touches. Find the **Sibling** and the seam, and read them.
- [ ] 10. Work through the Implementation criteria in order, one commit per criterion with its test, docs last. Only a `stack` ticket splits into layers, one PR each, each leaving the program working.
- [ ] 11. Follow the ticket's **Gating** line: with a flag, gate where the code is constructed and never inside a step; with `none`, build without one.
- [ ] 12. When two shapes both serve the ticket, or a ruling no source settles has several answers, and which is better is unclear, name the observable that would decide it and, when a command measures it, run one trial fork per shape, each judged on that observable.
- [ ] 13. Commit first, then start each fork with `isolation: "worktree"`, all in one message; cherry-pick the winning trial's commit and remove every fork's worktree.
- [ ] 14. Start the build branch from the ticket's **Base** and open each PR per [references/branches-and-prs.md](references/branches-and-prs.md); a `stack` ticket starts each layer's branch the same way.
- [ ] 15. For each criterion, in order (a `stack` ticket: each layer): build it, test it, simplify it, commit it, publish it, per [references/build-layer.md](references/build-layer.md).
- [ ] 16. Publish the build-story `Artifact`: one section per layer with a before/after example, screenshots for a UI layer; republish it after the docs layer and again with the docs section.
- [ ] 17. Review the build's diff for complexity the Implementation criteria do not need, and simplify it before the review, on the branch of the layer that owns it.
- [ ] 18. Docs layer: use the `documentation` skill. Rewrite each user doc the project's `CLAUDE.md` names whose behaviour changed, and re-run each snippet whose output changed, pasting the real output.
- [ ] 19. Delete the ticket's entry from the not-built-yet doc, write what shipped into the doc users rely on, and fix each **Language** term the build made stale.
- [ ] 20. When the ticket's ruling departs from a line of `~/.claude/rules/outputty-*.md`, add one line to the repo's `CLAUDE.md` naming that line and the departure.
- [ ] 21. After the docs layer, start a review subagent per the `review` skill on the ticket's PR, on Sonnet when the ticket's **Complexity** is `simple`, on Opus otherwise, and for a `high` ticket with `effort: "high"` and `, complexity high` added to its prompt.
- [ ] 22. Sense-check its report, answer every finding and recheck until `clean`, per [references/review-loop.md](references/review-loop.md). A `HALT` report pauses the ticket, per [references/blocked.md](references/blocked.md#principles-halt).
- [ ] 23. Run every Implementation-criteria case and the **How to validate**, and paste each real output into the PR's **Solution** (a `stack` ticket: the top PR).
- [ ] 24. A failing case goes back to step 15. Go on only when every case passes and the stub list in [references/branches-and-prs.md](references/branches-and-prs.md) prints nothing.
- [ ] 25. Report in the shape of [references/report.md](references/report.md), and offer `/outputty:dream` in one line, naming the workflow change that would have prevented the complexity found in step 17.
- [ ] 26. Start a Haiku agent briefed to read the whole PR diff and report three lines: a public API change, possibly breaking functionality, a major refactor.
- [ ] 27. Return to the coordinator the PR (a `stack` ticket: the top PR), the criteria outputs, the three lines, three lines on what the ticket delivered, the inferences and the follow-up list.
- [ ] 28. After the ticket is closed, remove the review's leftovers with `cleanup.mjs <pr>`.

## Do

- Record each milestone with `feed.mjs add <n> <event> "<one line>"`: `started`, `layer pushed`, `review started`, `review returned`, `recheck`, `docs`, `master review`, `criteria` and `ready`.
- Run the exact steps with their scripts, never by hand, as `node ~/.claude/skills/outputty-build/references/<script>`: `layer.mjs`, `checks.mjs`, `drift.mjs`, `cleanup.mjs` and `feed.mjs`.
- The ticket and board commands are the `tracker` skill's scripts.
- Write code per `~/.claude/rules/outputty-code.md` and the rule file of the code's language: bring the code the ticket touches to them, and list code beyond that as a follow-up ticket.
- Run a classification task, such as the merge classifier of step 25, on Haiku; run it on Sonnet only for a named exception.
- Commit one action at a time, about 400 lines of code at most.
- Run the typecheck and write type-level tests after the ticket's last layer; a ticket about aligning typechecks runs the typecheck on every layer.
- With a prototype, read its diff and stubs first: its tests are the contract, its code a draft, each stub work a layer designs.
- With no command that measures two shapes, build the simpler shape.
- A choice the ticket, the docs or the nearest code already settles is no judgement call; try nothing else.
- Defer work the ticket does not name, however close, and any part the happy path does not need, per the same file, and leave it out of every layer.
- File each deferred part yourself as a `ready` ticket per the `tracker` skill, and return each as `Deferred: <part> - #<m>`; drop an idea or a distraction not worth a ticket.
- Answer each finding with one pointer, recorded with `settle.mjs reply <pr> <tag> "<pointer>"`: a `file:line` at the pushed head, a commit, a ticket line, or the user's words from this session quoted exactly.
- With no pointer, reply `no proof` and remove the change or defer it.
- Ask a question through a question session per the `herdr` skill's Question case, as [references/blocked.md](references/blocked.md#questions) says; never ask the user in your own context.

## Don't

- Don't infer the `stack` label from size.
- Don't start a plan session without its reason: the ticket comment, and the Why and What of the prompt, come first.
- Don't ask `advisor` for a way to enable a new pattern, an experiment or an unplanned design.
- Don't invent a pointer.
- Don't edit the ticket or the pushed history once the review has recorded its findings, except to amend or defer, and to split the commits a `stop` verdict named.
- Don't close or reopen a finding: only the review's recheck does.
- Don't start a subagent or fork to implement a layer from inside a ticket agent: it makes every edit itself.
- Don't start a fork except for the trial of step 12.
- Don't start any subagent except the review subagent, its rechecks and the merge classifier of step 25; the coordinator starts the ticket agent and the validation subagents.
- Don't run another review skill or agent beside the `review` skill, except step 25's classifier: an independent validator runs once per ticket against its Implementation criteria, and again only when a criterion failed.
- Don't start a merge or `READY` yourself.
- Don't ask the user, or start a plan session, to choose between amending, folding in and filing a new ticket.
- Don't write a review comment or resolve one on GitHub; findings live in the review's `tmp/review-<pr>.json`.

## Glossary

- **Seam** - the place in the code where new behaviour plugs in.
- **Sibling** - the existing code nearest to the requirement, which the build copies.
- **Gating** - the ticket's line saying whether the change ships behind a flag, and its name.
- **Drafted against** - the ticket's line naming the `main` commit the plan read.
- **Spike** - one test case that proves or disproves an assumption.
- **Observable** - the measurement that decides between two shapes, such as run time.
- **`advisor`** - the stronger reviewer model a session can consult.
- **Build-story artifact** - the page a build session publishes about what it built.
- **Not-built-yet doc** - the doc the project's `CLAUDE.md` names for what is open.
- **`L<k>`** - the number of the criterion, or of the layer of a `stack` ticket, in a commit title.
- **Review** - the `review` skill, run by a review subagent the build starts: it records its findings in a file, and only its recheck closes them.
- **Merge classifier** - the Haiku agent of step 25; its three lines ride in the `READY` message.
