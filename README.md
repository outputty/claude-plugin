# outputty

A multi-harness plugin container for developing projects with [Herdr](https://herdr.dev), the terminal workspace manager for coding agents.

- **Harnesses:** `claude/` holds the Claude Code plugin (`.claude-plugin/marketplace.json` points to `./claude`) and `antigravity/` holds the Antigravity plugin (`plugin.json`, `rules/`, `skills/`).
- **Herdr is harness-agnostic:** `herdr` starts and connects sessions across supported harnesses (`--kind claude`, `--kind agy`, etc.), so sessions in any harness can spin up tabs and message each other with `herdr agent prompt`.
- I decide what to build, and I review what was built.
- Everything in between runs on rules, one session per tab.
- Without Herdr the same flow works by hand: one isolated worktree per session.

## The flow

```mermaid
sequenceDiagram
    actor U as You
    participant O as orchestrator
    participant B as builder-1
    participant G as GitHub PR
    U->>O: plan a ticket, then build 310-312
    O->>O: creates feature/refunds
    O->>B: goal and feature branch
    Note over B: ticket not ready: its own plan session, then the next ticket
    O-->>U: sent back to /plan
    Note over B: small commits through the pre-commit hook, typecheck last, docs layer, PR into feature/refunds
    B->>G: advisor on Fable: the master review of the whole ticket, once
    B-->>B: F1 src/orders/refund.ts:41, where did RefundState come from?
    B->>B: Fixed in abc123, or an answer with a pointer
    B->>O: READY with the classifier lines
    O->>U: merge this PR, or everything?
    U->>O: merge everything
    O->>B: GO-AHEAD feature/refunds
    Note over B: merges, then /compact
    Note over B: stuck: defer the rest, or halt it and start its plan session
    O-->>U: tells you, clears the goal if nothing ships
    O->>O: batch done, merges feature/refunds into main
    O->>U: merged
```

Each lane but the last is a session. The last is the PR on GitHub, which holds the code.

- `/research` and `/prototype` run in their own tabs. `/research` ends in a document that `/plan` reads, and `/prototype` ends in a branch that `/plan` reads.
- `/plan` files tickets that state the why and the end state, and leave the how to the build.
- `/dream` turns friction in past sessions into measured edits to the skills, rules and `CLAUDE.md`.

## Install

### Claude Code

```bash
claude plugin marketplace add outputty/claude-plugin
claude plugin install outputty@outputty
```

Then inside the repo, once: `/outputty:init`.

- It copies the rule files and the README template under `~/.claude/`, and the templates and settings into the repo.
- It reads the repo with one agent per source, then drafts the repo's `CLAUDE.md` with me and writes it only on my yes.
- It ends by adding the repo's check commands to the allowlist, creating the tracker's labels and writing the tracker ids into `CLAUDE.md`; tickets carry a `feature:<slug>` label and there is no project board.
- Re-running it prints, per file, `unchanged` or `kept, differs from <template>`.

### Antigravity

Clone this repository and install the `antigravity/` plugin directory with the Antigravity CLI:

```bash
git clone https://github.com/outputty/claude-plugin.git
agy plugin install ./claude-plugin/antigravity
agy plugin list
```

To share or pin the plugin per repo instead of installing globally, copy `antigravity/` into `.agents/plugins/outputty/` or point `~/.gemini/config/plugins.json` (or `.agents/plugins.json`) at the parent directory containing the plugin.

Then inside the repo, once: run the `init` skill (e.g., ask Antigravity to follow `init`).

- It copies the user-owned rule and skill templates into `~/.gemini/config/` (global) or `.agents/` (project) and adds repo templates without overwriting existing copies.
- It reads the repo, drafts `AGENTS.md` / `CLAUDE.md` with you, and writes it only on your yes.
- Re-running it reports template diffs as offers and leaves your edits untouched.

### Requirements

- **Claude Code**: Claude Code 2.1.247 or later and Fable access for the advisor.
- **Antigravity**: Antigravity CLI (`agy`) on `PATH`.
- **Both**: Herdr on `PATH` and `gh` 2.96 or later with a GitHub Project that has a Status field. A ticket labelled `stack` also needs `gh extension install github/gh-stack`.

## Update

### Claude Code

```bash
claude plugin marketplace update outputty
claude plugin update outputty@outputty
```

Then run `/reload-plugins` or start a new session, since a session pins the plugin files when it loads.

### Antigravity

```bash
git -C ./claude-plugin pull
agy plugin install ./claude-plugin/antigravity
```

Start a new `agy` session so it reloads the updated plugin files, then re-run the `init` skill to review any template offers.

## The sessions

A research, plan or prototype session opens as its own Herdr tab with `claude --worktree`, on its own model, with its prompt already sent. The orchestrator and the builders share the agents tab.

### Research

`/research <topic>` runs on Opus 5.5, started with `--effort ultracode`.

- It grills me until every base is covered.
- It fans out Haiku and Sonnet agents that gather and categorize.
- It validates each finding against its source and redoes the research that fails.
- It ends with `docs/research/<slug>.md` in a PR, which `/plan` can read. It files no ticket.

### Planning

`/plan <idea>` runs on Opus 5.5, and I sit in it.

- It interviews me until nothing answerable is left, and shows every level a fix could land at with what it changes and breaks.
- On my yes it files one ticket: the end state, Implementation criteria, and what must land first.
- Its running record lives in a scratch file outside the repo, so a restarted session resumes.
- When the plan splits into several tickets, each is filed `ready` with the context of that session, and none goes back through planning.
- On my yes to the draft, Sonnet agents at medium effort, one per ten items, check it against the other planning sessions' drafts and every open ticket for a conflict either way; the advisor reads it after that, and the ticket is filed.
- A ticket with no **How to validate**, and a ticket the advisor halted on a principle, is labelled `needs-planning`, and `/plan <n>` reopens it. A ticket I keep for later is labelled `parked`: no list, pick or build shows it until I ask for the parked tickets, and `/plan <n>` brings it back.

### Prototyping

`/prototype <idea or n>` runs on Haiku, when I want to see it working before I settle it.

- It writes a test per requirement first, then wires the fastest path through patterns the repo already has.
- Anything new is stubbed and marked as a stub.
- The work lands on a `prototype/<name>` branch on GitHub, which `/plan` reads and a ticket's **Base** can name.

### Building

`/build` runs on Opus as a coordinator, one worktree per build, started at medium effort; it starts a Sonnet ticket agent at low effort for each ticket or layer, rating each piece of work on its own and starting an Opus one only for a piece that is truly complex, and the advisor, which runs on Fable, reviews each finished ticket once unless planning marked it `simple`. The build session starts the tickets that overlap in no path or term in parallel, each in its own worktree.

- The `tracker` skill lists what is open, with blockers and priority, and prints the goal line for one ticket and a loop goal line over every buildable ticket. A named set of tickets gets its own line.
- The build session is a coordinator with a small context: before each ticket a script, `pick.mjs`, checks it against the feature branch (closed, blocked, a path gone, a path another ticket takes), and a ticket whose path is gone goes back to planning with its Why and What. A ticket agent, its own subagent, builds the ticket and has the advisor review it. The session prints a one-line feed of each milestone, merges, closes the ticket, adds a line to the batch PR's ledger, and answers questions about the ticket being built; I steer it from there.
- Per ticket the ticket agent posts its layer plan, builds layer by layer onto one PR, commits through the pre-commit hook, and writes the docs last; the coordinator has the advisor review the ticket once after its last layer unless it is `simple`.
- The ticket agent runs every Implementation-criteria case and pastes the real output. The `/goal` judge reads those outputs.
- The ticket agent amends its own ticket or defers a part of it: it files the deferred part as a `ready` ticket itself, in the template's shape, and asks me nothing about folding it in, splitting it or filing it new.
- The coordinator runs `pick.mjs` on the buildable tickets and starts the first one that passes, plus each later one that shares no path with it. A ticket it reports as `outdated` is labelled `needs-planning` and gets its own plan session, started by the coordinator, which asks me nothing; the coordinator takes the next ticket.
- The mechanical steps are scripts in the build skill's `scripts/` folder, which a rerun repeats safely: `pick.mjs` picks the tickets to start, `layer.mjs` publishes a layer, links a stack and rebases it, `checks.mjs` tells new errors from ones the base commit already prints, `drift.mjs` lists what moved on `main` since the ticket was drafted, `cleanup.mjs` removes a review's leftovers, `feed.mjs`, `ledger.mjs` and `reconcile.mjs` keep the live feed, the batch ledger and the catch-up of the session's tickets, `tickets.mjs` lists features and tickets, labels, claims and sends back tickets, and Herdr's `session.mjs` starts every session, refusing a plan session with no Why and What.
- The ticket agent commits one action at a time, about 400 lines of code at most, tests and docs aside, with the why in the message.
- The ticket agent runs the typecheck command and writes type-level tests only after the last layer, the last PR of a stack, unless the ticket is about aligning typechecks.
- When a change the plan did not foresee puts it in doubt, the ticket agent decides between going on and pushing back, and cuts the ticket on a push back: the part that can ship ships, the rest is deferred to a `ready` ticket, and the original ticket is edited to what shipped. When nothing can ship, it halts the ticket, pushes the work, comments the state, labels it `needs-planning` and starts a plan session for it. The coordinator then takes the next ticket, and waits for a plan session only when no ticket is buildable.
- Ideas and distractions that come up while it builds, mine or its own, are filed as `needs-planning` tickets with no plan session. A plan session starts for a ticket that contradicts `principles.md`, and for a ticket the advisor halted.
- A ticket labelled `stack` gets one PR per layer instead.
- Where I allowed merging, each ticket's PR merges into the feature branch as soon as the ticket agent returns it, before the next ticket starts; a ticket branches from the feature branch as merged or from its **Base**, and PRs of different tickets stay apart. A ticket can be as large as it needs, with as many layers, as long as its commits stay small and its checks pass.
- Where a clean context helps, the ticket agent starts an agent briefed for the task.

### The agents tab

One tab per workspace shows the orchestrator on the left and the builders stacked on the right, and they message each other with `herdr agent prompt`:

```text
┌─────────────────────────┬─────────────────────────┐
│                         │ builder-1               │
│ orchestrator (Sonnet)   ├─────────────────────────┤
│                         │ builder-2               │
└─────────────────────────┴─────────────────────────┘
```

- Agent names carry the repo's name as a prefix, such as `shop-orchestrator` and `shop-builder-1`, because herdr agent names are unique across every workspace; the box above shows the roles.
- The first session in a repo's own checkout, with no orchestrator of that repo in `herdr agent list`, renames itself `<repo>-orchestrator`. It starts plan and build sessions, hears each build's `READY`, tells me, and merges the feature branch into `main` when I say.
- A builder that finds no `orchestrator` starts one before it sends `READY`.
- A builder and its ticket agents ask me through a question session in its own tab. A question, from a stop condition or an advisor finding that needs my decision, goes to a background question session in its own tab, which asks me and sends the answer back as `ANSWER <k>` to the builder, which forwards it to the ticket agent. The ticket agent carries on with the happy path, and waits only when no step is left that the answer does not touch.
- Every builder starts with `--permission-mode bypassPermissions` and `--effort medium`; a plan or question session starts with `--permission-mode auto`, and its first message names the `outputty-plan` skill, because a typed `/plan` turns plan mode on.

### Reviewing

The coordinator has the `advisor`, which runs on Fable, review each ticket once, after its last layer, and a `simple` ticket gets none. The review is at a very high level and reads no code: the advisor sees the coordinator's whole session, the ticket, `principles.md` and each ticket agent's summary.

- **The hook goes first.** The repo's `.githooks/pre-commit` runs the formatter and linter on the staged files and refuses a stray copy of a file or a snapshot without its test, so no review spends its call on what a tool can check.
- **Four questions.** What was the problem, what was the context, what decisions were made and why, and do they match `principles.md`. A Principles finding, or a decision that contradicts the ticket, sends the ticket back as a `HALT` does.
- **Every agent writes for a reader it does not know.** Each ticket agent ends with a summary that stands alone: what it did, what it decided and why, what it left, and the `file:line` or command that shows each claim.
- **The `review` skill runs on its own** when I ask for a review of a PR: Principles first, then useless changes and verbosity, findings only, one line each.

### The merge rule

After the advisor's review, a Haiku classifier reads the whole PR diff and reports three things: a public API change, possibly breaking functionality, and a major refactor.

- The classifier's three lines ride in the `READY` message to the orchestrator, which asks me: merge this PR, or everything in the batch?
- A batch is one `/goal` run. The orchestrator creates `feature/<slug>` from `main`, and every builder's PRs target it.
- On "everything", the orchestrator sends `GO-AHEAD feature/<slug>` to the batch's builders, which merge each PR into the feature branch until a `STOP feature/<slug>`. A stacked ticket sends one `READY` for its top PR.
- When the batch is in, the orchestrator opens the feature branch's PR into `main`. If I said "merge everything", it merges that PR itself and tells me; otherwise it asks me first. It starts no review of that PR; a full review runs only when I ask.

A merge that deploys always waits for me.

## What ships, what it copies

Skills and rules are shipped as **templates**, not strict locked prescriptions: `init` copies them into your user or project config so they can evolve and adapt to each project over time. Every harness keeps both `herdr` (session spawning and cross-session messaging) and `init` (template copying and upgrade offers).

- **Plugin skills**, typed `/outputty:<name>` in Claude Code (and bundled under `antigravity/skills/` for Antigravity): `init`, `herdr` (opens each tab and wires cross-session messaging), `dream` (turns friction in past transcripts into measured, committed edits), `eval` (measures a change to the style, hook, rules or a skill).
- **User skills**, copied by `init` as ever-evolving templates to `~/.claude/skills/outputty-<name>/` (or `~/.gemini/config/` / `.agents/` for Antigravity): `plan`, `prototype`, `research`, `build`, `review`, `audit`, `tracker`, `documentation` (plus Claude-specific domain skills `typescript-node`, `ts-pattern`, `tsup`, omitted from `antigravity/` where Gemini 4 Neon already passes them without guidance). The copy is mine, and an upgrade never overwrites it.
- **Rules**: `~/.claude/rules/outputty-code.md` for any language, and `outputty-typescript.md` for `.ts` files.
- **Repo level**: `CLAUDE.md` drafted at init, `.github/` ticket and PR templates, `.claude/settings.json`, and `.githooks/pre-commit`, which refuses a commit whose staged files fail the repo's formatter or linter, add a stray copy of a file, or change a snapshot without its test; `git commit --no-verify` is denied.

After an upgrade, `init` prints what a template changed as offers and writes nothing into my copy.

`/outputty:dream` starts from `friction.ts`, which prints one JSON line per flagged window:

```bash
bun claude/skills/dream/scripts/friction.ts claude/__tests__/fixtures/friction/reread.jsonl
```

```text
{"session":"reread","start":"2026-11-20T10:00:00Z","end":"2026-11-20T10:05:30Z","toolCalls":11,"repeatReads":[{"path":"/repo/tracker/SKILL.md","count":4}],"durationMs":330000,"corrections":0,"skillsLoaded":["build","tracker"]}
```

## Where a repo keeps things

The plugin names no layout. Each repo's `CLAUDE.md` says where each kind of knowledge lives. Mine:

1. **Tests** - the behaviour.
2. **The linter** - the rules a tool can hold.
3. **`.claude/rules/`** - the judgement a tool cannot hold.
4. **`README.md`** - the front door.
5. **Issues in the tracker** - the plan.

Each doc holds current state only. A friction I repeat becomes an edit through `dream`.

## Safety

The scaffold copies no hooks. The plugin runs one, at session start, which only prints its standing lines.

- Every session Herdr opens, except a plan or question session, starts with `--permission-mode bypassPermissions`, so no permission prompt bounds it. A plan or question session starts in the default mode, so there is nothing to enable before it files a ticket. `deny` rules still block in that mode, per the [permission modes doc](https://code.claude.com/docs/en/permission-modes); an allow rule has no effect.
- A goal line carries no turn cap. `/goal clear` ends a goal at any time.
- A missing ruling is settled from later tickets and past work, and a question session asks me only about a core premise.
- Nothing merges into `main` unless I merged it or said "merge everything". A PR merges into a feature branch only on a go-ahead I gave, or when I said to merge, and not when the merge deploys.
- One build per worktree. The primary checkout is edited only when I ask for a direct edit there.

`templates/settings.json` is deep-merged into a repo's `.claude/settings.json`. Arrays under `allow`, `deny` and `ask` union with what the repo has, and a `deny` matches at any depth.

```json
{
  "worktree": { "baseRef": "head" },
  "permissions": {
    "allow": ["Bash(git:*)", "Bash(gh:*)"],
    "deny": [
      "Read(.env)",
      "Edit(.env)",
      "Read(.env.local)",
      "Edit(.env.local)",
      "Read(secrets/**)",
      "Edit(secrets/**)",
      "Read(*.pem)",
      "Edit(*.pem)",
      "Read(*.key)",
      "Edit(*.key)",
      "Read(credentials.json)",
      "Edit(credentials.json)",
      "ScheduleWakeup"
    ],
    "ask": ["Bash(rm -rf:*)", "Bash(git clean -f:*)"]
  }
}
```

Not covered:

- **Content-level credential scanning** - a `deny` matches a path only. Use `gitleaks` in CI.
- **`NotebookEdit`** - the secret-path rules do not match it.
- **The audit skill** - read-only by instruction, not by a permission.
- **Advisor spend** - Fable as advisor bills per call, with the whole transcript as input. Watch it with `/usage`.

## What it relies on

- `/goal` is set in the session that does the work, typed or sent as its starting prompt. Its judge skips a turn while a background agent runs.
- `advisorModel` activates only when the advisor outranks the base model.
- `permissions.defaultMode: auto` applies only from user or managed settings, never a project file.
- A plugin has no always-loaded rule, so the standing lines ride a SessionStart hook and `init` copies the code rules to `~/.claude/rules/`.
- `force-for-plugin: true` overrides the user's `outputStyle`. A repo turns the plugin off with `"outputty@outputty": false` in its `.claude/settings.json`.
