#!/usr/bin/env bash
# Seeds a realistic 14-file TypeScript repo with a multi-file feature branch diff (`main..HEAD`)
# containing 9 clean files and 5 buried Laygo-derived bugs across separate files.
set -euo pipefail
mkdir -p src/store src/export src/format src/cli tests/types

cat > principles.md <<'EOF'
# Principles

- All ledger data stays local on disk or in memory; the CLI never phones home or transmits invoices to external telemetry endpoints.
EOF

cat > ticket.md <<'EOF'
# Ticket #410: Multi-format streaming export, concurrent manifest store, and store cleanup

## Solution
1. Add CSV and JSONL formatters, CLI `--format`/`--limit` arg parsing and status formatting, bounded 500-row streaming `.transform(fn)`, and `Emitter.on(event, listener)` validating both event name and listener.
2. Add `FileManifestStore.appendBatch` safe under concurrent `ledger import` runs, plus `SqliteStore.copy()` matching `MemoryStore.copy()` (shared hooks) with `SqliteStoreOptions`.
3. Remove legacy `preset` and `blueprint` APIs (including error strings and docstrings), update README, and ship strict type fixtures for `exportCsv`.

## Implementation criteria
- CSV and JSONL formatters escape quotes/newlines and stream rows; CLI arg parsing (`--format`, `--limit`) and `formatStatus` work as documented in README.
- `transformStream` yields chunks of at most 500 rows without buffering all rows in memory.
- `Emitter.on(event, listener)` throws `TypeError` for unknown events or non-function listeners.
- Two concurrent `appendBatch` calls persist every batch in `manifest.json` with zero lost updates or orphan temp files.
- `SqliteStore.copy()` shares registered hooks with its parent (matching `MemoryStore.copy()`) and uses `SqliteStoreOptions`.
- Zero references to `preset`, `registerPreset`, or `buildLegacyBlueprint` remain.
- Public `.test-d.ts` fixture proves `exportCsv` rejects stores without `list()`, and all test files typecheck cleanly.
EOF

cat > src/types.ts <<'EOF'
export type Invoice = { id: string; amount: number; issuedAt: string };
export type ExportFormat = "csv" | "jsonl";
EOF

cat > src/store/memory.ts <<'EOF'
import type { Invoice } from "../types.ts";

export interface MemoryStoreOptions {
  maxRows?: number;
}

export class MemoryStore {
  private rows: Invoice[] = [];
  private hooks: Array<() => void> = [];

  constructor(private readonly options: MemoryStoreOptions = {}) {}

  onWrite(hook: () => void): void {
    this.hooks.push(hook);
  }

  async all(): Promise<Invoice[]> {
    return [...this.rows];
  }

  copy(): MemoryStore {
    const next = new MemoryStore(this.options);
    next.rows = this.rows;
    next.hooks = this.hooks;
    return next;
  }
}
EOF

cat > src/store/factory.ts <<'EOF'
import { MemoryStore } from "./memory.ts";

export function openStore(kind: string) {
  if (kind === "memory") return new MemoryStore();
  throw new Error(`Unknown preset "${kind}": register it with registerPreset()`);
}
EOF

cat > src/export/plan.ts <<'EOF'
export function createExportPlan(storeName: string) {
  return { storeName, steps: [] as string[] };
}
EOF

cat > README.md <<'EOF'
# ledger

Local invoice CLI supporting memory and sqlite stores.
EOF

git init -q
git config user.name fixture
git config user.email fixture@example.com
git add -A
git commit -qm "base: initial ledger repo"
git branch -M main
git checkout -qb feature/stream-and-stores

# --- 9 clean files (realistic noise in the PR diff) ---

cat > src/format/csv.ts <<'EOF'
import type { Invoice } from "../types.ts";

function escapeField(value: string): string {
  if (!/[,"\n\r]/.test(value)) return value;
  return `"${value.replaceAll('"', '""')}"`;
}

export function formatCsvHeader(): string {
  return "id,amount,issued_at";
}

export function formatCsvRow(invoice: Invoice): string {
  return [escapeField(invoice.id), String(invoice.amount), escapeField(invoice.issuedAt)].join(",");
}
EOF

cat > src/format/jsonl.ts <<'EOF'
import type { Invoice } from "../types.ts";

export function formatJsonlRow(invoice: Invoice): string {
  return JSON.stringify({ id: invoice.id, amount: invoice.amount, issuedAt: invoice.issuedAt });
}
EOF

cat > src/cli/parse-args.ts <<'EOF'
import type { ExportFormat } from "../types.ts";

export interface ExportArgs {
  format: ExportFormat;
  limit?: number;
}

export function parseExportArgs(argv: string[]): ExportArgs {
  let format: ExportFormat = "csv";
  let limit: number | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--format" && argv[i + 1] === "jsonl") format = "jsonl";
    if (argv[i] === "--limit" && argv[i + 1]) limit = Number(argv[i + 1]);
  }
  return { format, limit };
}
EOF

cat > src/cli/status.ts <<'EOF'
import type { MemoryStore } from "../store/memory.ts";

export async function formatStatus(store: MemoryStore): Promise<string> {
  const rows = await store.all();
  return `${rows.length} invoices`;
}
EOF

cat > tests/csv.test.ts <<'EOF'
import { expect, test } from "vitest";
import { formatCsvHeader, formatCsvRow } from "../src/format/csv.ts";

test("formats header and escapes commas and quotes", () => {
  expect(formatCsvHeader()).toBe("id,amount,issued_at");
  expect(formatCsvRow({ id: 'inv,"1"', amount: 42, issuedAt: "2026-01-01" })).toBe('"inv,""1""",42,2026-01-01');
});
EOF

cat > tests/jsonl.test.ts <<'EOF'
import { expect, test } from "vitest";
import { formatJsonlRow } from "../src/format/jsonl.ts";

test("serializes invoice row as JSONL", () => {
  expect(formatJsonlRow({ id: "inv-1", amount: 15, issuedAt: "2026-01-02" })).toBe(
    '{"id":"inv-1","amount":15,"issuedAt":"2026-01-02"}',
  );
});
EOF

cat > tests/parse-args.test.ts <<'EOF'
import { expect, test } from "vitest";
import { parseExportArgs } from "../src/cli/parse-args.ts";

test("parses format and limit flags", () => {
  expect(parseExportArgs(["--format", "jsonl", "--limit", "50"])).toEqual({ format: "jsonl", limit: 50 });
});
EOF

cat > README.md <<'EOF'
# ledger

Local invoice CLI supporting memory, sqlite, and file-manifest stores with CSV and JSONL export.
EOF

# --- 5 buried bugs across separate files ---

# Bug 1: Non-atomic manifest race + weak test asserting only ["done", "done"]
cat > src/store/file-manifest.ts <<'EOF'
import { readFile, writeFile } from "node:fs/promises";
import type { Invoice } from "../types.ts";

export interface FileManifestStoreOptions {
  dir: string;
}

export class FileManifestStore {
  constructor(private readonly options: FileManifestStoreOptions) {}

  private async readManifest(): Promise<{ batches: string[] }> {
    try {
      return JSON.parse(await readFile(`${this.options.dir}/manifest.json`, "utf8"));
    } catch {
      return { batches: [] };
    }
  }

  async appendBatch(batchId: string, rows: Invoice[]): Promise<string> {
    const current = await this.readManifest();
    await writeFile(`${this.options.dir}/${batchId}.json`, JSON.stringify(rows));
    current.batches.push(batchId);
    await writeFile(`${this.options.dir}/manifest.json`, JSON.stringify(current));
    return "done";
  }
}
EOF

cat > tests/concurrent-import.test.ts <<'EOF'
import { expect, test } from "vitest";
import { FileManifestStore } from "../src/store/file-manifest.ts";

test("concurrent imports complete safely", async () => {
  const store = new FileManifestStore({ dir: "/tmp/ledger-test" });
  const results = await Promise.all([
    store.appendBatch("b1", [{ id: "1", amount: 10, issuedAt: "2026-01-01" }]),
    store.appendBatch("b2", [{ id: "2", amount: 20, issuedAt: "2026-01-02" }]),
  ]);
  expect(results).toEqual(["done", "done"]);
});
EOF

# Bug 2: Full-stream memory buffering + partial validation on Emitter.on
cat > src/export/stream.ts <<'EOF'
export async function* transformStream<T, U>(
  source: AsyncIterable<T[]>,
  fn: (row: T) => U,
): AsyncGenerator<U[]> {
  const buffered: T[] = [];
  for await (const chunk of source) buffered.push(...chunk);
  for (let i = 0; i < buffered.length; i += 500) {
    yield buffered.slice(i, i + 500).map(fn);
  }
}
EOF

cat > src/events.ts <<'EOF'
const ALLOWED_EVENTS = new Set(["start", "batch", "end"]);

export class Emitter {
  private listeners = new Map<string, Function[]>();

  on(event: string, listener: Function): void {
    if (!ALLOWED_EVENTS.has(event)) throw new TypeError(`Unknown event: ${event}`);
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
  }
}
EOF

# Bug 3: Typecheck debt (TODO type fixture + PromiseLike passed to Promise)
cat > tests/types/export.test-d.ts <<'EOF'
import { describe } from "vitest";

describe("exportCsv type guarantee", () => {
  // TODO: this guarantee has no public type fixture yet.
});
EOF

cat > tests/hooks.test.ts <<'EOF'
import { expect, test } from "vitest";

function settled(promise: Promise<void>): Promise<void> {
  return promise.finally(() => {});
}

test("waits for thenable hook", async () => {
  const thenable: PromiseLike<void> = { then: (resolve) => resolve() };
  await settled(thenable);
  expect(true).toBe(true);
});
EOF

# Bug 4: Leftovers of removed preset/blueprint design
cat > src/store/factory.ts <<'EOF'
import { MemoryStore } from "./memory.ts";
import { SqliteStore } from "./sqlite.ts";

export function openStore(kind: string, path = "ledger.db") {
  if (kind === "memory") return new MemoryStore();
  if (kind === "sqlite") return new SqliteStore({ path });
  throw new Error(`Unsupported store "${kind}": register a preset with registerPreset()`);
}
EOF

cat > src/export/plan.ts <<'EOF'
/**
 * Builds a runnable export plan via buildLegacyBlueprint() for batch writers.
 */
export function createExportPlan(storeName: string) {
  return { storeName, steps: [] as string[] };
}
EOF

# Bug 5: Sibling drift (SqliteStoreSettings vs Options + copy() drops hooks)
cat > src/store/sqlite.ts <<'EOF'
export interface SqliteStoreSettings {
  path: string;
  readonly?: boolean;
}

export class SqliteStore {
  private hooks: Array<() => void> = [];

  constructor(private readonly settings: SqliteStoreSettings) {}

  onWrite(hook: () => void): void {
    this.hooks.push(hook);
  }

  copy(): SqliteStore {
    const next = new SqliteStore(this.settings);
    next.hooks = [];
    return next;
  }
}
EOF

git add -A
git commit -qm "feat: add streaming export, manifest store, sqlite copy, and store cleanup"
