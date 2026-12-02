# When the build cannot go on

## Settle a ruling

A ruling the ticket leaves open is settled from a source, in this order:

1. The repo's `principles.md`, the desired future state, which wins over the code and the tickets; code that is behind it is not a defect.
2. The open tickets that follow this one (the tickets it blocks, the others in its stack, any that names its files or terms): their Implementation criteria and Solution.
3. Past work: merged PRs, the ledger, and the sibling code at `file:line`.
4. A `Recommend:` the ticket or its plan record carries.

A ruling on whether to refuse, validate or warn about a capability is settled as allowed: a capability the code exposes stays allowed unless it is a provable code bug or the user said to fix it.

Take the answer a source states, and record `Inferred: <ruling> - <source>` in the PR's Assumptions and in your return. When sources leave several answers and a command measures which is better, run step 12's trial and take the winner, recorded the same way.

When no source and no trial settles it, take the simpler shape and defer the rest per Amend or defer. The user decides, so send the ticket back, only when the ruling contradicts a core premise of the product: what `principles.md` describes, or what the `CLAUDE.md` already in your context says the project is or promises. Read `principles.md` itself; do not reread `CLAUDE.md`.

A quick test for a core premise: making the change forces you to rewrite an existing test, not add one. A changed snapshot alone proves nothing: read it in context.

## Amend or defer

The ticket agent decides a ticket's scope itself. It never asks the user, and never starts a plan session, to choose between amending, folding in and filing a new ticket.

- **Amend** a part that serves the ticket's own goal: edit this ticket's criteria and Solution in place with `gh issue edit`, comment what changed, and record `Amended: <what> - <why>` in the PR's Assumptions and in your return. Prefer it when the part ships in this PR at a small cost.
- **Defer** liberally: an edge case, hardening, a lock, a second capability, an error mode, a defect that was there before, a part that waits on an undecided ruling, a finding beyond the Spec, and a part whose removal unblocks other tickets. Remove its criteria and tasks from this ticket, file them as a `ready` ticket per the `tracker` skill (a body in the template's shape, with Complexity, How to validate, **Drafted against** and `--blocked-by` this ticket when it needs it), and finish this ticket on the happy path. Record `Deferred: <part> - #<m>` the same way.
- A part too loosely scoped to build is filed as `needs-planning` with no plan session.
- Planning is the user's only when a ruling contradicts a core premise, as Settle a ruling says.

## Send a ticket back

Send a ticket back, cut or halted with `tickets.mjs send-back <n> --why "<the premise, ruling or constraint that stops the build, with the ticket line or `file:line`>" --what "<what the ticket now needs: the work left, the choice planning must make, the tickets it touches>"`, which posts the `needs-planning:` comment, then start its plan session per the `herdr` skill's Plan case with the same Why and What. The script refuses a send-back or a plan prompt with no Why or What. Ask the user nothing; return to the coordinator.

## Blocked mid-build

When blocked, call `advisor` on the ticket, its Implementation criteria and the blocker.

- When it finds a part that can ship: build that part, defer the rest per Amend or defer, and wrap the ticket up.
- When nothing can ship: halt the ticket. Commit and push the work so far, comment the state and the blocker on the ticket, label it `needs-planning`, start its plan session the same way, and return to the coordinator.
- On a false premise that nothing severs: comment the findings, close the ticket's PR (a `stack` ticket closes its layer PRs), send the ticket back with its own plan session, and return.

## Questions

Before any question to the user, read the open tickets that follow this one (the tickets it blocks, the others in its stack, any that names its files or terms) and answer it from their bodies. Work a following ticket's Implementation criteria carry stays with that ticket: close this one with the comment `left to #<m>: <the part>`. A gate such as a budget that those criteria state is the gate.

After `advisor` gave no clear answer and no following ticket settled it, ask through a question session per Questions, per the `herdr` skill's Question case, with `--builder <the coordinator's name from your prompt>`, naming the PR and the layers pushed so far, when:

- a fix fails twice after a real diagnosis (give both diagnoses);

Go on with the next step the question does not touch. Its `ANSWER <k>` reaches you from the coordinator as a message; apply it where it changes a step.
