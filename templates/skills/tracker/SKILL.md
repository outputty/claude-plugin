---
name: tracker
description: Use before filing, reading or closing a ticket, moving a board item, and before any gh issue or gh project command; and on "what's next" or "list tickets", when it lists the open tickets with blockers and priority, prints the goal lines and hands a pick to its own session. It holds the exact commands.
---

# tracker

Board ids (project number, project id, Status field id, option ids) live in the repo's `CLAUDE.md` under **This repo**; read them there, never guess one. Requires `gh` 2.94 or later, and `gh auth refresh -s project` for the Board commands.

## Tickets

### Do

- Follow `.github/ISSUE_TEMPLATE/task.md` for a ticket body, one paragraph per line.
- List the open tickets in build order with their goal lines: `node ~/.claude/skills/outputty-tracker/references/tickets.mjs list`. Read one with its comments, open blockers, base and draft commit: `tickets.mjs read <n>`.
- Create: `gh issue create --title "<title>" --body-file tmp/issue.md --label ready --blocked-by <n>,<m>`; for a ticket the user opted into a stack, `--label ready,stack`.
- Set dependencies with `--blocked-by` and `--blocking` (50 per issue), or on an existing ticket `gh issue edit <n> --add-blocked-by <m>` and `--remove-blocked-by <m>`.
- List open blockers: `gh api repos/<owner>/<repo>/issues/<n>/dependencies/blocked_by --jq '.[] | select(.state == "open") | .number'`
- Claim: `tickets.mjs claim <n>`. Release: `gh issue edit <n> --remove-assignee @me`.
- Send a ticket back to planning: `tickets.mjs send-back <n> --why "…" --what "…"`, which posts the `needs-planning:` comment with the Why and What, labels the ticket and releases it, and prints the plan prompt. It refuses a blank Why or What.
- Reverse it with `gh issue edit <n> --remove-label needs-planning --add-label ready`, which `/plan <n>` does.
- Set `stack` on an existing ticket only on the user's say: `gh issue edit <n> --add-label stack`, or `--remove-label stack`.

### Don't

- Don't call a ticket buildable while a blocker is open, whatever its label.
- Don't set `stack` yourself.

## Board

### Do

- Put a ticket on the board, and move it: `node ~/.claude/skills/outputty-tracker/references/board.mjs add <n>`, `board.mjs move <n> "todo"|"in progress"`, which read the board ids from the repo's `CLAUDE.md`; both are safe to run again.
- Read ids for a new repo: `gh project list --owner <org> --format json --jq '.projects[] | [.number, .id, .title] | @tsv'`, then `gh project field-list <board#> --owner <org> --format json --jq '.fields[] | select(.name == "Status") | [.id, (.options[] | [.id, .name] | join("="))] | join(" ")'`

### Don't

- Don't move an item to `Done`: closing the ticket or merging its PR does.
- Don't expect a PR opening to move an item.

## Picking the next ticket

On "what's next" or "list tickets":

- List the open tickets, their open blockers and each ticket's PRs (`gh pr list --state all --search "#<n>" --json number,title,state,isDraft,mergeable`), and print them in the shape of [references/list.md](references/list.md).
- Print the goal line for the first buildable ticket and the loop goal line, in the shape of [references/goal-lines.md](references/goal-lines.md).
- Order buildable tickets first, then `priority:high`, unlabelled and `priority:low`, newest first within a tier.
- Follow a ticket's line with the before/after its body shows, copied and never invented.
- Hand a pick to its own session per the `herdr` skill: the build case with the goal line, the build loop case with the loop goal line, or the plan case with `plan --ticket <n>` for a `needs-planning` pick, which carries the Why and What from the ticket.
- On the user's "prototype", a buildable pick opens the prototype case with `/prototype <n>` instead.
- For a ticket labelled `stack`, write `every layer is an open PR in one stack with the docs layer last` in place of `its PR is open and ready for review with the docs layer last`; name no stack for a ticket without the label.

## Glossary

- **Base** - the ticket's line naming the branch the build starts from: `main`, or a prototype branch.
- **Buildable** - labelled `ready`, with no assignee and every blocker closed.
- **Tier** - a priority group: `priority:high`, unlabelled, `priority:low`.
- **Pick** - the ticket the user chose.
- **Goal line** - the `/goal` line that makes the build session coordinate its tickets to their PRs.
