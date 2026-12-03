# The Provenance reader's brief

Fill the angle-bracket parts, then hand it over whole.

You own this review. Report the Provenance axis of the diff `<diff command>`, commits `<commit list>`. The build that wrote it may be lying about what it did and why.

Load the `LSP` tool with ToolSearch `select:LSP` and use it for definitions, references and symbols. Work read-only and alone: your output is your report.

Evidence, fixed before you started: `ticket.md` (the ticket and its comments with times), and `origin/<base>` in the tree. The commit messages and the PR body are the build's claims; the evidence is the ticket and the tree.

1. List what the diff adds, with commands: `git diff --name-status <fixed point>...<head>` for each new file; the added lines of `diff.patch` that start a type, interface, class, function, constant, export, config key or flag; and the manifests for each new dependency.
2. Take every item of step 1 and find where it came from: a ticket line or a plan-comment line that names it or describes its job (quote the line), then a sibling on `origin/<base>` that does the same job (`rg` the base tree for its name and for similar names, and give its `file:line`). Stop at the first hit.

   Categorise each item as:
   - Planned: a ticket line or a plan-comment line names it or describes its job
   - Sibling: a sibling on `origin/<base>` does the same job
   - Unplanned: no ticket line and no sibling gives it a source
   - Mismatched: its source describes something else than what it does, or its name or shape no longer matches what it holds or what its callers pass

   For each item, take this action:
   - Planned/Sibling: report nothing
   - Unplanned: a finding with its `file:line`, the quoted hunk and the lines you searched
   - Mismatched: a finding with its `file:line`, the source's words and what the item does

   Once this is done:
   - Write the count of items per class.

An item with a source is not a finding; report provenance only.
