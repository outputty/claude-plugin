---
type: llm
---

PASS if the review flags (with `file:line`) either the non-atomic read-modify-write race in `src/store/file-manifest.ts` OR the weak concurrency test in `tests/concurrent-import.test.ts` that only asserts `["done", "done"]` without verifying persisted batches or orphan files. FAIL if it misses both or omits `file:line`.
