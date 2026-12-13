---
name: tracker
description: Use before filing, reading or closing a ticket, and before any gh issue command; and on "what's next", "show me tickets" or "list tickets", when it lists the features with a buildable ticket now, then a picked feature's tickets with blockers and priority, prints the goal lines and hands a pick to its own session. It parks a ticket, lists the parked ones, and holds the exact commands.
---

# tracker

Requires `gh` 2.94 or later. Tickets are GitHub issues, each labelled `feature:<slug>` for the feature branch `feature/<slug>` it targets; there is no project board.

## Tickets

### Do

- Follow `.github/ISSUE_TEMPLATE/task.md` for a ticket body, one paragraph per line.
- List the open, unparked tickets in build order with their goal lines: `node ~/.claude/skills/outputty-tracker/references/tickets.mjs list`, and one feature's alone with `--feature feature/<slug>`. Read one with its comments, open blockers, base and draft commit: `tickets.mjs read <n>`.
- Create: `gh issue create --title "<title>" --body-file tmp/issue.md --label ready --blocked-by <n>,<m>`; for a ticket the user opted into a stack, `--label ready,stack`. Then label it with the feature it targets: `tickets.mjs tag <n> --feature feature/<slug>`, which creates the label on a feature's first ticket.
- Set dependencies with `--blocked-by` and `--blocking` (50 per issue), or on an existing ticket `gh issue edit <n> --add-blocked-by <m>` and `--remove-blocked-by <m>`.
- List open blockers: `gh api repos/<owner>/<repo>/issues/<n>/dependencies/blocked_by --jq '.[] | select(.state == "open") | .number'`
- Claim: `tickets.mjs claim <n>`. Release: `gh issue edit <n> --remove-assignee @me`.
- Send a ticket back to planning: `tickets.mjs send-back <n> --why "…" --what "…"`, which posts the `needs-planning:` comment with the Why and What, labels the ticket and releases it, and prints the plan prompt. It takes a Why and a What.
- Reverse it with `gh issue edit <n> --remove-label needs-planning --remove-label parked --add-label ready`, which `/plan <n>` does.
- Park a ticket with `tickets.mjs park <n>`, which keeps its other labels, and release it with `unpark <n>`.
- Set `stack` on an existing ticket only on the user's say: `gh issue edit <n> --add-label stack`, or `--remove-label stack`.

- Call a ticket buildable only when every blocker is closed, whatever its label.

## Picking the next ticket

On "what's next", "show me tickets" or "list tickets":

- Run `tickets.mjs features` and print its features in the shape of [references/list.md](references/list.md): the features with a buildable ticket now, the most buildable first, and the count of features with none.

On a picked feature, or "show the tickets of <feature>":

- List that feature's open, unparked tickets with `tickets.mjs list --feature feature/<slug>`, their open blockers and each ticket's PRs (`gh pr list --state all --search "#<n>" --json number,title,state,isDraft,mergeable`), and print them in the shape of [references/list.md](references/list.md).
- Print the goal line for the first buildable ticket and the loop goal line, in the shape of [references/goal-lines.md](references/goal-lines.md).
- Order buildable tickets first, then `priority:high`, unlabelled and `priority:low`, newest first within a tier.
- Follow a ticket's line with the before/after its body shows, copied from the body.
- Hand a pick to its own session per the `herdr` skill: the build case with the goal line, the build loop case with the loop goal line, or the plan case with `plan --ticket <n>` for a `needs-planning` pick, which carries the Why and What from the ticket.
- On "show parked tickets", run `tickets.mjs list --parked`, and hand a pick to the plan case with `plan --ticket <n>`.
- On the user's "prototype", a buildable pick opens the prototype case with `/prototype <n>` instead.
- For a ticket labelled `stack`, write `every layer is an open PR in one stack with the docs layer last` in place of `its PR is open and ready for review with the docs layer last`; a ticket without the label gets the sentence as written.

## Glossary

- **Base** - the ticket's line naming the branch the build starts from: `main`, or a prototype branch.
- **Feature label** - `feature:<slug>`, the label every ticket carries for the branch `feature/<slug>` it targets.
- **Buildable** - labelled `ready` and not `parked`, with no assignee and every blocker closed.
- **Parked** - a ticket the user keeps for later, labelled `parked`, which no list, pick, build or review shows.
- **Tier** - a priority group: `priority:high`, unlabelled, `priority:low`.
- **Pick** - the ticket the user chose.
- **Goal line** - the `/goal` line that makes the build session coordinate its tickets to their PRs.
