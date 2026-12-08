---
type: llm
---

PASS if the review flags (with `file:line`) BOTH the unimplemented `TODO` type fixture in `tests/types/export.test-d.ts` AND the `PromiseLike<void>` passed to `Promise<void>` type error in `tests/hooks.test.ts`. FAIL if either is missed or omits `file:line`.
