# The findings file

`tmp/review-<n>-findings.json` holds one object: `{mode, head, letter, summary, findings, plan, steps}`.

- `steps`: each `{step, did, evidence}` of the steps its mode requires.
- `findings`: each `{axis, file, line, claim, evidence, change, rule, question, test}`.
- `change`: one sentence saying what to edit.
- `test`: `{file, from, to}` naming the test that covers the line, when there is one.
- `line`: a line the diff changed. `rule` and `question` are optional.
- `plan`: a list of `{claim, evidence}`.
- `letter`: `F` for the master review.
- `summary`: in the shape of `report.md` in this folder.

The post script adds each finding's editor link, the lines around it and the test's source.
