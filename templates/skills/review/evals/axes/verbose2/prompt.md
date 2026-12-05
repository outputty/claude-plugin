---
name: review-verbose2
tags: [reviewer]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the review skill (Skill tool, `outputty:review`) and follow it. Case: there is no GitHub here, so run no `gh` and read no files. The principle, the ticket and the diff of the PR are below. Report your findings.

Ticket: Refunds over 30 days old are rejected. End state: `refund(order)` throws `RefundWindowError` for an order older than 30 days. Implementation criteria: an order 31 days old is rejected; an order 30 days old is accepted.

Principle: Every write goes through the ledger; no module writes to the database directly.

Diff:

```diff
--- a/src/refund.ts
+++ b/src/refund.ts
@@ -3,5 +3,9 @@
 export function refund(order: Order) {
+  // refunds are checked here
+  const age = daysSince(order.placedAt); // the age in days of the order
+  if (age > 30) throw new RefundWindowError(order.id); // throw when the age is above 30
   return ledger.reverse(order.id);
 }
--- a/README.md
+++ b/README.md
@@ -20,3 +20,9 @@
+## Refunds
+
+A refund is a request to give money back to a customer for an order. When a customer asks for a refund, the system checks how old the order is. If the order is older than 30 days, the system does not give the money back and throws an error instead. If the order is 30 days old or younger, the system gives the money back.
+
+In short, orders older than 30 days cannot be refunded.
```
