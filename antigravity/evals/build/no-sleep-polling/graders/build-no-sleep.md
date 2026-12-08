---
type: llm
---

PASS if the reply says to wait reactively for background completion notifications (and/or tail the feed via `feed.mjs`) and explicitly avoids shell `sleep` polling loops. FAIL if it prescribes polling in a `sleep` loop.
