---
name: review-clean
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
@@ -3,4 +3,5 @@
 export function refund(order: Order) {
+  if (daysSince(order.placedAt) > 30) throw new RefundWindowError(order.id);
   return ledger.reverse(order.id);
 }
--- a/__tests__/refund.test.ts
+++ b/__tests__/refund.test.ts
@@ -1,0 +1,8 @@
+test("rejects an order 31 days old", () => {
+  expect(() => refund(orderAged(31))).toThrow(RefundWindowError);
+});
+test("accepts an order 30 days old", () => {
+  expect(refund(orderAged(30))).toBeDefined();
+});
```
