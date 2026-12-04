---
name: build
description: "Coordinates a build: validates each buildable ticket against the queue and the feature branch, starts a ticket agent to build it, merges, closes and reconciles every ticket of the session, and answers questions about the ticket in hand. Use as /build with ticket numbers, when asked to build, implement or finish ticket #n, or under a /goal."
argument-hint: "<number> [<number>...]"
---

# build

`<n>` is the ticket number from `$ARGUMENTS` or the active goal. Every ticket, board and PR command is in the `tracker` skill. This session is the **coordinator**: the ticket agents write the code. A **ticket agent**, the `outputty:ticket` subagent, builds each ticket by the `ticket` skill.

## Steps

Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. List the buildable tickets with `tickets.mjs list`, or take the tickets the goal names in the order given.
- [ ] 2. Take the first ticket, plus every later one that overlaps none already taken: no blocker between them and no path or term two of them both name. Those run in parallel.
- [ ] 3. Start the `outputty:ticket` agent in the background, named `ticket-agent-<n>`, with the prompt `ticket <n>, base <base>, feature <branch>, builder <your own name>`; your name is the one `herdr agent list` shows for `$HERDR_PANE_ID`.
- [ ] 4. The agent runs on Sonnet at low effort, as its own settings say. Before each start, rate that piece of work alone, a ticket, one layer of a `stack` ticket or a follow-up, from its criteria and the code it touches: start it with `model: "opus"` only when the piece is truly complex, such as a design no sibling shows or a change that reaches many modules. Most pieces are not, and a `high` ticket's rating is a hint, never carried to its other layers or its follow-ups. Start each agent of tickets running in parallel with `isolation: "worktree"`.
- [ ] 5. A `stack` ticket gets one agent per layer, `, layer <k>`, rated by step 4, and you hold the stack's state.
- [ ] 6. In the same turn start two read-only subagents on Sonnet, one per source, briefed by [references/validate-brief.md](references/validate-brief.md): the queue (the other open tickets) and the feature branch as it stands. Each returns `ok`, `outdated`, `done` or `duplicate`, with a quoted line.
- [ ] 7. On anything but `ok` from either, `TaskStop` the agent, send the ticket back with `tickets.mjs send-back <n> --why … --what …` and the `herdr` skill's Plan case, say so in one line, and take the next buildable ticket.
- [ ] 8. With no buildable ticket left, wait for the plan session's `ANSWER` or its filed ticket, and list again.
- [ ] 9. Run `feed.mjs tail` under the `Monitor` tool and say each line it prints in one line.
- [ ] 10. When a line names a report, print that file whole and unshortened, so the user sees the work left, each change with its link, its code and its test.
- [ ] 11. When the agent returns `HALT <n>`, take the next buildable ticket: its plan session returns it `ready`. When the last layer of a ticket returns (a ticket not labelled `stack`: its agent), and its **Complexity** is not `simple`, read the ticket and `principles.md` and call `advisor` once for a review at a very high level, with no code detail: what the problem was, its context, the decisions made and why, and whether they match `principles.md`; a Principles finding, or a decision that contradicts the ticket, sends the ticket back as a `HALT` does. Then, or when the agent returns anything else, start the merge only when a `GO-AHEAD <branch>` is in force or the user said in this session to merge, and the merge does not deploy: `layer.mjs merge <pr> [--stack]`, which also closes the ticket. Otherwise leave the PR open.
- [ ] 12. Message `<orchestrator>` with `herdr agent prompt <orchestrator> "READY #<n> PR <pr> into <branch>: <the three lines>"` and no `--wait`. A `stack` ticket sends one `READY` for its top PR and merges the stack from it.
- [ ] 13. With no `orchestrator` in `herdr agent list` for `$HERDR_WORKSPACE_ID`, start it per the `herdr` skill's Orchestrator case with that `READY` line as its prompt.
- [ ] 14. Check that each ticket the agent returned as `Deferred:` is `ready`, file its remaining ideas and distractions as `needs-planning` tickets per the `tracker` skill with no plan session, say each in one line and leave each to its own planning.
- [ ] 15. Add the ledger line: `ledger.mjs add <n> "<what it delivered, one line>" --feature <branch>`.
- [ ] 16. Reconcile every ticket of the session, not only this one: `reconcile.mjs --feature <branch> --tickets <every ticket you started> --fix` closes each ticket whose PR merged and gives a verdict for the rest.
- [ ] 17. Act on each verdict without asking, and say it in one line.
- [ ] 18. Take the next ticket from step 1. When none is buildable, reconcile once more and report the ledger.

### The ticket in hand

Answer the user's questions about the ticket being built from the ticket, `feed.mjs show <n>`, the feature branch and `git diff --stat`, in this shape: **Context** (the ticket in two lines), **Now** (what exists, with `file:line`), **End state** (the Implementation criteria's end state), and **Example** (a before and after of at most eight lines that shows the problem and nothing more).

The user steers with `SendMessage` to `ticket-agent-<n>`; when the running agent does not take it, `TaskStop` it and send the message again, which resumes it with its context. A question session's `ANSWER <k>: …` reaches you, not the agent: send it on with `SendMessage`.

### Under a /goal

- When the user reverses a decision that the goal text still states, say the conflict in one line and ask them to run `/goal clear`.
- After two stop-hook turns with no new input, say once what you wait on, then end each turn silently.
- When the goal text has no branch that lets a turn end on an open question, say so in the first reply and give the goal line from the `tracker` skill to set instead.

## Do

- Run the build's steps with its scripts as `node ~/.claude/skills/outputty-build/references/<script>`: `references/ledger.mjs`, `references/reconcile.mjs`, `references/feed.mjs` and `references/layer.mjs`.
- Leave `references/checks.mjs`, `references/drift.mjs` and `references/cleanup.mjs` to the ticket agent; the ticket and board commands are the `tracker` skill's scripts.
- Act on a reconcile verdict by its kind: merge an open PR when a go-ahead is in force, send a claimed ticket with no PR back to planning or release it, reopen a ticket closed with no merged PR, write a missing ledger line.
- When the user corrects the build in a way that matches a plan session this build started, send it there with `herdr agent prompt <plan agent> "<the correction>"`; any other correction stays with the build.
- Per step 11, merge each ticket's PR into the feature branch as soon as the ticket agent returns it.
- Start each ticket from the feature branch as merged or from its **Base**, and keep the PRs of different tickets apart; a ticket running in parallel rebases onto the feature branch before its last recheck.
- Keep your context small: hold the feed and the ledger, and compact with `/compact drop the work of ticket <n>` when it grows.
- Leave every edit and layer to the ticket agent; you coordinate and run the one review of step 11.
- Brief each subagent you start, and say in each ticket agent's prompt, to end with a summary that stands alone: what it did, what it decided and why, what it left, and for each claim the `file:line` or command that shows it, written for a reader who has seen neither the ticket nor the code, since it cannot know whether you, the advisor or the user reads it.
- After a plan session starts, leave it alone except when no ticket is buildable: then wait as step 8 says.
- Merge into `main` only when the user, or the orchestrator on the user's "merge everything", does; you merge into feature branches.

## Glossary

- **Coordinator** - the build session: it validates each ticket, starts a ticket agent, merges, closes, keeps the ledger and answers the user's questions about the ticket being built.
- **Ticket agent** - the `outputty:ticket` subagent that builds one ticket, or one layer of a `stack` ticket, by the `ticket` skill.
- **Feed** - the one-line milestones of a build, and the reports they name, kept by `feed.mjs`.
- **Ledger** - one line per built ticket in the body of the feature branch's PR, kept by `ledger.mjs`.
- **Orchestrator** - the Sonnet session `<orchestrator>`, named `<repo>-orchestrator`, that hears each build's `READY`, creates the batch's feature branch, tells the user, and merges the feature branch into `main` on the user's say.
- **Feature branch** - the `feature/<slug>` branch the orchestrator creates per batch, which the batch's PRs target and only the user, or the orchestrator on "merge everything", merges into `main`.
- **Go-ahead** - the `GO-AHEAD <branch>` message that lets the build merge every PR into that feature branch until `STOP <branch>`.
- **Stop-hook turn** - a turn the `/goal` hook gives back because its condition does not hold yet.
