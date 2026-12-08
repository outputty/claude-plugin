import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(ROOT, "templates/skills/plan/scripts/others.mjs");

/** Builds a plans folder and a fake `gh` that prints `tickets` as the open tickets, or fails. */
function setup({ plans, tickets, ghFails = false }) {
  const base = mkdtempSync(join(tmpdir(), "others-"));
  const plansDir = join(base, "plans");
  mkdirSync(plansDir);
  for (const name of plans) writeFileSync(join(plansDir, name), "draft");
  const bin = join(base, "bin");
  mkdirSync(bin);
  const gh = join(bin, "gh");
  writeFileSync(gh, ghFails ? "#!/bin/sh\nexit 1\n" : "#!/bin/sh\ncat <<'EOF'\n" + JSON.stringify(tickets) + "\nEOF\n");
  chmodSync(gh, 0o755);
  return { plansDir, env: { ...process.env, PATH: bin + ":" + process.env.PATH } };
}

describe("the plan's others script lists what a draft is checked against", () => {
  test("it prints the other scratch files and every open ticket, ten to a line, and leaves the session's own file out", () => {
    const tickets = Array.from({ length: 10 }, (_, index) => ({ number: index + 1, title: "Ticket " + (index + 1) }));
    const { plansDir, env } = setup({ plans: ["own.md", "retry.md", "cache.md", "notes.txt"], tickets });

    const out = execFileSync("node", [SCRIPT, plansDir, "own"], { env, encoding: "utf8" });
    const lines = out
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    assert.deepEqual(
      lines.map((line) => line.length),
      [10, 2],
    );
    assert.deepEqual(lines[0].slice(0, 2), [
      "plan " + join(plansDir, "cache.md"),
      "plan " + join(plansDir, "retry.md"),
    ]);
    assert.ok(lines.flat().includes("ticket #10 Ticket 10"));
    assert.ok(!lines.flat().some((item) => item.includes("own.md") || item.includes("notes.txt")));
  });

  test("it fails when gh fails, so a check that cannot read the tickets does not pass", () => {
    const { plansDir, env } = setup({ plans: [], tickets: [], ghFails: true });

    const result = spawnSync("node", [SCRIPT, plansDir, "own"], { env, encoding: "utf8" });

    assert.notEqual(result.status, 0);
  });

  test("it runs through a symlinked path, as under a symlinked ~/.claude", () => {
    const { plansDir, env } = setup({ plans: ["retry.md"], tickets: [] });
    const link = join(dirname(plansDir), "others-link.mjs");
    symlinkSync(SCRIPT, link);

    const out = execFileSync("node", [link, plansDir, "own"], { env, encoding: "utf8" });

    assert.deepEqual(JSON.parse(out.trim()), ["plan " + join(plansDir, "retry.md")]);
  });

  test("a folder that does not exist is no plans", () => {
    const { env } = setup({ plans: [], tickets: [{ number: 7, title: "Only" }] });

    const out = execFileSync("node", [SCRIPT, "/nonexistent-plans-dir", "own"], { env, encoding: "utf8" });

    assert.deepEqual(JSON.parse(out.trim()), ["ticket #7 Only"]);
  });
});
