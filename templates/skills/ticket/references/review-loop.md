# The review loop

## Review the ticket

Start the review subagent per the `review` skill on the ticket's PR once the docs layer is committed: the `outputty:review` agent, with the prompt `mode master, PR <n>, base <base>, round 1`, as the whole prompt; a rerun after a sense check adds `; check: <what it missed>`.

A `stack` ticket first opens a draft PR from its top branch into the first layer's base, `gh pr create --draft --base <base> --head <top branch> --title "review of #<n>" --body "Whole-ticket review of #<n>; closed unmerged."`, which shows the whole diff.

The agent records every finding in `tmp/review-<n>.json` and returns a `report` and a `next`. It writes nothing to GitHub.

Sense-check every report, in every mode: 0 findings is not a pass.

- The report's `Steps taken` must show every step its mode requires, each with its evidence: `master`: 2, 3 and 4, `recheck`: 6 and 7.
- Judge that evidence against `git diff --stat <base>...HEAD`: a step with no evidence, or evidence that names nothing the diff changed, was skipped.
- Start the review again, naming what it missed after `check:`, when a step was skipped, the run ended on an error, a missing script or a merged PR, `Not run` lists something the ticket needs, or the summary could describe any diff.
- On 0 findings for 80 or more code lines, or for any stack, open the diff yourself for one broken rule, invented pattern or unjustified complexity, and start the review again naming it.
- Record one line with `feed.mjs add <n> "review returned" "Sense check: <what the review covered> against <what the diff changed>"`.

Write the `report` whole to a file and record it with `feed.mjs report <n> "review returned" <file>`, whatever its size and also at 0 findings, so the coordinator shows the user the work left before you touch any finding.

Then do what its `next` says: it names the commits to split, the findings to address, the recheck to run, or the open findings to leave for the user.

## Address the findings

- Address every finding, listed with `node ~/.claude/skills/outputty-review/references/findings.mjs <pr>`: fix it with one commit per fix, judge the changed-files test output, and push.
- Answer a fixed finding with `node ~/.claude/skills/outputty-review/references/settle.mjs reply <pr> <tag> "Fixed in <sha>: <file:line>"`.
- Answer a wrong finding with the pointer that shows it wrong, the same way. Answer a question in a finding the same way. A finding about work outside the ticket's Implementation criteria, where a defect in code the PR adds stays a fix, is answered `deferred to #<m>`, once that ticket is filed, per Amend or defer in `blocked.md`.
- A finding a report names as waiting on the user goes to a question session at once, before the next fix or recheck; the other findings continue.
- Check a fix that changes behaviour against the user docs the project's `CLAUDE.md` names.
- A `stack` ticket commits each fix on the branch of the layer that owns the file, and rebases the stack with `layer.mjs restack --base <base> --top <top branch> --changed <that layer's branch>`.
- Start a recheck subagent as `next` says, and record each recheck's report the same way, as `recheck`.
- Start a recheck only when `status.mjs <pr> <round> --check` says `open`, which it does after a fix commit or an answer landed on a finding the last round left open; on `idle`, start none. Only the recheck closes a finding.
- Return to the coordinator when the last recheck says `clean`, or says `idle` with every open finding waiting on a question session, and name those findings in your return. A `halt` verdict starts no recheck: the ticket is paused, per Principles halt in `blocked.md`.

## Plan findings

Amend or defer each plan finding (`P<n>`) per Amend or defer in `blocked.md`, and close the draft PR of a `stack` ticket when the recheck says `clean`.
