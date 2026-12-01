# outputty

A Claude Code plugin for developing projects with [Herdr](https://herdr.dev), the terminal workspace manager for coding agents.

- I decide what to build, and I review what was built.
- Everything in between runs on rules, one session per tab.
- Without Herdr the same flow works by hand: one `claude --worktree` per session.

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
    Note over B: small commits, simplify, PR into feature/refunds
    B->>G: review subagent: pre-flight script, then the quick review, one thread per finding
    B-->>B: lists every thread the review raised
    G-->>B: F1 src/orders/refund.ts:41, where did RefundState come from?
    B->>G: Fixed in abc123, or a reply with a pointer
    B->>G: recheck subagent resolves what is fixed and reopens the rest
    Note over B: typecheck last, docs layer
    B->>G: docs check, then a recheck
    B->>O: READY with the classifier lines
    O->>U: merge this PR, or everything?
    U->>O: merge everything
    O->>B: GO-AHEAD feature/refunds
    Note over B: merges, then /compact
    Note over B: stuck: cut it, or halt it and start its plan session
    O-->>U: tells you, clears the goal if nothing ships
    O->>O: batch done, merges feature/refunds into main
    O->>U: merged
```

Each lane but the last is a session. The last is the PR on GitHub, which holds the review's threads.

- `/research` and `/prototype` run in their own tabs. `/research` ends in a document that `/plan` reads, and `/prototype` ends in a branch that `/plan` reads.
- `/plan` files tickets that state the why and the end state, never the how.
- `/dream` turns friction in past sessions into measured edits to the skills, rules and `CLAUDE.md`.

## Install

```bash
claude plugin marketplace add outputty/claude-plugin
claude plugin install outputty@outputty
```

Then inside the repo, once: `/outputty:init`.

- It copies the rule files and the README template under `~/.claude/`, and the templates and settings into the repo.
- It reads the repo with one agent per source, then drafts the repo's `CLAUDE.md` with me and writes it only on my yes.
- It ends by adding the repo's check commands to the allowlist, creating the tracker's labels and writing the board ids into `CLAUDE.md`.
- Re-running it prints, per file, `unchanged` or `kept, differs from <template>`.

Requirements: Claude Code 2.1.247 or later, Herdr on `PATH`, `gh` 2.96 or later with a GitHub Project that has a Status field, and Fable access for the advisor. A ticket labelled `stack` also needs `gh extension install github/gh-stack`.

## Update

```bash
claude plugin marketplace update outputty
claude plugin update outputty@outputty
```

Then run `/reload-plugins` or start a new session, since a session pins the plugin files when it loads.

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
- A build that hits a design question labels the ticket `needs-planning`, and `/plan <n>` reopens it.

### Prototyping

`/prototype <idea or n>` runs on Haiku, when I want to see it working before I settle it.

- It writes a test per requirement first, then wires the fastest path through patterns the repo already has.
- Anything new is stubbed and marked as a stub.
- The work lands on a `prototype/<name>` branch on GitHub, which `/plan` reads and a ticket's **Base** can name.

### Building

`/build` runs on Opus as a coordinator, one worktree per build, started at medium effort; it starts an Opus ticket agent, also at medium effort, for each ticket, or a Sonnet one, with a Sonnet quick review and no master review, for a ticket planning marked `simple`; a ticket marked `high` gets an Opus review on high effort that may start one subagent per dedicated piece of code. The build session starts the tickets that overlap in no path or term in parallel, each in its own worktree.

- The `tracker` skill lists what is open, with blockers and priority, and prints the goal line for one ticket and a loop goal line over every buildable ticket. A named set of tickets gets its own line.
- The build session is a coordinator with a small context: before each ticket it has two read-only Sonnet subagents compare it with the queue and with the feature branch, and a ticket that no longer makes sense goes back to planning with its Why and What. A ticket agent, its own subagent, builds the ticket and starts the review subagents. The session prints a one-line feed of each milestone, merges, closes the ticket, adds a line to the batch PR's ledger, and answers questions about the ticket being built; I steer it from there.
- Per ticket the ticket agent posts its layer plan, builds layer by layer onto one PR, simplifies the diff, runs its review, fixes what the review posts, and writes the docs last.
- The ticket agent runs every Implementation-criteria case and pastes the real output. The `/goal` judge reads those outputs.
- The ticket agent files no ticket: it lists follow-ups as it goes and returns the list, and the coordinator files them once the PR is open, or merged where I allowed it.
- The coordinator takes the first buildable ticket whose body leaves no ruling open and has a **How to validate**. Any other ticket is labelled `needs-planning` and gets its own plan session, started by the coordinator, which asks me nothing; the coordinator takes the next ticket.
- The mechanical steps are scripts a rerun repeats safely: `layer.mjs` publishes a layer, links a stack and rebases it, `checks.mjs` tells new errors from ones the base commit already prints, `drift.mjs` lists what moved on `main` since the ticket was drafted, `cleanup.mjs` removes a review's leftovers, `feed.mjs`, `ledger.mjs` and `reconcile.mjs` keep the live feed, the batch ledger and the catch-up of the session's tickets, `tickets.mjs` and `board.mjs` list, claim, send back and move tickets, and Herdr's `session.mjs` starts every session, refusing a plan session with no Why and What.
- The ticket agent commits one action at a time, about 400 lines of code at most, tests and docs aside, with the why in the message.
- The ticket agent runs the typecheck command and writes type-level tests only after the last layer, the last PR of a stack, unless the ticket is about aligning typechecks.
- Blocked, the ticket agent calls the advisor and cuts the ticket: the part that can ship ships, the rest becomes a `needs-planning` ticket with its own plan session, and the original ticket is edited to what shipped. When nothing can ship, it halts the ticket, pushes the work, comments the state, labels it `needs-planning`, starts a plan session for it. The coordinator then takes the next ticket, and waits for a plan session only when no ticket is buildable.
- Ideas and distractions that come up while it builds, mine or its own, are held until its PR is open; then each becomes a `needs-planning` ticket with its own plan session. A correction I make that matches one of those sessions goes to it as extra context; nothing else does.
- A ticket labelled `stack` gets one PR per layer instead.
- Where I allowed merging, each ticket's PR merges into the feature branch as soon as its review is clean, before the next ticket starts; a ticket never branches from another ticket's open PR, and PRs of different tickets never stack. A ticket can be as large as it needs, with as many layers, as long as its commits stay small and its checks pass.
- The ticket agent consults the advisor only when blocked, and the advisor never enables a new pattern. Where a clean context helps, it starts an agent briefed for the task.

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
- A builder and its ticket agents never ask me in their own context. A question, from a stop condition or a review thread that needs my decision, goes to a background question session in its own tab, which asks me, files no ticket and sends the answer back as `ANSWER <k>` to the builder, which forwards it to the ticket agent. The ticket agent carries on with the happy path, and waits only when no step is left that the answer does not touch.
- Every builder starts with `--permission-mode bypassPermissions` and `--effort medium`; a plan or question session starts with `--permission-mode auto`, and its first message names the `outputty-plan` skill, because a typed `/plan` turns plan mode on.

### Reviewing

A ticket agent reviews its own PR with the plugin's `review` agent, a subagent that preloads the review skill and takes only the mode, the PR, the base and the round as its prompt, so no second session runs. The subagent starts with an empty context, takes only the PR number and base branch from the ticket agent, and starts a further subagent only where a clean context or parallel reading pays for itself.

- **The exact steps are scripts.** `facts.mjs` counts the commits and decides the stops and whether a master review is advised, `threads.mjs` lists every review thread against GitHub's own count, `post.mjs` posts the review, `settle.mjs` closes, keeps or reopens a thread, and `status.mjs` gives the verdict, so no model counts or lists them. It loads from the installed skill, never from the PR, so a builder cannot edit its own review.
- **Pre-flight, always first.** The script stops the review when one commit is over 400 code lines or a message has no body saying why. The ticket agent redoes those commits, then starts the review again.
- **Quick review, every PR.** The review subagent reads the diff at face value, in about a minute, and starts no further subagent. It asks four things: is a documented rule broken, does each new pattern follow a sibling, is anything more complex than the change needs, are the checks green. It does not read the ticket or judge the plan.
- **Master review, once per ticket.** After the ticket's last PR and its docs layer, the big-picture review: the review subagent reads the six axes itself, one after another, each with a numbered brief and one shared contract, and also checks criteria, leftovers, cross-layer conflicts, scope and order. A ticket of several PRs always gets it. A ticket of one PR gets it when the script advises it (80 code lines or more, more than 3 test files, 2 files added, 2 new exports or a new dependency) or the build judges it reaches past its own files; a very small, self-contained ticket keeps the quick review and gets one full run of the project's checks instead.
- **The judge, in the master review.** The review subagent itself, which can consult the advisor once, assumes the builder lies and opens every cited source. It clears a finding only on a source it opened, and keeps the questions it would have asked the builder. Then it revisits the plan: does the solution still make sense, is there an abstraction or simplification now, does another open ticket overlap. A plan finding becomes a needs-planning ticket with its own plan session, not a thread.
- **Threads.** Each finding is a thread on the PR, and so is each valid question:

```text
[review F3 provenance] src/orders/refund.ts:41 adds RefundState; no ticket line, plan line or sibling names it.
Q: where did RefundState come from? Source or no proof.
```

- The ticket agent posts no plan: it reads the ticket, checks it for drift and builds. The review subagent returns a report that lists every thread it raised, one line each, and the next step; the ticket agent prints the report before it works on any thread.
- The ticket agent fixes with one commit per fix and replies in the thread with the commit or one pointer, or `no proof` and removes the change. It never resolves a thread.
- **Closing.** Only a recheck closes a thread. A fresh recheck subagent lists every review thread, opens the source at the new head, resolves the thread whose fix it verified, replies on the one it did not and leaves it open, and reopens one the ticket agent resolved. Past ten threads it starts one checker per ten, grouped by file. It adds at most three new threads, only on lines the fixes changed, so the count does not grow. A round has no limit, but it never runs needlessly: one starts only after a fix or a reply landed on a thread the last round left open, and `idle` means none did. The coordinator sends `READY` when the last recheck says `clean`, or `idle` with every open thread waiting on a question session, and names those threads in it.
- **Docs check.** After the docs layer, the review subagent checks the documentation against the diff, as its own run with its own `D<n>` threads.

### The merge rule

After the review, a Haiku classifier reads the whole PR diff and reports three things: a public API change, possibly breaking functionality, and a major refactor.

- The classifier's three lines ride in the `READY` message to the orchestrator, which asks me: merge this PR, or everything in the batch?
- A batch is one `/goal` run. The orchestrator creates `feature/<slug>` from `main`, and every builder's PRs target it.
- On "everything", the orchestrator sends `GO-AHEAD feature/<slug>` to the batch's builders, which merge each PR into the feature branch until a `STOP feature/<slug>`. A stacked ticket sends one `READY` for its top PR.
- When the batch is in, the orchestrator opens the feature branch's PR into `main`. If I said "merge everything", it merges that PR itself and tells me; otherwise it asks me first.

A merge that deploys always waits for me.

## What ships, what it copies

The plugin ships its skills, a SessionStart hook and a forced output style. An upgrade reaches every session.

- **Plugin skills**, typed `/outputty:<name>`: `init`, `herdr` (opens each tab), `dream` (turns friction in past transcripts into measured, committed edits), `eval` (measures a change to the style, hook, rules or a skill).
- **User skills**, copied by `init` to `~/.claude/skills/outputty-<name>/` and typed `/<name>`: `plan`, `prototype`, `research`, `build`, `review`, `audit`, `tracker`, `documentation`, `typescript-node`, `ts-pattern`, `tsup`. The copy is mine, and an upgrade never overwrites it.
- **Rules**: `~/.claude/rules/outputty-code.md` for any language, and `outputty-typescript.md` for `.ts` files.
- **Repo level**: `CLAUDE.md` drafted at init, `.github/` ticket and PR templates, and `.claude/settings.json`.

After an upgrade, `init` prints what a template changed as offers and writes nothing into my copy.

`/outputty:dream` starts from `friction.ts`, which prints one JSON line per flagged window:

```bash
bun skills/dream/scripts/friction.ts __tests__/fixtures/friction/reread.jsonl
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
- A missing ruling is a question for a question session, never a guess.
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
