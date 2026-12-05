---
name: plan
description: 'Plans one ticket with the user and files it. Use as /plan with an idea, a ticket number or a prototype branch, or on "plan this" or "let''s plan".'
argument-hint: "<idea> | <ticket#> | prototype/<name> | question <k> from <builder>: <question>"
---

# plan

Input: an idea, a ticket number labelled `needs-planning` or `parked`, or a `prototype/<name>` branch. Output: one ticket a build session can take, with its end-to-end example, its Implementation criteria and its blockers.

Or, on `question <k> from <builder>: <question>`, a **Question mode** run: it ends with one answer sent to the builder.

## Steps

Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. Read `principles.md`, then the docs and rules the project's `CLAUDE.md` names that the idea touches; flag a contradiction with a principle at once, per the Do list.
- [ ] 2. `/plan <n>`: read the ticket and its comments per the `tracker` skill; the last comment, headed `needs-planning:`, holds the **Why** the build could not go on and the **What** the ticket now needs. Open the first round with them; the Why and What in the prompt summarise that comment.
- [ ] 3. `/plan prototype/<name>`: read the branch's diff against `main`, its tests and its stubs, the lines marked `TODO: stub`. The tests are the requirements the user saw working; each stub is a decision for the interview.
- [ ] 4. Map the idea as a tree of decisions, each branching into the decisions that depend on it, and open every round with it in the shape of [references/decision-tree.md](references/decision-tree.md).
- [ ] 5. Run the **XY check** first; its branches are the tree's first decision.
- [ ] 6. Each round, ask every decision whose prerequisites are settled that changes what the user sees or ships, or that the user opened for discussion, through `AskUserQuestion`, four per call, calls back to back, whatever their topic (a planning round departs from the style's one topic per round), after listing them in the reply in the shape of [references/question.md](references/question.md).
- [ ] 7. Write the questions and answers, each spike's result, the pick and the ticket draft to the scratch file at the end of every round.
- [ ] 8. Stop asking when every branch is visited and every assumption is stated.
- [ ] 9. Read the place in hand and list what a fix there changes: the code that moves, the tests that change, any new seam or type, and what breaks for a caller.
- [ ] 10. Read one level up (the caller's interface, or a shape that makes the failure unwritable) and list the same.
- [ ] 11. Present each level with that list through `AskUserQuestion`, four per call, your recommendation first. For a new capability, list the shapes in the order the code rules' **Structure** gives, and recommend the first that works. Every level not picked becomes one line under the ticket's **Attempted**, with what killed it.
- [ ] 12. Write the ticket's `## Solution` as the end state the pick produces: the inputs that change and the outputs once built, and for a new capability the call the user writes.
- [ ] 13. Leave files, symbols and seams to the build: it finds them.
- [ ] 14. Leave the how to the build: write the end state, and the build chooses its steps, tests and patterns.
- [ ] 15. State the why and the goals as a list in `## Problem`, and list under Implementation criteria only a condition whose failure makes the ticket inadmissible, each with the case that fails before the build and passes after it.
- [ ] 16. A ticket that sets a pattern shows the end state as its example.
- [ ] 17. Decide the ticket's **Gating** line (`none`, or the flag's name, only where the change cannot ship without one) yourself, and write it.
- [ ] 18. Decide its **Complexity** the same way: `simple` when one PR, no flag and a few lines in known places build it, `high` for a refactor or a change that reaches many modules, `standard` otherwise, on your own call.
- [ ] 19. Give the ticket the `stack` label only when the user said the build stacks, on your own call.
- [ ] 20. Size the work against one build and decide yourself whether it is filed as one ticket or several, what each is blocked by, its base and its priority, and which other tickets it supersedes: close, merge, split or reorder them yourself and list each move in the plan record.
- [ ] 21. Draft each ticket per the `tracker` skill; list only open questions under its `## Assumptions`.
- [ ] 22. When the interview gives no **How to validate**, write one from the Implementation criteria.
- [ ] 23. Then ask once whether the draft's behaviour is settled; the organization is not part of that question.
- [ ] 24. On a no, go back to the step the objection reopens, redraft, and ask again.
- [ ] 25. On the user's yes to the draft, check it against the rest of the work before anything else: list the other scratch files in `~/.claude/projects/<project>/plans/`, each another planning session's draft, and every open ticket per the `tracker` skill, `parked` and `needs-planning` included, then start one agent per ten of them, all at once, each with `model: "sonnet"` and `effort: "medium"`, briefed with the draft's end state and Implementation criteria and its slice. It returns, for each item, `none`, or the conflict with the `file:line` or ticket line that shows it: the draft breaks the item's interface or criteria, the item breaks the draft's, or both change the same behaviour.
- [ ] 26. Settle each conflict the draft can absorb yourself, by a blocker, a narrower scope, a supersede or a split per step 20, and tell the user in one line; ask only when a conflict changes the behaviour the user settled, or sits in a planning session still open, and name that session in the question.
- [ ] 27. Then call `advisor` before filing, every time: it checks each claim in the draft against its source, flags anything the problem does not need, and checks the change is the smallest that fixes the root cause.
- [ ] 28. Fold what it found into the draft and tell the user in one line what changed; ask again only when a finding changed the behaviour.
- [ ] 29. On a session running on Fable, start a general-purpose agent briefed with the same checks in place of the `advisor` call.
- [ ] 30. File the ticket per the `tracker` skill, with its blockers, a priority, its **Base** (`main`, or the prototype branch the plan started from), its **Drafted against** (`git rev-parse origin/main` after `git fetch origin main`) and the `stack` label when the user asked for one, and add it to the board; when the user says it is for later, label it `parked` in place of `ready`. File every ticket the plan splits into this way, each with its own Implementation criteria and **How to validate** written from this session's context, and label a ticket split from the ticket being planned `ready`, never `needs-planning`: no second planning session runs for it.
- [ ] 31. A resumed ticket is edited in place and returned from planning; a parked one returns unparked, by the `tracker` skill's Reverse command.
- [ ] 32. Post the plan record on the ticket as one comment: the user's answers word for word, the research, the spikes, every option and why it was dropped, and the decisions.
- [ ] 33. Delete the scratch file. Report the ticket number and its blockers.

### XY check

Run it before the first round, and again on any decision that works around a constraint an earlier ticket, plan record or session set. A worked case: [references/xy-check.md](references/xy-check.md).

- [ ] 1. Write the ask (Y) and the goal it serves (X), each as the end-to-end example the user would write. When the ask does not state X, make X the first question.
- [ ] 2. Read or run what X touches today, and label each premise per **Do**.
- [ ] 3. Write the least X needs to work, from first principles: its inputs, resources and invariants, such as how many connections one run holds at once.
- [ ] 4. Name each constraint that makes Y hard, and where it was set.
- [ ] 5. Branch into solutions for X, each with its end-to-end example and its cost:
- [ ] 6. Refuse the case: a hard requirement rejects the input behind the constraint, and is relaxed when a user needs it. List this branch every time.
- [ ] 7. Drop Y: X works without it.
- [ ] 8. Build Y as asked.
- [ ] 9. Put the branches into the tree as one decision, the one that makes X work with the least work recommended first, a new restriction included. Each branch not picked becomes one line under the ticket's **Attempted**.

### Question mode

On `/plan question <k> from <builder>: <question>`, ask the user that one question and send the answer to the builder, which ends the session.

- [ ] 1. Read the ticket comment that holds the question, per the `tracker` skill, and the files it names.
- [ ] 2. Ask it through `AskUserQuestion`, four per call, your recommendation first.
- [ ] 3. When the interview ends, send the builder the summary without being asked: `herdr agent prompt <builder> "ANSWER <k>: <the answer, then every decision, constraint and follow-up the session settled, in a few lines>"`, and post it as a ticket comment.
- [ ] 4. Report the answer and stop.

## Do

- Read `principles.md` first: it is the desired future state, so a ticket may be ahead of the code. Only the user's explicit say changes a principle. Settle each ruling by it.
- When the idea, or a ticket you resume, contradicts a principle, say so in your first reply, quoting the principle line and the part that contradicts it, and make the principle the tree's first decision: the user keeps it and the idea changes, or the user agrees a new principle.
- When the user agrees a new principle, write it into `principles.md` as a prescription under its section's governing sentence, add each new term to the **Language** section of `CLAUDE.md`, and land it in a PR of its own, merged before the ticket is filed; a ticket that contradicts `principles.md` as it stands is invalid and waits for that.
- Edit a repo file only for `principles.md` after the user agreed a change to it, and file a ticket only after the user has settled the draft's behaviour (step 23).
- Decide each step, fold, split and choice of organization yourself, note it in the plan record and go on.
- Write the scratch file to `~/.claude/projects/<project>/plans/<slug>.md`, outside the repo; `<project>` is the directory that holds `memory/`, and `<slug>` is the idea in kebab case or `ticket-<n>`. A restarted session reads it first.
- Offer a widening of scope as its own ticket and keep this one to the idea.
- Send a codebase hunt to the `Explore` agent and research to `WebFetch`, and keep asking the questions that do not depend on them.
- List each choice you decided yourself, per the style's Decisions, in the ticket.
- Label each premise before building on it: grounded (cite the anchor), absent (say so at once), or unknown (say so, and offer a spike). State inside each question the premise it rests on.
- Propose one canonical term when a term is vague or clashes with `CLAUDE.md`'s **Language**, and name the synonyms it replaces.
- Probe each boundary with a concrete scenario from the user's real use.
- Say so when an answer contradicts the code or an earlier answer, and ask which is right. Ask about the reversal of a written decision alone, before anything else.
- Name the smallest and the largest alternative before presenting a binary, argue the other side, and rank each objection high, medium or low, citing a source opened this session.
- Decide the observable before a spike runs, and record its answer in the scratch file.
- End a plan at the filed ticket: another session picks it up, and a build starts from `/build` or the orchestrator, however the user asks.
- Treat a capability the code exposes on a layer, engine or runner as allowed; plan a refusal, validation, warning or guard rail for it only when it is a provable code bug or the user explicitly says to fix it.

## Glossary

- **Spike** - one test case that proves or disproves an assumption.
- **Seam** - the place in the code where new behaviour plugs in.
- **Round** - one reply that shows the decision tree and asks every ready question.
- **XY check** - the checklist that holds the ask (Y) against the goal it serves (X) and branches into solutions for X.
- **Attempted** - the ticket heading that lists each level not picked and what killed it.
- **Base** - the ticket's line naming the branch the build starts from: `main`, or a prototype branch on GitHub.
- **Drafted against** - the ticket's line naming the `main` commit the plan read.
- **Stack** - one PR per layer, built only for a ticket labelled `stack`.
