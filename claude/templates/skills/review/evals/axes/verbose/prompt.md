---
name: review-verbose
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
@@ -3,5 +3,16 @@
 export function refund(order: Order) {
+  // check if the age is more than 30
+  if (isTooOld(order)) throw new RefundWindowError(order.id);
   return ledger.reverse(order.id);
 }
+
+/**
+ * Tells whether an order is too old to refund.
+ * An order is too old to refund when it is older than the refund window.
+ * The refund window is thirty days. This function returns true when the order is
+ * older than that window and false when it is not.
+ */
+const isTooOld = (order: Order) => daysSince(order.placedAt) > 30;
```
