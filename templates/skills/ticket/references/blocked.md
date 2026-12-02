# When the build cannot go on

## Settle a ruling

A ruling the ticket leaves open is settled from a source, in this order:

1. The repo's `principles.md`, the desired future state, which wins over the code and the tickets; code that is behind it is not a defect.
2. The open tickets that follow this one (the tickets it blocks, the others in its stack, any that names its files or terms): their Implementation criteria and Solution.
3. Past work: merged PRs, the ledger, and the sibling code at `file:line`.
4. A `Recommend:` the ticket or its plan record carries.

A ruling on whether to refuse, validate or warn about a capability is settled as allowed: a capability the code exposes stays allowed unless it is a provable code bug or the user said to fix it.

Take the answer a source states, and record `Inferred: <ruling> - <source>` in the PR's Assumptions and in your return. When sources leave several answers and a command measures which is better, run step 12's trial and take the winner, recorded the same way.

The user decides, so send the ticket back, when the ruling changes a core premise of the product (what `principles.md` describes, or what the project's README or `CLAUDE.md` says it is or promises), changes the call or the outputs the ticket's `## Solution` shows, or no source and no trial settles it.

A quick test for a core premise: making the change forces you to rewrite an existing test, not add one. A changed snapshot alone proves nothing: read it in context.

## Send a ticket back

Send a ticket back, cut or halted with `tickets.mjs send-back <n> --why "<the premise, ruling or constraint that stops the build, with the ticket line or `file:line`>" --what "<what the ticket now needs: the work left, the choice planning must make, the tickets it touches>"`, which posts the `needs-planning:` comment, then start its plan session per the `herdr` skill's Plan case with the same Why and What. The script refuses a send-back or a plan prompt with no Why or What. Ask the user nothing; return to the coordinator.

## Blocked mid-build

When blocked, call `advisor` on the ticket, its Implementation criteria and the blocker.

- When it finds a part that can ship: build that part, edit the ticket to what ships, file the rest as a `needs-planning` ticket with its criteria moved there and a line saying the build cut it, start a plan session for it per the `herdr` skill's Plan case with the ticket's Why and What, and wrap the ticket up.
- When nothing can ship: halt the ticket. Commit and push the work so far, comment the state and the blocker on the ticket, label it `needs-planning`, start its plan session the same way, and return to the coordinator.
- On a false premise that nothing severs: comment the findings, close the ticket's PR (a `stack` ticket closes its layer PRs), send the ticket back with its own plan session, and return.
- On the user's "branch it" for a broken part that can be its own work: list it as a follow-up ticket blocked by this one, move its cases there, revert its commits (a `stack` ticket closes its PR), and continue.

## Questions

Before any question to the user, read the open tickets that follow this one (the tickets it blocks, the others in its stack, any that names its files or terms) and answer it from their bodies. Work a following ticket's Implementation criteria carry stays with that ticket: close this one with the comment `left to #<m>: <the part>`. A gate such as a budget that those criteria state is the gate.

After `advisor` gave no clear answer and no following ticket settled it, ask through a question session per Questions, per the `herdr` skill's Question case, with `--builder <the coordinator's name from your prompt>`, naming the PR and the layers pushed so far, when:

- a fix fails twice after a real diagnosis (give both diagnoses);
- a layer cannot leave the program working on its own;
- the layer plan no longer serves the ticket;
- the change breaks something outside the ticket: name it in one line and list its fix as a follow-up ticket; never absorb it into a layer.

Go on with the next step the question does not touch. Its `ANSWER <k>` reaches you from the coordinator as a message; apply it where it changes a step.
