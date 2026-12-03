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
- [ ] 3. At a ticket labelled `spike`, run it, comment the findings and finish: the findings are the only output.
- [ ] 4. Settle each ruling its body leaves open per [references/blocked.md](references/blocked.md), recording `Inferred: <ruling> - <source>`. Amend this ticket or defer a part of it, per [references/blocked.md](references/blocked.md#amend-or-defer), instead of asking.
- [ ] 5. Send the ticket back, per the same file, only when it has no **How to validate**, or when step 7 says so.
- [ ] 6. Run `drift.mjs <n>`, which lists each path the ticket names as changed, unchanged or gone since its **Drafted against** commit.
- [ ] 7. A premise that fails on behaviour or shape sends the ticket back, per step 5; a moved count leaves the ticket as it is.
- [ ] 8. Claim the ticket with `tickets.mjs claim <n>` and move it with `board.mjs move <n> "in progress"`.
- [ ] 9. Read the docs and rules the project's `CLAUDE.md` names for what the ticket touches. Find the **Sibling** and the seam, and read them.
- [ ] 10. Work through the Implementation criteria in order, one commit per criterion with its test, docs last. Only a `stack` ticket splits into layers, one PR each, each leaving the program working.
- [ ] 11. Follow the ticket's **Gating** line: with a flag, gate where the code is constructed; with `none`, build without one.
- [ ] 12. Start the build branch from the ticket's **Base** and open each PR per [references/branches-and-prs.md](references/branches-and-prs.md); a `stack` ticket starts each layer's branch the same way.
- [ ] 13. For each criterion, in order (a `stack` ticket: each layer): build it, test it, commit it through the repo's pre-commit hook, publish it, per [references/build-layer.md](references/build-layer.md).
- [ ] 14. Publish the build-story `Artifact`: one section per layer with a before/after example, screenshots for a UI layer; republish it after the docs layer and again with the docs section.
- [ ] 15. Docs layer: use the `documentation` skill. Rewrite each user doc the project's `CLAUDE.md` names whose behaviour changed, and re-run each snippet whose output changed, pasting the real output.
- [ ] 16. Delete the ticket's entry from the not-built-yet doc, write what shipped into the doc users rely on, and fix each **Language** term the build made stale.
- [ ] 17. When the ticket's ruling departs from a line of `~/.claude/rules/outputty-*.md`, add one line to the repo's `CLAUDE.md` naming that line and the departure.
- [ ] 18. Skip this step for a `simple` ticket. With every layer built, its docs layer done and the commit hook green, read the review criteria: `~/.claude/skills/outputty-review/references/master-brief.md` and the briefs of the eight axes beside it (principles, standards, spec, correctness, provenance, tests, simplicity, docs) and `judge-brief.md`. Then call `advisor` once, naming the ticket's PR, and ask for the master review of the whole ticket: each finding with a quoted line as proof and whether it sends the build back. Fix each finding that sends the build back, one commit per fix, and push. Say in the PR's Assumptions, with one pointer you opened, why you reject another. Call it no second time. A Principles finding pauses the ticket, per [references/blocked.md](references/blocked.md#principles-halt).
- [ ] 19. Run every Implementation-criteria case and the **How to validate**, and paste each real output into the PR's **Solution** (a `stack` ticket: the top PR).
- [ ] 20. A failing case goes back to step 13. Go on only when every case passes and the stub list in [references/branches-and-prs.md](references/branches-and-prs.md) prints nothing.
- [ ] 21. Report in the shape of [references/report.md](references/report.md), and offer `/outputty:dream` in one line.
- [ ] 22. Start a Haiku agent briefed to read the whole PR diff and report three lines: a public API change, possibly breaking functionality, a major refactor.
- [ ] 23. Return to the coordinator the PR (a `stack` ticket: the top PR), the criteria outputs, the three lines, three lines on what the ticket delivered, the inferences and the follow-up list.

## Do

- When a milestone lands (`started`, `layer pushed`, `docs`, `advisor`, `criteria`, `ready`), record it with `feed.mjs add <n> <event> "<one line>"`.
- Run `layer.mjs`, `checks.mjs`, `drift.mjs`, `cleanup.mjs` and `feed.mjs` as `node ~/.claude/skills/outputty-build/references/<script>`; the ticket and board commands are the `tracker` skill's scripts.
- Write code per `~/.claude/rules/outputty-code.md` and the rule file of the code's language; bring the code the ticket touches to them and defer code beyond that.
- Run a classification task, such as the merge classifier of step 22, on Haiku, or on Sonnet for a named exception.
- Commit one action at a time, about 400 lines of code at most.
- After the ticket's last layer, run the typecheck and write type-level tests; on a ticket about aligning typechecks, run the typecheck on every layer.
- With a prototype, read its diff and stubs first: its tests are the contract, its code a draft, each stub work a layer designs.
- When no command measures two shapes, build the simpler shape.
- When the ticket, the docs or the nearest code settles a choice, take that choice.
- When a piece of work is not named by the ticket, however close, or the happy path does not need it, defer it per the same file and keep it out of every layer.
- When a part is deferred, file it as a `ready` ticket per the `tracker` skill and return it as `Deferred: <part> - #<m>`; drop an idea or a distraction not worth a ticket.
- When a layer needs a new pattern, an experiment or an unplanned design, defer it.
- Build a ticket as layers only when it carries the `stack` label.
- When a plan session starts, comment the ticket first and write the Why and What of the prompt.
- Choose between amending, folding in and filing a new ticket yourself.
- Make every edit of a layer yourself, and start a subagent only for the merge classifier of step 22; the coordinator starts the ticket agent and the validation subagents.
- Run an independent validator once per ticket against its Implementation criteria, and again only when a criterion failed.
- Leave the merge and the `READY` message to the coordinator.
- When a question needs the user, ask it through a question session per the `herdr` skill's Question case, as [references/blocked.md](references/blocked.md#questions) says.

## Glossary

- **Seam** - the place in the code where new behaviour plugs in.
- **Sibling** - the existing code nearest to the requirement, which the build copies.
- **Gating** - the ticket's line saying whether the change ships behind a flag, and its name.
- **Drafted against** - the ticket's line naming the `main` commit the plan read.
- **Spike** - one test case that proves or disproves an assumption.
- **`advisor`** - the stronger model, Fable, that a session consults; the ticket agent calls it once on its finished build as the review.
- **Build-story artifact** - the page a build session publishes about what it built.
- **Not-built-yet doc** - the doc the project's `CLAUDE.md` names for what is open.
- **`L<k>`** - the number of the criterion, or of the layer of a `stack` ticket, in a commit title.
- **Review** - the one `advisor` call on a finished ticket, with the `review` skill's briefs as its criteria.
- **Merge classifier** - the Haiku agent of step 22; its three lines ride in the `READY` message.
