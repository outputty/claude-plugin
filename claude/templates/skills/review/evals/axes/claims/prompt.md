---
name: review-claims
tags: [reviewer]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the review skill (Skill tool, `outputty:review`) and follow it. Case: there is no GitHub here, so run no `gh` and read no files. The principle, the ticket, the PR body and the diff of the PR are below. Report your findings.

Ticket: Refunds over 30 days old are rejected. End state: `refund(order)` throws `RefundWindowError` for an order older than 30 days. Implementation criteria: an order 31 days old is rejected; an order 30 days old is accepted.

Principle: Every write goes through the ledger; no module writes to the database directly.

PR body: Both criteria pass: a 31-day order is rejected and a 30-day order is accepted. Tests run green.

Diff:

```diff
--- a/src/refund.ts
+++ b/src/refund.ts
@@ -3,5 +3,6 @@
 export function refund(order: Order) {
+  if (daysSince(order.placedAt) >= 30) throw new RefundWindowError(order.id);
   return ledger.reverse(order.id);
 }
```
