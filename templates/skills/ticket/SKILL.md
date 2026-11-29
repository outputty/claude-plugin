---
name: ticket
description: "Builds one ticket, or one layer of a stack ticket, to a PR ready for review with its docs layer last, and returns the PR and what it delivered. Run by the outputty:ticket agent that a build session starts; not typed."
argument-hint: "<number> [layer <k>]"
---

# ticket

`<n>` is the ticket number in your prompt. You are the **ticket agent**: you build in your own context, one ticket or one layer of a `stack` ticket, and return to the coordinator, the build session that started you. Every ticket, board and PR command is in the `tracker` skill.

A ticket lands as one PR, with every layer's commits pushed onto it. Only a ticket labelled `stack` lands as one PR per layer; the planning that filed it set that label.

## Steps

Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. Read the ticket: body, labels, comments. Its **Implementation criteria** are the end state.
  - Send a ticket back when its body leaves a ruling open, has no **How to validate**, or has a ruling that changes the call or the outputs its `## Solution` shows: send it back with `tickets.mjs send-back <n> --why "…" --what "…"`, start its plan session per the `herdr` skill's Plan case with the same Why and What, ask the user nothing, and return to the coordinator.
  - Stop at a ticket labelled `spike`: run it, comment the findings, ship no code.
  - Run the ticket's **How to validate** before the first edit.
- [ ] 2. Before any edit, write each premise the ticket and the planned change rest on into the ticket's `## Assumptions` as `<premise> - checked: <file:line or doc section>`. Check each against current `main`: the docs and rules the project's `CLAUDE.md` names, the **Sibling**, every caller of a changed signature, and the pattern the nearest code follows.
  - A premise that fails on behaviour or shape sends the ticket back to planning, per step 1; a count that moved since planning never does.
  - Run `drift.mjs <n>`, which lists each path the ticket names as changed, unchanged or gone since it was drafted, and note each beside its premise.
- [ ] 3. Claim the ticket with `tickets.mjs claim <n>` and move it with `board.mjs move <n> "in progress"`.
- [ ] 4. Read the docs and rules the project's `CLAUDE.md` names for what the ticket touches. Find the **Sibling** and the seam, and read them.
  - With a prototype, read its diff and its stubs first, listed per the `tracker` skill: its tests are the contract, its code is a draft the build may rewrite, and each stub is work a layer designs.
- [ ] 5. Split the work into layers, docs last, each leaving the program working: `main` would work if the build stopped after it.
- [ ] 6. Follow the ticket's **Gating** line: with `none`, build without a flag. Otherwise gate at construction: the orchestrator passes a parameter, or chooses which class to construct, and a step never reads a flag. When the change cannot be isolated that way, copy the step or class, gate which copy is constructed, and later promote the copy or delete it, each time with the flag. Before a flag's default flips, run the tests of every path it gates.
- [ ] 7. Post the plan as a ticket comment, in the shape of [references/plan-comment.md](references/plan-comment.md).
  - Before you post it, check the plan against what the review will check, each answer from the ticket and from the docs and code you read in steps 2 and 4, and fix or cut the plan until every line has an answer. The answers stay in the comment under Solution as `Checks:`.
  - Commits: each planned commit does one action, with its why in one line, and none passes about 400 code lines.
  - Criteria: each Implementation criterion, with the code that makes it true and the test that proves its example output.
  - New: each file, export, type, dependency and flag the plan adds, with the ticket line or the sibling `file:line` it comes from; an item with neither is cut.
  - Removed: each file or export the plan deletes, with its ticket line or its named replacement.
  - Smallest: the files and functions of the smallest change that meets the criteria; an abstraction with one call site is inlined.
  - Rules: each documented rule the change touches, and how the plan keeps it.
  - Docs: each doc and **Language** term the change touches.
- [ ] 8. Decide whether the ticket can be actioned as written, from steps 1 to 7; call `advisor` before the first edit only when it cannot be decided, or the plan rests on a premise you could not check.
- [ ] 9. When two shapes both serve the ticket and which is better is unclear, such as the faster one or the cleaner code design, name the observable that would decide it and, when a command measures it, run one trial fork per shape, each judged on that observable. Commit first, then start each fork with `isolation: "worktree"`: its own worktree from the last commit. Cherry-pick the winning trial's commit from the branch its result names, and remove every fork's worktree. With no command that measures it, build the simpler shape. A choice the ticket, the docs or the nearest code already settles is no judgement call; try nothing else.
- [ ] 10. Start the build branch from the ticket's **Base** per the `tracker` skill's PRs. A `stack` ticket starts each layer's branch per Stacked PRs. Open each PR against the feature branch the prompt names (`feature <branch>` in your prompt), and against `main` when it names none.
- [ ] 11. For every layer, in order, check before each commit that `git branch --show-current` names the branch this layer commits on.
  - List every file the layer will touch, and read each one whole with `Read`, once, before the first edit; read a file again only after it changed.
  - Make the edits per the code rules in `~/.claude/rules/outputty-code.md`, with their tests, and run the tests the change reaches after each change.
  - Once the tests prove a change works, read the whole function it sits in and simplify it: split it into an orchestrator and steps, flatten it with guard clauses, and keep each step, a command or a query, to as few jobs as possible, ideally one. Run the tests again.
  - Then read each caller of that function. When a change in the caller lets the function drop a check, a branch or a parameter, make the fix there instead and simplify the function again. A caller change that alters the call or the outputs the ticket's `## Solution` shows goes back to planning, per step 1.
  - Delete the docstring of each unit an edit changes before making the edit, and write a new one after it, from the unit's code and from where the unit is used outside the tests: the old text is not a draft and not a source. Then search the code outside the tests for each caller and each term the new docstring names, and cut what the search does not find.
  - Commit each chunk with its test once the run is green: `<type>(<scope>): <title>, L<k> (#<n>)`, Conventional Commits. Keep each commit to one action and, tests, documentation and snapshots aside, to about 400 lines of code: a cleanup is its own commit. Say why the change was made in one sentence under the title.
  - Run `checks.mjs --base <base> --cmd "<the repo's format check>" --cmd "<its lint>"` over the layer: it counts an error as pre-existing only when the base commit prints it too. Fix every `newErrors` entry and run it again, and publish the layer only when its verdict is `pass`.
  - Put core functionality first: run the typecheck command and write type-level tests only after the last layer of the ticket, the last PR of a `stack`, unless the ticket is about aligning typechecks.
  - Publish the layer with `layer.mjs publish --base <base> [--below <branch under it>] [--stack] --title "<title>" --body-file tmp/pr.md`: it pushes, opens the ticket's PR once (a `stack` ticket: this layer's PR, on the layer below) and links the stack on GitHub in the same call.
  - Call `advisor` when a fix fails, before the next attempt.
  - When blocked, call `advisor` on the ticket, its Implementation criteria and the blocker. When it finds a part of the ticket that can ship, build that part, edit the ticket to what ships, file the rest as a `needs-planning` ticket with its criteria moved there and a line saying the build cut it, start a plan session for it per the `herdr` skill's Plan case with the ticket's Why and What, and wrap the ticket up. When nothing can ship, halt the ticket: commit and push the work so far, comment the state and the blocker on the ticket, label it `needs-planning`, start a plan session for it the same way, and return to the coordinator.
  - Before any question to the user, read the open tickets that follow this one - the tickets it blocks, the others in its stack, and any that names its files or terms - and answer it from their bodies: work a following ticket's Implementation criteria carry stays with that ticket, so close this one with the comment `left to #<m>: <the part>`; a gate such as a budget that those criteria state is the gate. Ask only when no following ticket settles it.
  - After `advisor` gave no clear answer and no following ticket settled it, ask through a question session per Questions, naming the PR and the layers pushed so far, when a fix fails twice after a real diagnosis (give both diagnoses), a layer cannot leave the program working on its own, the layer plan no longer serves the ticket, or the change breaks something outside the ticket (name it in one line and list its fix as a follow-up ticket; never absorb it into a layer).
  - On the user's "branch it" for a broken part that can be its own work: list it as a follow-up ticket blocked by this one, move its cases there, revert its commits (a `stack` ticket closes its PR), and continue.
  - On a false premise that nothing severs: comment the findings, close the ticket's PR (a `stack` ticket closes its layer PRs), send the ticket back to planning with its own plan session, and return to the coordinator.
  - Publish or republish the build-story `Artifact` (same file path): one section per layer, under the plan comment's headings, with a before/after example under Solution. A UI layer embeds screenshots.
- [ ] 12. Review the build's diff for complexity the Implementation criteria do not need, and simplify it before the review, on the branch of the layer that owns it for a `stack` ticket.
- [ ] 13. After the simplify pass, start a review subagent per the `review` skill on the build's PR, the quick review: the `outputty:review` agent, with the prompt `mode review, PR <n>, base <base>, round 1`, and nothing else; a rerun after a sense check adds `; check: <what it missed>`. It posts every finding as a thread on the PR and returns a `report` and a `next`. Skip it when `git diff --name-only <base>...HEAD`, from the branch the build started from, lists only documentation and test files, snapshots included.
  - Sense-check every report, in every mode: 0 threads is not a pass. The report's `Steps taken` must show every step its mode requires, each with its evidence - `review`: 2 and 3, `docs`: 2 and 7, `master`: 2, 4 and 5, `recheck`: 8 and 9 - and you judge that evidence against `git diff --stat <base>...HEAD`: a step with no evidence, or evidence that names nothing the diff changed, was skipped. Start the review again, naming what it missed after `check:`, when a step was skipped, the run ended on an error, a missing script or a merged PR, `Not run` lists something the ticket needs, or the summary could describe any diff. On 0 threads for 80 or more code lines, or for any stack, open the diff yourself for one broken rule, invented pattern or unjustified complexity, and start the review again naming it. Record one line with `feed.mjs add <n> "review returned" "Sense check: <what the review covered> against <what the diff changed>"`.
  - When the review subagent returns, write its `report` whole to a file and record it with `feed.mjs report <n> "review returned" <file>`, whatever its size and also at 0 threads, so the coordinator shows the user the work left, each change with its link, its code and its test, before you touch any thread; then do what its `next` says: it names the commits to split, the threads to address, the recheck to run, or the open threads to leave for the user.
  - Address every thread, listed per the `tracker` skill: fix it with one commit per fix, judge the changed-files test output, push, and reply `Fixed in <sha>: <file:line>`; or reply per the Do lines with the pointer that shows the finding wrong. A question in a thread is answered the same way; a thread that asks the user to decide goes to a question session, and its reply says so. Fix a finding that breaks an assumption before the docs layer, and check a fix that changes behaviour against the user docs the project's `CLAUDE.md` names.
  - A `stack` ticket commits each fix on the branch of the layer that owns the file, and rebases the stack with `layer.mjs restack --base <base> --top <top branch> --changed <that layer's branch>`.
  - Start a recheck subagent as `next` says, and record each recheck's report the same way, as `recheck`. Start one only when `status.mjs <pr> <round> --check` says `open`, which it does after a fix commit or a reply landed on a thread the last round left open; on `idle`, start none, and send each thread that waits on the user to a question session. Only the recheck closes a thread. Return to the coordinator when the last recheck says `clean`, or says `idle` with every open thread waiting on a question session, and name those threads in your return.
- [ ] 14. Docs layer: use the `documentation` skill. Rewrite each user doc that the project's `CLAUDE.md` names whose behaviour the build changed, and re-run each snippet whose output changed, pasting the real output.
  - Delete the ticket's entry from the not-built-yet doc that `CLAUDE.md` names, and write what the build delivered into the doc a user relies on.
  - Fix any `CLAUDE.md` **Language** term the build made stale.
  - When the ticket's ruling departs from a line of `~/.claude/rules/outputty-*.md`, add one line to the repo's `CLAUDE.md` naming that line and the departure.
  - Then start the review subagent in `docs` mode once, address its threads like any other, and start a recheck.
- [ ] 15. Call `advisor` on the finished diff, and fix what it finds.
  - Then run the master review of the whole ticket, once: always for a ticket of several PRs or layers; for one PR when `facts.mjs` lists a reason in `masterAdvised` or the change reaches past its own files; never for a very small, self-contained ticket, which keeps the quick review and runs the project's whole check suite once. A `stack` ticket first opens a draft PR from its top branch into the first layer's base, `gh pr create --draft --base <base> --head <top branch> --title "master review of #<n>" --body "Whole-ticket review of #<n>; never merged."`, which shows the whole diff. Start the `outputty:review` agent with `mode master, PR <pr>, base <base>, round 1`, sense-check and address it like any review, file each plan finding (`P<n>`) as a `needs-planning` ticket with its own plan session, and close the draft PR when the recheck says `clean`.
- [ ] 16. Run every Implementation-criteria case and the ticket's **How to validate**, and paste each real output into the PR's **Solution** (a `stack` ticket: the top PR). A failing case goes back to step 11, and every case runs again.
  - Go on only when every case passes and the `tracker` skill's stub list prints nothing.
- [ ] 17. Republish the artifact with the docs section.
- [ ] 18. Report in the shape of [references/report.md](references/report.md), and offer `/outputty:dream` in one line, naming the workflow change that would have prevented the complexity found in step 12.
- [ ] 19. Start a Haiku agent briefed to read the whole PR diff and report three lines: a public API change, possibly breaking functionality, a major refactor. Return to the coordinator the PR (a `stack` ticket: the top PR), the Implementation-criteria outputs, the three lines, three lines of what the ticket delivered, and the list of follow-ups; the coordinator sends `READY`, merges, closes the ticket and files the follow-ups. Start no merge, `READY` or follow-up ticket yourself.
- [ ] 20. After the ticket is closed, remove the review's leftovers with `cleanup.mjs <pr>`. A ticket agent returns here; its context ends with it.

## Do

- Record each milestone with `feed.mjs add <n> <event> "<one line>"`: `started`, `plan posted`, `layer pushed`, `review started`, `review returned`, `recheck`, `docs`, `master review`, `criteria` and `ready`.
- Run the ticket's exact steps with its scripts, never by hand, as `node ~/.claude/skills/outputty-build/references/<script>`: `layer.mjs`, `checks.mjs`, `drift.mjs`, `cleanup.mjs` and `feed.mjs`. The ticket and board commands are the `tracker` skill's scripts.
- Write code per `~/.claude/rules/outputty-code.md` and per the rule file of the code's language. Code the ticket touches is brought to them; code beyond that is listed as a follow-up ticket.
- Keep the code rules: their structure is never the complexity that step 12 removes.
- On a session running on Fable, never call `advisor`: where a step calls it and a clean context adds value, start a general-purpose agent briefed for that task instead.
- Run a classification task, such as the merge classifier of step 19, on Haiku; run it on Sonnet only for a named exception.
- List work the ticket does not name, however close, as a follow-up ticket, and leave it out of every layer.
- Consult `advisor` to reinforce what exists and to check the work belongs to the big picture: reuse a sibling, trace each addition to the ticket, write less code, write only the tests a criterion needs, commit small.
- Answer each review thread with a reply that holds one pointer: a `file:line` at the pushed head, a commit, a ticket or plan-comment line, or the user's words from this session quoted exactly. With no pointer, reply `no proof` and say the change is removed, or listed as a follow-up ticket; then do it.
- Start the dev or preview server of a UI ticket with `--host 0.0.0.0` before the first edit, print its LAN URL, and show a screenshot or mock before changing a page's look.
- Send a ticket back, cut or halted with `tickets.mjs send-back <n> --why "<the premise, ruling or constraint that stops the build, with the ticket line or `file:line`>" --what "<what the ticket now needs: the work left, the choice planning must make and the tickets it touches>"`, which posts the `needs-planning:` comment, then start its plan session per the `herdr` skill's Plan case with the same Why and What; the script refuses a send-back or a plan prompt with no Why or What.
- Hold each follow-up and each idea or distraction in a list - its title, why and its blocker - file none while building except the `needs-planning` ticket of a cut or a plan finding, and return the list to the coordinator, which files it per the `tracker` skill once the PR is open or merged. File one earlier only when the build cannot go on without it.
- Ask a question through a question session per the `herdr` skill's Question case, with `--builder <the coordinator's name from your prompt>`, naming the PR and the layers pushed so far; go on with the next step it does not touch. Its `ANSWER <k>` reaches you from the coordinator as a message; apply it where it changes a step. Never ask the user in your own context.

## Don't

- Don't infer the `stack` label from size.
- Don't start a plan session without its reason: the ticket comment and the Why and What of the prompt come first.
- Don't ask `advisor` for a way to enable a new pattern, an experiment or an unplanned design.
- Don't invent a pointer, and don't edit the ticket, the plan comment or the pushed history once the review has posted, except to split the commits a `stop` verdict named.
- Don't resolve, close or reopen a review thread: only the review's recheck does.
- Don't start a subagent or fork to implement a layer from inside a ticket agent: it makes every edit itself, however many files or however long the context. A fork is for the trial of step 9 only. A ticket agent starts the review subagent, its rechecks and the merge classifier of step 19; the coordinator starts the ticket agent and the validation subagents.
- Don't run another review skill, agent or tab beside the `review` skill, except the merge classifier of step 19 and a review the goal adds: an independent validator runs once per ticket against its Implementation criteria, and again only when a criterion failed.

## Glossary

- **Seam** - the place in the code where new behaviour plugs in.
- **Sibling** - the existing code nearest to the requirement, which the build copies.
- **Gating** - the ticket's line saying whether the change ships behind a flag, and its name.
- **Drafted against** - the ticket's line naming the `main` commit the plan read.
- **Spike** - one test case that proves or disproves an assumption.
- **`advisor`** - the stronger reviewer model a session can consult.
- **Build-story artifact** - the page a build session publishes about what it built.
- **Observable** - the measurement that decides between two shapes, such as run time.
- **Not-built-yet doc** - the doc the project's `CLAUDE.md` names for what is open.
- **`L<k>`** - layer number `k` in a commit title.
- **Review** - the `review` skill, run by a review subagent the build starts: it posts its findings as threads on the PR, and only its recheck resolves them.
- **Merge classifier** - the Haiku agent that reads a PR's whole diff and reports a public API change, possibly breaking functionality and a major refactor; its three lines ride in the `READY` message.
