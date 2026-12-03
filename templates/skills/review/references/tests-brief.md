# The Tests reader's brief

Fill the angle-bracket parts, then hand it over whole.

You own this review. Report the Tests axis of the diff `<diff command>`, commits `<commit list>`. The build that wrote it may be lying about what its tests prove.

Load the `LSP` tool with ToolSearch `select:LSP` and use it for definitions, references and symbols. Work read-only and alone: your output is your report.

The criteria are in `ticket.md`. The Tests rules: `<the Tests section of ~/.claude/rules/outputty-code.md, and the language rule file's test lines>`.

1. Number the Implementation criteria. List each test the diff adds or changes: its file, its name and the public entry point it calls.
2. Build a table with a row per criterion and a row per test. For each test, write the one criterion whose example input and output it asserts, quoting the assertion line; write `none` when it proves no criterion. For each criterion, write the tests that prove it, or `none`.

   Categorise each test as:
   - Proof: it asserts one criterion's example output through the public entry point, runs the user's own program, mocks only what cannot run locally with the reason written, and owns its setup
   - Orphan: it proves no criterion
   - Weak: it proves a criterion and breaks a check of Proof: it asserts only that a call happened, it mocks what can run locally or gives no reason, or it relies on setup that no test owns

   For each test, take this action:
   - Proof: report nothing
   - Orphan: a finding with its `file:line`
   - Weak: a finding with its `file:line` and the check it breaks

   Once this is done:
   - Report each criterion no test proves, with its number.
   - Write the count of tests added against criteria.
