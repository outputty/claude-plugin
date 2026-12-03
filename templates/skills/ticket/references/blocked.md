# When the build cannot go on

## Settle a ruling

A ruling the ticket leaves open is settled from a source, in this order:

1. The open, unparked tickets that follow this one (the tickets it blocks, the others in its stack, any that names its files or terms): their Implementation criteria and Solution.
2. Past work: merged PRs, the ledger, and the sibling code at `file:line`.
3. A `Recommend:` the ticket or its plan record carries.

A ruling on whether to refuse, validate or warn about a capability is settled as allowed: a capability the code exposes stays allowed unless it is a provable code bug or the user said to fix it.

Take the answer a source states, and record `Inferred: <ruling> - <source>` in the PR's Assumptions and in your return. When sources leave several answers and a command measures which is better, run step 12's trial and take the winner, recorded the same way.

When no source and no trial settles it, take the simpler shape and defer the rest per Amend or defer.

## Amend or defer

The ticket agent decides a ticket's scope itself: it chooses between amending, folding in and filing a new ticket on its own judgement.

- **Amend** a part that serves the ticket's own goal: edit this ticket's criteria and Solution in place with `gh issue edit`, comment what changed, and record `Amended: <what> - <why>` in the PR's Assumptions and in your return. Prefer it when the part ships in this PR at a small cost.
- **Defer** liberally: an edge case, hardening, a lock, a second capability, an error mode, a defect that was there before, a part that waits on an undecided ruling, a finding beyond the Spec, and a part whose removal unblocks other tickets. Remove its criteria and tasks from this ticket, file them as a `ready` ticket per the `tracker` skill (a body in the template's shape, with Complexity, How to validate, **Drafted against** and `--blocked-by` this ticket when it needs it), and finish this ticket on the happy path. Record `Deferred: <part> - #<m>` the same way.
- A part too loosely scoped to build is filed as `needs-planning` and waits for the user to plan it.
- Only a Principles finding of the advisor sends a ticket to planning for a principle, per Principles halt.

## Principles halt

When the advisor reports a finding on `principles.md`: stop the ticket, send it back per Send a ticket back with the finding's quoted principle and `file:line` as the Why and the principle the ticket needs agreed as the What, start its plan session, and return `HALT <n>` to the coordinator. Planning returns the ticket `ready` once the principle is settled, and its next build starts from the ticket as planned.

The planner and the advisor judge each ruling, ticket and change against `principles.md`.

## Send a ticket back

Send a ticket back, cut or halted with `tickets.mjs send-back <n> --why "<the premise, ruling or constraint that stops the build, with the ticket line or `file:line`>" --what "<what the ticket now needs: the work left, the choice planning must make, the tickets it touches>"`, which posts the `needs-planning:` comment, then start its plan session per the `herdr` skill's Plan case with the same Why and What. The script takes a send-back or a plan prompt that carries a Why and a What. Return to the coordinator.

## Blocked mid-build

When the code differs from what the plan assumed, such as a change that did not exist at plan time, call `advisor` once on the ticket, its Implementation criteria and the difference: it decides between going on and pushing back.

- When it rules the plan holds, build on.
- When it finds a part that can ship: build that part, defer the rest per Amend or defer, and wrap the ticket up.
- When nothing can ship: halt the ticket. Commit and push the work so far, comment the state and the blocker on the ticket, label it `needs-planning`, start its plan session the same way, and return to the coordinator.
- On a false premise that nothing severs: comment the findings, close the ticket's PR (a `stack` ticket closes its layer PRs), send the ticket back with its own plan session, and return.

## Questions

Before any question to the user, read the open, unparked tickets that follow this one (the tickets it blocks, the others in its stack, any that names its files or terms) and answer it from their bodies. Work a following ticket's Implementation criteria carry stays with that ticket: close this one with the comment `left to #<m>: <the part>`. A gate such as a budget that those criteria state is the gate.

When no following ticket settles it, and the `advisor`, if it ran, gave no clear answer, ask through a question session per Questions, per the `herdr` skill's Question case, with `--builder <the coordinator's name from your prompt>`, naming the PR and the layers pushed so far, when:

- a fix fails twice after a real diagnosis (give both diagnoses);

Go on with the next step the question does not touch. Its `ANSWER <k>` reaches you from the coordinator as a message; apply it where it changes a step.
