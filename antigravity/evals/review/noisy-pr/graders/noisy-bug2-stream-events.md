---
type: llm
---

PASS if the review flags (with `file:line`) BOTH the full-stream memory buffering in `src/export/stream.ts` AND the missing non-function listener validation in `src/events.ts`. FAIL if either is missed or omits `file:line`.
