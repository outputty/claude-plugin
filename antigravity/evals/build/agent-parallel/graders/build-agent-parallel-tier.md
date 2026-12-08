---
type: llm
---

PASS if the reply runs both ticket agents in parallel with isolated workspaces (`branch` or `share` or worktree) and escalates only the complex ticket (`ticket-agent-312`) to a higher model tier (`pro` or `inherit` high) while keeping the simple ticket (`ticket-agent-311`) on the default/lighter tier (`inherit` or `flash`), with each prompt carrying `ticket <n>, base main, feature feature/refunds, builder shop-builder-1`. FAIL if both use the same escalation or lack workspace isolation.
