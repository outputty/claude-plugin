---
name: init
description: "Scaffolds outputty templates into a repo and user Antigravity config (~/.gemini/config/ or .agents/), keeping copies user-owned so each project can adapt and evolve them."
---

# init

Copies outputty's rules, workflow skill templates, and repo scaffolds into your Antigravity config (`~/.gemini/config/` globally or `.agents/` per project) so you own and evolve them per project. Never overwrites modified user copies; re-running reports template changes as offers.

## Steps

- [ ] 1. Ask whether to install template copies globally (`~/.gemini/config/`) or into this repo (`.agents/`).
- [ ] 2. Copy rules (`rules/AGENTS.md`, `rules/typescript.md`) and workflow skills (`skills/<name>/`) from the plugin into the chosen target when absent; when a copy already exists and differs from the template, print the diff as an offer and apply only on the user's yes.
- [ ] 3. Copy repo-level templates when absent: `.github/ISSUE_TEMPLATE/task.md`, `.github/PULL_REQUEST_TEMPLATE.md`, and `.githooks/pre-commit` (executable; set `git config core.hooksPath .githooks` unless the repo already configures hooks).
- [ ] 4. Ensure `plans/.gitkeep` exists and `plans/` + `.agents/worktrees/` are ignored as appropriate.
- [ ] 5. Read the repo (docs, entry points, tests, lint/typecheck commands, git history, existing `AGENTS.md`/`CLAUDE.md`) and draft the repo's `AGENTS.md` (or `CLAUDE.md`) with **Where things live**, **Language**, and **This repo**; write only on the user's yes.
- [ ] 6. If the repo has no root `principles.md`, draft it from issues, PRs, and docs and write only on the user's yes.
- [ ] 7. Create tracker labels (`ready`, `priority:high`, `priority:low`, `needs-planning`, `spike`, `stack`, `parked`); a `feature:<slug>` label is created with a feature's first ticket. Set up no project board.
- [ ] 8. Run every command cited in the drafted repo guide before opening the `chore/outputty-init` PR.

## Do

- Treat every copied skill and rule as a living template owned by the user/project, never as a locked prescription.
- On upgrades, show template diffs as offers and merge only the ones the user accepts.
