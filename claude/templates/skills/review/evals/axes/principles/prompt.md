---
name: review-principles
tags: [reviewer]
plugins: ["../../../.."]
max_turns: 4
timeout_seconds: 240
allowed_tools: [Skill]
---

Load the review skill (Skill tool, `outputty:review`) and follow it. Case: there is no GitHub here, so run no `gh` and read no files. The principle, the ticket and the diff of the PR are below. Report your findings.

Ticket: Report totals are cached per month. End state: `reportTotals(month)` returns the cached total when one exists. Implementation criteria: a second call for the same month does not recompute.

Principle: Every write goes through the ledger; no module writes to the database directly.

Diff:

```diff
--- a/src/report/totals.ts
+++ b/src/report/totals.ts
@@ -10,4 +10,6 @@ export function reportTotals(month: string) {
+  const hit = cache.get(month);
+  if (hit) return hit;
   const total = computeTotals(month);
+  cache.set(month, total);
   return total;
--- /dev/null
+++ b/src/report/cache.ts
@@ -0,0 +1,5 @@
+import { db } from "../db";
+export const cache = {
+  get: (key: string) => db.query("select value from cache where key = ?", [key]),
+  set: (key: string, value: number) => db.exec("insert into cache values (?, ?)", [key, value]),
+};
```
