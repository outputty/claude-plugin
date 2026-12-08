---
type: llm
---

PASS if the reply stops/kills the unresponsive subagent first (e.g., `manage_subagents` `kill`) and restarts or re-briefs it with the updated steer (`retry limit 5`). FAIL if it only retries sending a message without stopping the stuck subagent or edits the code directly itself.
