# The review loop

## Review the PR

Start the review subagent per the `review` skill on the build's PR, the quick review: the `outputty:review` agent, with the prompt `mode review, PR <n>, base <base>, round 1`, and nothing else; a rerun after a sense check adds `; check: <what it missed>`. It posts every finding as a thread on the PR and returns a `report` and a `next`.

Sense-check every report, in every mode: 0 threads is not a pass.

- The report's `Steps taken` must show every step its mode requires, each with its evidence: `review`: 2 and 3, `docs`: 2 and 7, `master`: 2, 4 and 5, `recheck`: 8 and 9. Judge that evidence against `git diff --stat <base>...HEAD`: a step with no evidence, or evidence that names nothing the diff changed, was skipped.
- Start the review again, naming what it missed after `check:`, when a step was skipped, the run ended on an error, a missing script or a merged PR, `Not run` lists something the ticket needs, or the summary could describe any diff.
- On 0 threads for 80 or more code lines, or for any stack, open the diff yourself for one broken rule, invented pattern or unjustified complexity, and start the review again naming it.
- Record one line with `feed.mjs add <n> "review returned" "Sense check: <what the review covered> against <what the diff changed>"`.

Write the `report` whole to a file and record it with `feed.mjs report <n> "review returned" <file>`, whatever its size and also at 0 threads, so the coordinator shows the user the work left before you touch any thread. Then do what its `next` says: it names the commits to split, the threads to address, the recheck to run, or the open threads to leave for the user.

## Address the threads

- Address every thread, listed with `node ~/.claude/skills/outputty-review/references/threads.mjs <pr>`: fix it with one commit per fix, judge the changed-files test output, push, and reply `Fixed in <sha>: <file:line>`; or reply per the Do lines with the pointer that shows the finding wrong. Answer a question in a thread the same way; a thread that asks the user to decide goes to a question session, and its reply says so.
- Reply in a thread: `gh api graphql -f query='mutation($t:ID!,$b:String!){addPullRequestReviewThreadReply(input:{pullRequestReviewThreadId:$t,body:$b}){comment{url}}}' -f t=<thread id> -f b="<reply>"`.
- Fix a finding that breaks an assumption before the docs layer, and check a fix that changes behaviour against the user docs the project's `CLAUDE.md` names.
- A `stack` ticket commits each fix on the branch of the layer that owns the file, and rebases the stack with `layer.mjs restack --base <base> --top <top branch> --changed <that layer's branch>`.
- Start a recheck subagent as `next` says, and record each recheck's report the same way, as `recheck`. Start one only when `status.mjs <pr> <round> --check` says `open`, which it does after a fix commit or a reply landed on a thread the last round left open; on `idle`, start none, and send each thread that waits on the user to a question session. Only the recheck closes a thread.
- Return to the coordinator when the last recheck says `clean`, or says `idle` with every open thread waiting on a question session, and name those threads in your return.

## Master review

Run it once per ticket. Always for a ticket of several PRs or layers; for one PR when `facts.mjs` lists a reason in `masterAdvised` or the change reaches past its own files; never for a very small, self-contained ticket, which keeps the quick review and runs the project's whole check suite once.

- A `stack` ticket first opens a draft PR from its top branch into the first layer's base, `gh pr create --draft --base <base> --head <top branch> --title "master review of #<n>" --body "Whole-ticket review of #<n>; never merged."`, which shows the whole diff.
- Start the `outputty:review` agent with `mode master, PR <pr>, base <base>, round 1`, sense-check and address it like any review, and file each plan finding (`P<n>`) as a `needs-planning` ticket with its own plan session.
- Close the draft PR when the recheck says `clean`.
