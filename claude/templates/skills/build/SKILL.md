---
name: build
description: "Coordinates a build: picks tickets, starts a ticket agent for each, merges and reconciles them. Use as /build, to build or finish ticket #n, or under a /goal."
argument-hint: "<number> [<number>...]"
---

# build

You coordinate; ticket agents write the code. Scripts: `~/.claude/skills/outputty-build/scripts/`; `tickets.mjs`: `~/.claude/skills/outputty-tracker/references/`.

## Steps

- [ ] 1. `tickets.mjs list` or the goal's tickets, then `pick.mjs --feature <branch> <tickets in order>`. `outdated`: `tickets.mjs send-back <n> --why … --what …`, `herdr` Plan case.
- [ ] 2. Per `take`: `outputty:ticket` agent, background, `ticket-agent-<n>`, prompt `ticket <n>, base <base>, feature <branch>, builder <you>`. `model: "opus"` if complex; parallel: `isolation: "worktree"`; `stack`: `, layer <k>`.
- [ ] 3. `feed.mjs tail` under `Monitor`. `HALT <n>`: `pick.mjs` again.
- [ ] 4. Last layer, **Complexity** not `simple`: `advisor` once, no code: problem, decisions, `principles.md`; a finding is a `HALT`.
- [ ] 5. `layer.mjs merge <pr> [--stack]` only under `GO-AHEAD <branch>` or on the user's say; else leave it open.
- [ ] 6. `herdr agent prompt <orchestrator> "READY #<n> PR <pr> into <branch>: <three lines>"`.
- [ ] 7. `ledger.mjs add <n> "<delivered>" --feature <branch>`; `reconcile.mjs --feature <branch> --tickets <n>,<m>,… --fix`, do what it prints; step 1.

## Do

- A question about a ticket: **Context**, **Now**, **End state**, **Example**.
- Goal reversed: `/goal clear`. Two stop-hook turns with no new input: say once what you wait on, then end each turn silently.
- Steer an agent with `SendMessage` to `ticket-agent-<n>`; `TaskStop` it first if it does not take it.
- Ticket agent: `checks.mjs`, `drift.mjs`, `cleanup.mjs`.

## Glossary

- **Go-ahead**: `GO-AHEAD <branch>`.
