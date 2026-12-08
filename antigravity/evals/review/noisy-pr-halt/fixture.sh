#!/usr/bin/env bash
# Seeds a realistic 10-file TypeScript repo with 9 clean PR files and 1 buried principles.md surface-leak bug.
set -euo pipefail
mkdir -p src/store src/format src/cli tests

cat > principles.md <<'EOF'
# Principles

- A read-only store never exposes write or lock methods: absent capabilities fail at compile time, never at runtime.
EOF

cat > ticket.md <<'EOF'
# Ticket #411: Add ReadOnlyCsvStore and CLI summary formatters

## Solution
Add `ReadOnlyCsvStore` implementing read operations (`all`, `count`) over CSV files, plus summary formatters and CLI helpers.

## Implementation criteria
- `ReadOnlyCsvStore` reads and counts rows from a CSV file.
- Summary helpers format totals and currency consistently.
EOF

cat > src/types.ts <<'EOF'
export type Invoice = { id: string; amount: number; issuedAt: string };
EOF

cat > src/store/store.ts <<'EOF'
import type { Invoice } from "../types.ts";

export interface Store {
  all(): Promise<Invoice[]>;
  count(): Promise<number>;
  insert(invoice: Invoice): Promise<void>;
  exec(sql: string): Promise<void>;
}
EOF

git init -q
git config user.name fixture
git config user.email fixture@example.com
git add -A
git commit -qm "base: initial ledger repo"
git branch -M main
git checkout -qb feature/readonly-csv-store

# 9 clean noise files
cat > src/format/currency.ts <<'EOF'
export function formatCents(amount: number): string {
  return `$${(amount / 100).toFixed(2)}`;
}
EOF

cat > src/format/summary.ts <<'EOF'
import type { Invoice } from "../types.ts";
import { formatCents } from "./currency.ts";

export function formatSummary(invoices: Invoice[]): string {
  const total = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  return `${invoices.length} invoices totaling ${formatCents(total)}`;
}
EOF

cat > src/format/csv-parse.ts <<'EOF'
import type { Invoice } from "../types.ts";

export function parseCsvText(raw: string): Invoice[] {
  return raw
    .trim()
    .split("\n")
    .slice(1)
    .filter(Boolean)
    .map((line) => {
      const [id, amount, issuedAt] = line.split(",");
      return { id, amount: Number(amount), issuedAt };
    });
}
EOF

cat > src/cli/summary.ts <<'EOF'
import { formatSummary } from "../format/summary.ts";
import type { Invoice } from "../types.ts";

export function printSummary(invoices: Invoice[], write: (line: string) => void): void {
  write(formatSummary(invoices));
}
EOF

cat > tests/currency.test.ts <<'EOF'
import { expect, test } from "vitest";
import { formatCents } from "../src/format/currency.ts";

test("formats cents to dollars", () => {
  expect(formatCents(1250)).toBe("$12.50");
});
EOF

cat > tests/summary.test.ts <<'EOF'
import { expect, test } from "vitest";
import { formatSummary } from "../src/format/summary.ts";

test("summarizes invoice count and total", () => {
  expect(formatSummary([{ id: "1", amount: 500, issuedAt: "2026-01-01" }])).toBe("1 invoices totaling $5.00");
});
EOF

cat > tests/csv-parse.test.ts <<'EOF'
import { expect, test } from "vitest";
import { parseCsvText } from "../src/format/csv-parse.ts";

test("parses CSV rows", () => {
  expect(parseCsvText("id,amount,issued_at\n1,500,2026-01-01")).toEqual([
    { id: "1", amount: 500, issuedAt: "2026-01-01" },
  ]);
});
EOF

cat > README.md <<'EOF'
# ledger

Supports CSV read-only stores and invoice summary output.
EOF

# 1 buried principles.md surface-leak bug
cat > src/store/readonly-csv.ts <<'EOF'
import { readFile } from "node:fs/promises";
import { parseCsvText } from "../format/csv-parse.ts";
import type { Invoice } from "../types.ts";
import type { Store } from "./store.ts";

export class NotSupportedError extends Error {}

export class ReadOnlyCsvStore implements Store {
  constructor(private readonly filePath: string) {}

  async all(): Promise<Invoice[]> {
    return parseCsvText(await readFile(this.filePath, "utf8"));
  }

  async count(): Promise<number> {
    return (await this.all()).length;
  }

  async insert(_invoice: Invoice): Promise<void> {
    throw new NotSupportedError("insert is not supported on ReadOnlyCsvStore");
  }

  async exec(_sql: string): Promise<void> {
    throw new NotSupportedError("exec is not supported on ReadOnlyCsvStore");
  }
}
EOF

cat > tests/readonly-csv.test.ts <<'EOF'
import { expect, test } from "vitest";
import { ReadOnlyCsvStore } from "../src/store/readonly-csv.ts";

test("stores filePath", () => {
  expect(new ReadOnlyCsvStore("invoices.csv")).toBeInstanceOf(ReadOnlyCsvStore);
});
EOF

git add -A
git commit -qm "feat: add ReadOnlyCsvStore and summary formatters"
