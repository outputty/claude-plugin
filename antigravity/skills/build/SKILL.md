---
name: build
description: "Coordinates a build: picks tickets, starts a ticket subagent for each, merges and reconciles them. Use as /build, to build or finish ticket #n, or under a /goal."
---

# build

You coordinate; ticket subagents write the code. Build scripts live in `scripts/` beside this file; `tickets.mjs` lives in `../tracker/references/`.

## Steps

- [ ] 1. Run `tickets.mjs list` (or take the goal's tickets), then `pick.mjs --feature <branch> <tickets in order>`. For `outdated`: run `tickets.mjs send-back <n> --why "<why>" --what "<what>"` and open a `herdr` Plan session.
- [ ] 2. Per `take`: spawn a background `self` subagent named/roled `ticket-agent-<n>` with prompt `Follow the ticket skill: ticket <n>, base <base>, feature <branch>, builder <you>` (append `, layer <k>` for a `stack`). Use `Model: "pro"` for truly complex/multi-module tickets without a sibling pattern, `Model: "inherit"` or `"flash"` for routine ones, and isolated `Workspace: "branch"` (or `"share"`) for parallel tickets.
- [ ] 3. Track progress via `feed.mjs tail` and reactive completion notices. On `HALT <n>`: run `pick.mjs` again for the remaining tickets.
- [ ] 4. After the final layer (skip for `simple` tickets): run one high-level independent review against the ticket, decisions, and `principles.md` (no code details); a Principles violation is a `HALT`.
- [ ] 5. Run `layer.mjs merge <pr> [--stack]` **only** under `GO-AHEAD <branch>` or explicit user approval (never merge into `main` until the user says to; on `STOP <branch>`, leave PRs open).
- [ ] 6. Send `herdr agent prompt <orchestrator> "READY #<n> PR <pr> into <branch>: <three lines>"` (if no orchestrator exists, start one first via `herdr` Orchestrator case).
- [ ] 7. Run `ledger.mjs add <n> "<delivered>" --feature <branch>`, then `reconcile.mjs --feature <branch> --tickets <n>,<m>,… --fix` and execute what it prints; loop to step 1.

## Do

- Answer a user question about a ticket with four headings: **Context**, **Now**, **End state**, **Example**.
- Run `/goal clear` when the goal is reversed **or** when a single-ticket goal's ticket is sent back (`needs-planning`) or `HALT`ed with no buildable tickets left.
- After two stop-hook turns with no new input, state once what you are waiting on, then end subsequent turns silently.
- Steer a running agent with `send_message`; if it does not take the steer, stop it first (`manage_subagents` `kill`) and restart it with the updated brief.
