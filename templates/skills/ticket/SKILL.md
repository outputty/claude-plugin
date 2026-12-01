---
name: ticket
description: "Builds one ticket, or one layer of a stack ticket, to a PR ready for review with its docs layer last, and returns the PR and what it delivered. Run by the outputty:ticket agent that a build session starts; not typed."
argument-hint: "<number> [layer <k>]"
---

# ticket

Input: the ticket number `<n>` in your prompt, and `layer <k>` for one layer of a `stack` ticket. Output: a PR ready for review, its docs layer last, and the report. You are the **ticket agent**: you build in your own context and return to the coordinator, the build session that started you. Every ticket, board and PR command is in the `tracker` skill. A ticket lands as one PR; only a ticket labelled `stack` lands one PR per layer.

## Steps

Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. Read the ticket: body, labels, comments. Its **Implementation criteria** are the end state. Run its **How to validate** before the first edit.
  - Settle each ruling its body leaves open per [references/blocked.md](references/blocked.md), recording `Inferred: <ruling> - <source>`. Send the ticket back, per the same file, only when a ruling changes a core premise of the product or the call or outputs its `## Solution` shows, when no source or trial settles it, or when it has no **How to validate**.
  - Stop at a ticket labelled `spike`: run it, comment the findings, ship no code.
- [ ] 2. Run `drift.mjs <n>`, which lists each path the ticket names as changed, unchanged or gone since its **Drafted against** commit. A premise that fails on behaviour or shape sends the ticket back, per step 1; a count that moved never does. Post no plan.
- [ ] 3. Claim the ticket with `tickets.mjs claim <n>` and move it with `board.mjs move <n> "in progress"`.
- [ ] 4. Read the docs and rules the project's `CLAUDE.md` names for what the ticket touches. Find the **Sibling** and the seam, and read them.
  - With a prototype, read its diff and stubs first: its tests are the contract, its code a draft, each stub work a layer designs.
- [ ] 5. Work through the Implementation criteria in order, one commit per criterion with its test, docs last. Only a `stack` ticket splits into layers, one PR each, each leaving the program working.
- [ ] 6. Follow the ticket's **Gating** line: with a flag, gate where the code is constructed and never inside a step; with `none`, build without one.
- [ ] 7. When two shapes both serve the ticket, or a ruling no source settles has several answers, and which is better is unclear, name the observable that would decide it and, when a command measures it, run one trial fork per shape, each judged on that observable. Commit first, then start each fork with `isolation: "worktree"`, all in one message. Cherry-pick the winning trial's commit and remove every fork's worktree. With no such command, build the simpler shape. A choice the ticket, the docs or the nearest code already settles is no judgement call; try nothing else.
- [ ] 8. Start the build branch from the ticket's **Base** and open each PR per [references/branches-and-prs.md](references/branches-and-prs.md); a `stack` ticket starts each layer's branch the same way.
- [ ] 9. For each criterion, in order (a `stack` ticket: each layer): build it, test it, simplify it, commit it, publish it, per [references/build-layer.md](references/build-layer.md). Commit one action at a time, about 400 lines of code at most. Run the typecheck and write type-level tests after the ticket's last layer; a ticket about aligning typechecks runs the typecheck on every layer. Then publish or republish the build-story `Artifact`: one section per layer with a before/after example, screenshots for a UI layer.
- [ ] 10. Review the build's diff for complexity the Implementation criteria do not need, and simplify it before the review, on the branch of the layer that owns it.
- [ ] 11. After the simplify pass, start a review subagent per the `review` skill on the build's PR, on Sonnet when the ticket's **Complexity** is `simple`, on Opus otherwise, and for a `high` ticket with `effort: "high"` and `, complexity high` added to its prompt, sense-check its report, address every thread and recheck until `clean`, per [references/review-loop.md](references/review-loop.md). Skip it when `git diff --name-only <base>...HEAD` lists only documentation and test files.
- [ ] 12. Docs layer: use the `documentation` skill. Rewrite each user doc the project's `CLAUDE.md` names whose behaviour changed, and re-run each snippet whose output changed, pasting the real output.
  - Delete the ticket's entry from the not-built-yet doc, write what shipped into the doc users rely on, and fix each **Language** term the build made stale.
  - When the ticket's ruling departs from a line of `~/.claude/rules/outputty-*.md`, add one line to the repo's `CLAUDE.md` naming that line and the departure.
  - Run the review in `docs` mode once, address its threads, and recheck.
- [ ] 13. Run the master review of the whole ticket, once, per [references/review-loop.md](references/review-loop.md#master-review); skip it for a `simple` ticket.
- [ ] 14. Run every Implementation-criteria case and the **How to validate**, and paste each real output into the PR's **Solution** (a `stack` ticket: the top PR). A failing case goes back to step 9. Go on only when every case passes and the stub list in [references/branches-and-prs.md](references/branches-and-prs.md) prints nothing.
- [ ] 15. Republish the artifact with the docs section.
- [ ] 16. Report in the shape of [references/report.md](references/report.md), and offer `/outputty:dream` in one line, naming the workflow change that would have prevented the complexity found in step 10.
- [ ] 17. Start a Haiku agent briefed to read the whole PR diff and report three lines: a public API change, possibly breaking functionality, a major refactor. Return to the coordinator the PR (a `stack` ticket: the top PR), the criteria outputs, the three lines, three lines on what the ticket delivered, the inferences and the follow-up list. Start no merge, `READY` or follow-up ticket yourself.
- [ ] 18. After the ticket is closed, remove the review's leftovers with `cleanup.mjs <pr>`.

## Do

- Record each milestone with `feed.mjs add <n> <event> "<one line>"`: `started`, `layer pushed`, `review started`, `review returned`, `recheck`, `docs`, `master review`, `criteria` and `ready`.
- Run the exact steps with their scripts, never by hand, as `node ~/.claude/skills/outputty-build/references/<script>`: `layer.mjs`, `checks.mjs`, `drift.mjs`, `cleanup.mjs` and `feed.mjs`. The ticket and board commands are the `tracker` skill's scripts.
- Write code per `~/.claude/rules/outputty-code.md` and the rule file of the code's language. Bring the code the ticket touches to them; list code beyond that as a follow-up ticket.
- Keep the code rules: their structure is never the complexity step 10 removes.
- Run a classification task, such as the merge classifier of step 17, on Haiku; run it on Sonnet only for a named exception.
- List work the ticket does not name, however close, as a follow-up ticket and leave it out of every layer. Hold each follow-up, idea and distraction in a list (title, why, blocker), file none while building except the `needs-planning` ticket of a cut or a plan finding, and return the list to the coordinator, which files it per the `tracker` skill once the PR is open or merged. File one earlier only when the build cannot go on without it.
- Answer each review thread with one pointer: a `file:line` at the pushed head, a commit, a ticket line, or the user's words from this session quoted exactly. With no pointer, reply `no proof` and remove the change or list it as a follow-up ticket.
- Ask a question through a question session per the `herdr` skill's Question case, as [references/blocked.md](references/blocked.md#questions) says; never ask the user in your own context.

## Don't

- Don't infer the `stack` label from size.
- Don't start a plan session without its reason: the ticket comment, and the Why and What of the prompt, come first.
- Don't ask `advisor` for a way to enable a new pattern, an experiment or an unplanned design.
- Don't invent a pointer, and don't edit the ticket or the pushed history once the review has posted, except to split the commits a `stop` verdict named.
- Don't resolve, close or reopen a review thread: only the review's recheck does.
- Don't start a subagent or fork to implement a layer from inside a ticket agent: it makes every edit itself, however many files or however long the context. A fork is for the trial of step 7 only. A ticket agent starts the review subagent, its rechecks and the merge classifier of step 17; the coordinator starts the ticket agent and the validation subagents.
- Don't run another review skill, agent or tab beside the `review` skill, except step 17's classifier and a review the goal adds: an independent validator runs once per ticket against its Implementation criteria, and again only when a criterion failed.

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
- **Review** - the `review` skill, run by a review subagent the build starts: it posts its findings as threads on the PR, and only its recheck resolves them.
- **Merge classifier** - the Haiku agent of step 17; its three lines ride in the `READY` message.
