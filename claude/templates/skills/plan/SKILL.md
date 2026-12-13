---
name: plan
description: 'Plans one ticket with the user and files it. Use as /plan with an idea, a ticket number or a prototype branch, or on "plan this" or "let''s plan".'
argument-hint: "<idea> | <ticket#> | prototype/<name> | question <k> from <builder>: <question>"
---

# plan

Input: an idea, a ticket labelled `needs-planning` or `parked`, or a `prototype/<name>` branch. Output: one ticket a build session can take.

For `question <k> from <builder>: <question>`, run **Question mode**.

## Steps

Copy this checklist into your first reply. Tick each item when done:

- [ ] 1. Read `principles.md` and the docs `CLAUDE.md` names. If the idea contradicts a principle, say so in your first reply. Quote the principle line and the part that contradicts it. Make it the first decision: keep the principle and change the idea, or agree a new principle. A new principle comes first: write it into `principles.md` as a prescription under the governing sentence of its section, add new terms to **Language** in `CLAUDE.md`, and land both in a PR of their own, merged before you file.
- [ ] 2. `/plan <n>`: read the ticket and its comments (see `tracker`). Open with the **Why** and **What** of its last `needs-planning:` comment.
- [ ] 3. `/plan prototype/<name>`: read the diff against `main`. The tests are requirements. Each `TODO: stub` is a decision.
- [ ] 4. Run the **XY check**, and ask of each feature, fix and assumption what need it serves. Drop what the need does not justify. Its branches are the first decision of the tree. Ask it first.
- [ ] 5. Run the **Spikes** rules. Map the idea as a tree of decisions, as in [references/decision-tree.md](references/decision-tree.md). Show it every round.
- [ ] 6. Each round, ask every ready decision with `AskUserQuestion`, four per call, any topic, as in [references/question.md](references/question.md).
  - Ready: the prerequisites are settled, and it changes what the user sees or ships, or the user opened it.
  - After every round, write the answers and the draft to the scratch file.
- [ ] 7. Ask how only when the thing is new. When a pattern in the repo shows it, say which and ask nothing. For the place in hand and one level up, list what a fix changes: code, tests, seams, callers. Present each level with `AskUserQuestion`, four per call, your recommendation first. A new capability: list the shapes in the order of **Structure** in the code rules. Each level not picked is one line under **Attempted**.
- [ ] 8. `## Solution` is the end state: inputs, outputs, and the call the user writes. Name no files, symbols, seams or how. A how from the interview (write a test, follow a pattern, run a command) stays out of the ticket, in the Solution and in every criterion. Implementation criteria list only conditions whose failure makes the ticket inadmissible, each with a case that fails before the build and passes after it.
- [ ] 9. Decide yourself: **Gating**, **Complexity** (`simple`: one PR, no flag, a few lines in known places; `high`: a refactor or many modules; else `standard`), the `stack` label (only if the user said the build stacks), one ticket or several, blockers, base, priority, and the tickets it replaces.
- [ ] 10. Draft each ticket (see `tracker`). No **How to validate** from the interview: write one from the criteria. Ask once if the behaviour of the draft is settled.
- [ ] 11. On the user's yes to the draft, run `node ~/.claude/skills/outputty-plan/scripts/others.mjs ~/.claude/projects/<project>/plans <slug>`. It prints the other scratch files and every open ticket (`parked` and `needs-planning` too), ten to a line.
- [ ] 12. Start one agent per line, all at once, each with `model: "sonnet"` and `effort: "medium"`. Give it the end state and criteria of the draft, and its line. It returns `none` per item, or the conflict with its `file:line` or ticket line. A conflict: the draft breaks the item; the item breaks the draft; or both change the same behaviour.
- [ ] 13. Settle each conflict you can (a blocker, a narrower scope, replace or split) and tell the user in one line. Ask only when it changes behaviour the user settled, or the item is in a planning session still open. Name that session.
- [ ] 14. Then call `advisor` before filing, every time, once the draft and the conflict results are in. Put its answer into the draft and tell the user in one line. Ask again only if the behaviour changed. On a session running on Fable, start a general-purpose agent briefed with the draft in place of the `advisor` call.
- [ ] 15. File the ticket (see `tracker`) with its blockers, priority, **Base**, **Drafted against** (`git rev-parse origin/main` after `git fetch origin main`) and the `stack` label if asked. Label it with the feature it targets: `tickets.mjs tag <n> --feature feature/<slug>`. For later, label it `parked` in place of `ready`.
- [ ] 16. File each ticket the plan splits into the same way, with its own criteria and **How to validate**. Label one split from the ticket in planning `ready`, never `needs-planning`. No second planning session runs for it.
- [ ] 17. Resumed ticket: edit it in place and return it from planning. Parked ticket: unpark it with the Reverse command of `tracker`.
- [ ] 18. Post the plan record as one comment: the user's answers word for word, the research, the spikes, each dropped option and why, the decisions.
- [ ] 19. Delete the scratch file. Report the ticket number and its blockers.

### XY check

Run it before the first round, and for any decision that works around a constraint. A worked case: [references/xy-check.md](references/xy-check.md).

- [ ] 1. Write the ask (Y) and the goal (X) as end-to-end examples. If the ask has no X, ask for X first.
- [ ] 2. Read or run what X touches. Label each premise: grounded (cite the anchor), absent or unknown (offer a spike). Write the least X needs. Name each constraint that makes Y hard, and where it was set.
- [ ] 3. Branch into solutions for X, each with an example and a cost. Use these names:
  - Refuse the case: reject the input behind the constraint. Always list it.
  - Drop Y: X works without it.
  - Build Y as asked.
- [ ] 4. Put the branches in the tree as one decision, the least work first, and ask it first, with the branches as its options. Each branch not picked is one line under **Attempted**.

### Spikes

Run them before you object, claim or recommend.

- Object to the user's idea only after a spike shows it. Show the command and its output.
- Try the user's own direction first, in their words. Then the alternatives.
- A blocker is not an answer. Try every fix you can name, one spike each, before you return. Return each fix with its output.
- A claim about behaviour has its command and output beside it, or says "not run". A later run that contradicts an earlier claim is the first line of the reply.
- Show a design as one runnable example in the user's own shape, covering every case that exists today. List what it supports.
- Keep a **Settled** list in the scratch file. After a compaction, read it and the user's first message before the next round.

### Question mode

Ask the user one question, send the answer to the builder, then stop.

- [ ] 1. Read the ticket comment with the question (see `tracker`) and the files it names.
- [ ] 2. Ask it with `AskUserQuestion`, four per call, your recommendation first.
- [ ] 3. Send: `herdr agent prompt <builder> "ANSWER <k>: <answer, decisions, constraints, follow-ups>"`. Post it as a ticket comment too.

## Do

- `principles.md` is the desired future state. A ticket can be ahead of the code. Only the user changes a principle.
  - A ticket that contradicts `principles.md` is invalid and waits for that PR.
- Edit a repo file only for `principles.md`, after the user agreed. File a ticket only after the user settled the behaviour of the draft.
- End a plan at the filed ticket. Another session picks it up.
- A capability the code exposes on a layer, engine or runner is allowed. Plan a refusal, validation, warning or guard rail for it only if it is a provable code bug or the user says to fix it.

## Glossary

- **Spike** - one test case that proves or disproves an assumption.
- **Seam** - the place in the code where new behaviour plugs in.
- **Round** - one reply that shows the decision tree and asks every ready question.
- **XY check** - the checklist that holds the ask (Y) against the goal (X).
- **Attempted** - the ticket heading that lists each level not picked and what ruled it out.
- **Base** - the branch the build starts from.
- **Drafted against** - the `main` commit the plan read.
- **Stack** - one PR per layer.
