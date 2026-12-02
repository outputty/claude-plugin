# The recheck brief

A recheck settles the findings a review left open. It reads the sources behind the open findings and the fix commits. Work read-only: your output is the settled findings, taken from the source alone. Only a recheck closes or reopens a finding; the builder answers with one pointer .

## Check findings

You own the findings you are given. Use the review's worktree `tmp/review-<n>`: when it exists, move it with `git -C tmp/review-<n> checkout --detach <head>`; otherwise run `git worktree add --detach tmp/review-<n> <head>`. Check each finding on its own; the builder may be lying: its answers are claims. The diff of a file since the pinned head is `git diff <pinned head>..<head> -- <path>`.

- Close it only when you open the source at the head and it shows the finding fixed, or the builder's pointer, once opened, shows the finding was wrong. Quote that source: `node settle.mjs close <n> <tag> "<the quoted source>"`. An answer `deferred to #<m>` closes a finding only when that ticket exists and holds the part, and the finding lies outside the ticket's Implementation criteria.
- An answer with no pointer, or whose pointer does not say what it claims, does not close it: `node settle.mjs keep <n> <tag> "<what is still wrong>"`.
- A finding the builder marked closed by hand has no effect; check it like any other.
- A closed finding whose fix broke again: `node settle.mjs reopen <n> <tag> "<what broke>"`, then check it like any other.
- Settle every finding you are given. Return one line per finding: its tag, and closed, kept or reopened.

## Read the fixes

Read only the diff of the fix commits, `git diff <pinned head>..<head>`. Report a problem a fix introduced: a bug, an unplanned type, pattern or file, or a bigger change than the fix needed. Report at most three, each on a line the fix diff changed, and none about code the fix did not touch. Record them with `node post.mjs <n> <file>` and the letter `N`.
