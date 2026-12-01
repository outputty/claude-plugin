# Branches and PRs

- Start the build branch from the ticket's **Base**, which `tickets.mjs read <n>` prints: `git fetch origin <base>`, then `git switch -c feature/<slug>-<ticket#> origin/<base>`.
- Open each PR against the feature branch your prompt names, else `main`: `gh pr create --base <feature branch> --title "<title>" --body-file tmp/pr.md`. Follow `.github/PULL_REQUEST_TEMPLATE.md` for the body, one paragraph per line.
- Name `Closes #<n>` in the ticket's PR (a stack: the top PR only), and no closing word next to `#<n>` in any other PR body. GitHub closes the ticket only when the PR reaches the default branch, so `layer.mjs merge` closes it when the PR merges into a feature branch.
- List a ticket's PRs: `gh pr list --state all --search "#<n>" --json number,title,state,isDraft,mergeable`. Close a PR and delete its branch: `gh pr close <pr#> --delete-branch`.
- List the stubs the branch added, which prints nothing when none is left: `git diff origin/main...HEAD | grep '^+.*TODO: stub'`.

## A `stack` ticket

- Start layer 1 from the base: `git switch -c feature/<slug>-<ticket#>-l1 origin/<base>`; start each later layer from the layer below: `git switch -c feature/<slug>-<ticket#>-l<k>`.
- Stack only a ticket the user labelled `stack`.
