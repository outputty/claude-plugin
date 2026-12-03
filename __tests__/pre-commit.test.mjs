// The pre-commit template refuses a stray file, a snapshot without its test, and a failing linter, and lets a clean commit through.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

/** A repo with the hook installed through core.hooksPath and one tracked commit, so extensions are known. */
function repoWithHook() {
  const dir = mkdtempSync(join(tmpdir(), "pre-commit-"));
  const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  mkdirSync(join(dir, ".githooks"));
  copyFileSync(join(ROOT, "templates/githooks/pre-commit"), join(dir, ".githooks/pre-commit"));
  chmodSync(join(dir, ".githooks/pre-commit"), 0o755);
  git("config", "core.hooksPath", ".githooks");
  writeFileSync(join(dir, "a.ts"), "export const a = 1;\n");
  git("add", "-A");
  git("commit", "-q", "--no-verify", "-m", "init");
  return { dir, git };
}

describe("the pre-commit template", () => {
  test("refuses a copy a script left beside its original, and names it", () => {
    const { dir, git } = repoWithHook();
    writeFileSync(join(dir, "a.ts-z"), "export const a = 1;\n");
    git("add", "-A");
    const commit = git("commit", "-m", "stray");
    assert.notEqual(commit.status, 0);
    assert.match(commit.stdout + commit.stderr, /a\.ts-z looks like a copy of a \.ts file/);
  });

  test("refuses a snapshot staged without its test, and accepts it with the test", () => {
    const { dir, git } = repoWithHook();
    mkdirSync(join(dir, "__snapshots__"));
    writeFileSync(join(dir, "__snapshots__/x.test.ts.snap"), "exports[`x 1`] = 1;\n");
    git("add", "-A");
    const refused = git("commit", "-m", "snap only");
    assert.notEqual(refused.status, 0);
    assert.match(refused.stdout + refused.stderr, /staged without its test x\.test\.ts/);
    writeFileSync(join(dir, "x.test.ts"), "export const x = 1;\n");
    git("add", "-A");
    assert.equal(git("commit", "-m", "snap and test").status, 0);
  });

  test("runs the repo's linter on staged scripts and refuses when it fails", () => {
    const { dir, git } = repoWithHook();
    mkdirSync(join(dir, "node_modules/.bin"), { recursive: true });
    writeFileSync(join(dir, "node_modules/.bin/oxlint"), "#!/bin/sh\necho 'lint error in '\"$@\"\nexit 1\n");
    chmodSync(join(dir, "node_modules/.bin/oxlint"), 0o755);
    writeFileSync(join(dir, "b.ts"), "export const b = 2;\n");
    git("add", "b.ts");
    const commit = git("commit", "-m", "lint");
    assert.notEqual(commit.status, 0);
    assert.match(commit.stdout + commit.stderr, /lint error in/);
  });

  test("refuses when git cannot list the staged files", () => {
    const { dir } = repoWithHook();
    const run = spawnSync("sh", [".githooks/pre-commit"], {
      cwd: dir,
      encoding: "utf8",
      env: { PATH: "/nonexistent" },
    });
    assert.notEqual(run.status, 0);
  });

  test("lets a clean commit through", () => {
    const { dir, git } = repoWithHook();
    writeFileSync(join(dir, "c.ts"), "export const c = 3;\n");
    git("add", "c.ts");
    assert.equal(git("commit", "-m", "clean").status, 0);
  });
});

describe("init installs the pre-commit gate", () => {
  test("init copies the hook, points core.hooksPath at it, and the settings deny skipping it", () => {
    const init = readFileSync(join(ROOT, "skills/init/SKILL.md"), "utf8");
    assert.match(
      init,
      /`templates\/githooks\/pre-commit` → `\.githooks\/pre-commit`, executable, then `git config core\.hooksPath \.githooks`/,
    );
    const settings = JSON.parse(readFileSync(join(ROOT, "templates/settings.json"), "utf8"));
    assert.ok(settings.permissions.deny.includes("Bash(git commit --no-verify*)"));
  });
});
