---
name: herdr
description: "Opens Antigravity (agy) sessions in Herdr tabs/panes for plan, prototype, research, build, question, and orchestrator flows, and messages running sessions with herdr agent prompt."
---

# herdr

Starts interactive Antigravity (`agy`) sessions inside [Herdr](https://herdr.dev) using `--kind agy` and `scripts/session.mjs`, and communicates across sessions with `herdr agent prompt`.

## Steps

- [ ] 1. Outside Herdr (`test "${HERDR_ENV:-}" = 1` fails), print the `agy` command `scripts/session.mjs` outputs and stop.
- [ ] 2. Run `node scripts/session.mjs <case> <flags>` (from this skill's folder). For worktree cases it creates or reuses `.agents/worktrees/<name>` from `origin/main`, opens the Herdr tab or split pane with `--cwd <worktree>`, and starts `herdr agent start <name> --kind agy --pane <id> -- <agy args>`.
- [ ] 3. Plan and question sessions start in `--mode auto` and tell the agent to read the `plan` skill directly (avoiding built-in `/plan` collisions). Build, research, prototype, and orchestrator sessions start with `--dangerously-skip-permissions`.
- [ ] 4. Verify the session appears in `herdr agent list`; on an empty pane, retry once and report.
- [ ] 5. Message sibling sessions with `herdr agent prompt <target> "<message>"` (pass `--wait` when waiting for an idle/done state).

### Cases

- **Build** (agents tab): `build --ticket <n> --goal "<goal>" --feature <branch>` (`--go-ahead` optional)
- **Build loop** (agents tab): `build-loop --goal "<loop goal>"`
- **Orchestrator** (agents tab, primary checkout): `orchestrator [--prompt "<line>"]`
- **Research** (own tab): `research --slug <slug> --topic "<topic>"`
- **Plan** (own tab): `plan --ticket <n> --why "<why>" --what "<what>"` or `plan --idea "<idea>" --slug <slug>`
- **Question** (own tab): `question --builder <name> --k <k> --text "<question>"`
- **Prototype** (own tab): `proto --ticket <n>` or `proto --slug <slug> --idea "<idea>"`

### Screen layout

The `(agents)` tab keeps `<repo>-orchestrator` in the left column and stacks `<repo>-builder-<k>` panes on the right (`--direction right` for builder 1, `--direction down` for subsequent builders). Plan, question, prototype, and research sessions each open in their own tab.

## Do

- Prefix every agent name with `<repo>-` for builders and orchestrator (Herdr agent names are workspace-global).
- Never start a `build` or `build-loop` from a `plan`, `proto`, `research`, or `ask` session (`session.mjs` enforces this).
- Use `herdr agent prompt <target> "<msg>"` for `READY #<n>`, `GO-AHEAD <branch>`, `STOP <branch>`, and `ANSWER <k>` handoffs.
