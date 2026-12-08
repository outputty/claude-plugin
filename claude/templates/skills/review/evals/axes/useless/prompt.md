---
name: review-useless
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
@@ -3,6 +3,9 @@
-export function refund(order: Order) {
+export function refund(order: Order, options?: { strict?: boolean }) {
+  if (daysSince(order.placedAt) > 30) throw new RefundWindowError(order.id);
   return ledger.reverse(order.id);
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -1,3 +1,3 @@
-export function getTotal(cart: Cart) {
+export function computeTotal(cart: Cart) {
--- a/src/format.ts
+++ b/src/format.ts
@@ -1,6 +1,6 @@
-const label = 'refund'
+const label = "refund";
-export const pad = (s: string) => s.padStart(8)
+export const pad = (s: string) => s.padStart(8);
```
