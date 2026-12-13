# outputty

A Claude Code plugin: a SessionStart hook prints its standing lines into every session, its output style is forced while it is enabled, its skills run as `/outputty:<name>`, and `/outputty:init` copies the rules under `~/.claude/` and the templates and settings into a repo, and drafts that repo's `CLAUDE.md` with its owner.

## Where things live

Each doc holds current state only; the commit history and closed issues hold history.

- Everything a user or contributor reads - the flow, the sessions, the install, the safety bounds and the permission payload: `README.md`, the one doc, with one diagram.
- What is open: the open tickets, each labelled `feature:<slug>`, per the `tracker` skill.
- Research documents: `docs/research/<slug>.md`.
- Behaviour: `__tests__/`. Rules a tool can hold: the scripts in `package.json`.
- Scratch: `tmp/` at the repo root, gitignored.

## Language

- **Planning session** - an attended session that runs `/plan` and ends with one ticket filed, or resumes a ticket labelled `needs-planning`. Any number run in parallel. (replaces: SPEC, PLAN, grill, the planning stage, breakdown)
- **Build session** - a session on its own worktree, started from the user's pick at medium effort, that, under a `/goal`, picks each buildable ticket, starts a ticket agent for it, merges, closes and reconciles the session's tickets, and leaves the code to its ticket agents. (replaces: dispatcher, build agent)
- **Coordinator** - the build session when it picks each ticket with `pick.mjs`, starts a ticket agent, merges, closes, keeps the ledger and answers the user's questions about the ticket being built; the ticket agents write the code. (replaces: builder doing the work itself)
- **Ticket agent** - the `outputty:ticket` subagent that builds one ticket, or one layer of a `stack` ticket, and returns a summary that stands alone. (no prior term)
- **Builder** - the Herdr agent of a build session, named `builder-<k>`. (no prior term)
- **Review** - the one `advisor` call, on Fable, that the coordinator makes after a ticket's last layer unless the ticket is `simple`: a review at a very high level, with no code detail, of what the problem was, its context, the decisions made and why, and whether they match `principles.md`; a Principles finding halts the ticket. The `review` skill reviews a PR against its ticket and `principles.md` when the user asks: Principles first, then useless change and verbosity, findings only. (replaces: reviewer, review session)
- **Question session** - a background plan session a builder starts for one question, opened with `/plan question <k> from <builder>: …`, in the default permission mode; it asks the user, files no ticket and sends the builder an `ANSWER <k>` summary when it ends. (replaces: park, `AskUserQuestion` in a build session)
- **Orchestrator** - the one Sonnet session `orchestrator` per workspace that starts sessions, hears the builders' blockers, tells the user, and clears a goal that cannot be met. (no prior term)
- **Research session** - a session on its own worktree, opened by `/research <topic>` on Opus 5.5 with `--effort ultracode`, that ends with a research document and files no ticket. (no prior term)
- **Research document** - `docs/research/<slug>.md`: findings by category, each with its source, committed in a PR the research session opens, and read by `/plan`. (no prior term)
- **Merge classifier** - the Haiku agent that reads a PR's whole diff and reports a public API change, possibly breaking functionality and a major refactor; its report rides in the build's `READY` message to the orchestrator. (no prior term)
- **Feature branch** - the `feature/<slug>` branch the orchestrator creates per batch, a `/goal` run; the batch's PRs target it, the builders merge into it only on a go-ahead, and the orchestrator merges it into `main` only on the user's "merge everything". (no prior term)
- **Go-ahead** - the `GO-AHEAD <branch>` message from the orchestrator that lets the builders merge every PR into that feature branch until `STOP <branch>`. (no prior term)
- **Ticket** - one unit of planned work: the interface agreed in planning, the end state as Implementation criteria, and what it is blocked by. Built into one PR, or into a stack when labelled `stack`. (replaces: target, parent issue, sub-issue, task)
- **Principles** - `principles.md` at a repo's root, in no fixed format: a high-level description of the project, what is being built and what must be built, as the desired future state that the code and tickets move toward; the source of truth for every decision, changed only on the user's say. (no prior term)
- **Complexity** - the ticket's line, set by planning: `simple` for one PR with no flag and a few lines in known places, `standard` for the rest and `high` for a refactor or a change across many modules; it is a hint. The coordinator rates each layer or follow-up on its own before starting its agent, and starts an Opus one only for a piece that is truly complex; every other agent is Sonnet at low effort. The advisor reviews every ticket except a `simple` one. (no prior term)
- **Layer** - one PR of a `stack` build, chosen by the build session so the program works after each one; the last layer is docs. A ticket not labelled `stack` has no layers: one commit per Implementation criterion. (replaces: sub-issue as a unit of work)
- **Stack** - one PR per layer, built for a ticket the user labelled `stack` at planning. (no prior term)
- **Implementation criteria** - the runnable end-state cases in a ticket; the build runs every one before it ends, and the `/goal` judge reads them. (replaces: contract, Done when)
- **Scratch file** - a planning session's running record under `~/.claude/projects/<project>/plans/`, outside the repo; a restarted session resumes from it; deleted when the ticket is filed. (replaces: trail)
- **Non-negotiable** - a principle in `principles.md`; only the user changes it. (no prior term)
- **Governing sentence** - the opening sentence of a section: the one claim the lines below it hold. (no prior term)
- **Prescription** - a rule written as a scenario and its action, "When <scenario>, <action>." or "<Action> only when <condition>.". (no prior term)
- **Halt** - the advisor's report of a Principles finding: the ticket stops and returns to planning. (no prior term)
- **Defer** and **Amend** - the ticket agent's scope moves: Defer files a part as a `ready` ticket and removes it from the ticket; Amend edits the ticket's own criteria. (no prior term)
- **Parked** - the label of a ticket the user keeps for later: no list, pick, build or review shows it, and `/plan <n>` or an explicit request for the parked tickets brings it back. (no prior term)
- **needs-planning** - the label a build leaves when a ticket needs its plan reopened; `/plan <n>` resumes it. (replaces: replan, needs-decision)
- **Check** - what a repeated correction becomes: a new lint rule with a probe test, the removal of a lint rule that conflicts with it, a line in the repo's `CLAUDE.md`, or an edit to a user skill or a rule file. (replaces: lesson)
- **Prototype** - a `prototype/<name>` branch on GitHub a Haiku session builds from an idea or a ticket: tests first, then only existing patterns, anything new a `TODO: stub`; `/plan` reads it, and a ticket whose **Base** names it is built on it. (no prior term)
- **Audit** - a read-only pass over a codebase against the code rules: findings, questions to the user and a refactor plan, with each assumption asked and each file left as found. (no prior term)
- **Plugin skill** - a skill that ships in the plugin as `/outputty:<name>` and changes only with a release: init, herdr, dream, eval. (no prior term)
- **User skill** - the copy init makes of a template skill into `~/.claude/skills/outputty-<name>/`, typed as `/<name>`, owned by the user and edited by dream. (no prior term)
- **Dream** - the plugin skill that reads the transcripts since its last run and turns each friction into a measured, committed edit. (replaces: retro)
- **Friction** - a flagged window of a transcript: heavy tool use, repeat reads, a long run, or a correction. (no prior term)
- **Offer** - a template change init lists for the user to take; the user's copy changes when the user takes it. (no prior term)

## This repo

This repo is a multi-harness container for outputty plugins: `claude/` holds the Claude Code plugin (`hooks/`, `output-styles/`, `skills/`, `templates/`, `agents/`, `evals/`, `__tests__/`, wired via root `.claude-plugin/marketplace.json`), and `antigravity/` holds the Antigravity plugin (`plugin.json`, `rules/`, `skills/`, `scripts/eval.mjs`, `__tests__/`). This repo runs on the installed plugin and on the user-level copies that Dogfood names. Instruction files are code.

- **Before a commit**: `pnpm format:check` (prettier) and the tests the change affects (`pnpm test` runs every harness's `__tests__/`).
- **Before a merge**: a change to `claude/output-styles/`, `claude/hooks/`, `claude/skills/` or `claude/templates/rules/` runs `/outputty:eval` on the sections it touches, against the version it replaces, only when the user asks for it; changes under `antigravity/` can be measured with `node antigravity/scripts/eval.mjs`.
- **Version**: a change under `claude/` (`skills/`, `templates/`, `hooks/` or `output-styles/`) bumps `version` in `.claude-plugin/marketplace.json` before merge (patch for a fix, minor for new behaviour). The version is the plugin cache key, so an unbumped change ships nothing.
- **Dogfood**: `.github/` is the repo-level copy of the ticket and PR templates in `claude/templates/`. The user-level copies are `~/.claude/rules/outputty-{code,typescript}.md`, `~/.claude/skills/outputty-<name>/` for each `claude/templates/skills/<name>/`, `~/.claude/readme-template.md` and `~/.claude/skill-template.md`. Edit `claude/templates/` first, then copy the file over its installed twin. `claude/hooks/`, `claude/output-styles/` and the plugin skills in `claude/skills/` have no twin: they ship with the version bump.
- **Reload**: a plugin file is pinned at load. After a merge: `claude plugin marketplace update outputty`, `claude plugin update outputty@outputty`, then `/reload-plugins` or a new session.
- **Board**: `outputty/4` (project id `PVT_kwDOB5XC3c4BhcFm`) · Status field `PVTSSF_lADOB5XC3c4BhcFmzhgX0zk`: Todo `f75ad846` · In Progress `47fc9ee4` · Done `98236657`.
