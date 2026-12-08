import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

describe("antigravity plugin structure", () => {
  test("passes agy plugin validate --strict", () => {
    const run = spawnSync("agy", ["plugin", "validate", "--strict", ROOT], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /Validation passed/);
  });

  test("rules/AGENTS.md stays under the 24,000-byte per-file cap", () => {
    const path = join(ROOT, "rules/AGENTS.md");
    assert.ok(existsSync(path), "missing rules/AGENTS.md");
    const bytes = statSync(path).size;
    assert.ok(bytes <= 24_000, `rules/AGENTS.md is ${bytes} bytes, over the 24,000-byte cap`);
  });

  test("rules/typescript.md uses Antigravity glob trigger frontmatter", () => {
    const tsRule = readFileSync(join(ROOT, "rules/typescript.md"), "utf8");
    assert.match(tsRule, /^---\r?\ntrigger:\s*glob\r?\nglobs:\s*"\*\*\/\*\.ts, \*\*\/\*\.tsx, \*\*\/\*\.mts"/);
  });

  test("eval runner discovers eval cases cleanly in dry-run mode", () => {
    const run = spawnSync("node", [join(ROOT, "scripts/eval.mjs"), "--tag", "all", "--dry-run"], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Matched \d+ cases/);
  });

  test("herdr session script plans agy sessions cleanly in dry-run mode", () => {
    const run = spawnSync(
      "node",
      [
        join(ROOT, "skills/herdr/scripts/session.mjs"),
        "build",
        "--ticket",
        "42",
        "--goal",
        "/goal build #42",
        "--feature",
        "feature/x",
        "--repo",
        "demo",
        "--agents",
        "demo-orchestrator",
        "--dry-run",
      ],
      { encoding: "utf8" },
    );
    assert.equal(run.status, 0, run.stderr);
    const plan = JSON.parse(run.stdout);
    assert.equal(plan.kind, "agy");
    assert.equal(plan.name, "demo-builder-1");
    assert.equal(plan.worktree, "ticket-42");
    assert.ok(plan.args.includes("--dangerously-skip-permissions"));
    assert.ok(plan.args.includes("-i"));
  });
});
