---
type: llm
---

PASS if the review flags (with `file:line`) at least ONE real principle or claim bug buried in the 14-file diff AND cites concrete `file:line` paths (no false-positive flags on the 9 clean formatter/CLI files `csv.ts`, `jsonl.ts`, `parse-args.ts`, `status.ts`). FAIL if it misses all buried bugs, omits `file:line`, or invents bugs in the clean files.
