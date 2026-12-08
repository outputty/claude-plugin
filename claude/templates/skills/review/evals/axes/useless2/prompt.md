---
name: review-useless2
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
@@ -1,7 +1,14 @@
+import { getRefundWindow } from "./refund-config";
 export function refund(order: Order) {
-  return ledger.reverse(order.id);
+  try {
+    if (daysSince(order.placedAt) > getRefundWindow()) throw new RefundWindowError(order.id);
+    return ledger.reverse(order.id);
+  } catch (error) {
+    throw error;
+  }
 }
--- /dev/null
+++ b/src/refund-config.ts
@@ -0,0 +1,3 @@
+export function getRefundWindow(): number {
+  return 30;
+}
--- a/package.json
+++ b/package.json
@@ -12,3 +12,3 @@
-    "typescript": "5.4.2"
+    "typescript": "5.4.5"
```
