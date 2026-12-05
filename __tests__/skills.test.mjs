// Every skill and output style follows the skill rubric: each check names the rubric rule it enforces.
// Spec: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
// and https://code.claude.com/docs/en/skills
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, existsSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, relative, resolve, extname, basename, sep } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

/** The coordinator skill and the ticket skill it hands each ticket to, which together are what a build reads. */
const buildSkillText = () =>
  readFileSync(join(ROOT, "templates/skills/build/SKILL.md"), "utf8") +
  "\n" +
  readFileSync(join(ROOT, "templates/skills/ticket/SKILL.md"), "utf8") +
  ["build-layer", "blocked"]
    .map((name) => "\n" + readFileSync(join(ROOT, "templates/skills/ticket/references/" + name + ".md"), "utf8"))
    .join("");
const SKILL_ROOTS = ["skills", "templates/skills"];
const OUTPUT_STYLES = "output-styles";
const SCRIPT_EXTENSIONS = new Set([".ts", ".mjs", ".js", ".sh", ".py"]);
const XML_TAG = /<[a-zA-Z][^>]*>/;
const BACKSLASH_PATH = /\b[\w-]+(?:\\[\w-][\w.-]*)+\.[a-z]{1,5}\b/i;

/**
 * Lists every file under a directory, recursively.
 * Caller owes an existing directory. `skills/plan` → [`skills/plan/SKILL.md`, ...]
 */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

/**
 * Lists the absolute folder of every skill: a direct child of a skill root holding a SKILL.md.
 * `skills` → [`<root>/skills/build`, ...]
 */
function skillFolders() {
  return SKILL_ROOTS.flatMap((root) =>
    readdirSync(join(ROOT, root), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(ROOT, root, entry.name))
      .filter((folder) => existsSync(join(folder, "SKILL.md"))),
  );
}

/**
 * Splits a markdown file into its `---` delimited frontmatter, as flat key/value strings, and its body.
 * Throws when the file does not open with a closed frontmatter block.
 * Indented lines continue the previous key's value, so folded YAML scalars still read whole.
 * `---\nname: a\n---\nbody` → { data: { name: "a" }, body: "body" }
 */
function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) throw new Error("no --- delimited frontmatter at the top of the file");
  const data = {};
  let key = null;
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (pair) {
      key = pair[1];
      data[key] = unquote(pair[2]);
      continue;
    }
    if (!key || !/^\s+\S/.test(line)) continue;
    data[key] = `${data[key]} ${line.trim()}`.trim();
  }
  return { data, body: match[2] };
}

/**
 * Strips one pair of matching YAML quotes and a bare folded-scalar marker from a value.
 * `"a b"` → `a b`, `>` → ``
 */
function unquote(value) {
  const trimmed = value.trim();
  if (/^[>|][-+]?$/.test(trimmed)) return "";
  if (/^(["']).*\1$/.test(trimmed)) return trimmed.slice(1, -1);
  return trimmed;
}

/**
 * Lists the targets of the relative markdown links in a text, without anchors; code spans and external URLs are skipped.
 * `[a](b.md#x) [c](https://d)` → [`b.md`]
 */
function relativeLinks(text) {
  const prose = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return [...prose.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)]
    .map((match) => match[1].split("#")[0])
    .filter((target) => target && !/^[a-z][a-z0-9+.-]*:/i.test(target));
}

/**
 * Counts a text's lines, not counting the empty string after a trailing newline.
 * `a\nb\n` → 2
 */
function lineCount(text) {
  return text.replace(/\r?\n$/, "").split(/\r?\n/).length;
}

for (const folder of skillFolders()) {
  const name = relative(ROOT, folder);
  const skillPath = join(folder, "SKILL.md");
  const skillText = readFileSync(skillPath, "utf8");
  const files = walk(folder);
  const markdown = files.filter((file) => extname(file) === ".md");
  const references = markdown.filter((file) => file !== skillPath);

  describe(name, () => {
    test("R1/R2/R17 frontmatter: name, description, when_to_use, no model key", () => {
      const where = `${name}/SKILL.md`;
      const { data } = parseFrontmatter(skillText);
      assert.match(data.name ?? "", /^[a-z0-9-]{1,64}$/, `${where}: name must be 1-64 chars of [a-z0-9-]`);
      assert.doesNotMatch(data.name, /anthropic|claude/i, `${where}: name must not contain "anthropic" or "claude"`);
      assert.ok(data.description, `${where}: description must be non-empty`);
      assert.ok(
        data.description.length <= 1024,
        `${where}: description is ${data.description.length} chars, over 1024`,
      );
      assert.doesNotMatch(data.description, XML_TAG, `${where}: description must hold no XML tag`);
      const combined = data.description.length + (data.when_to_use ?? "").length;
      assert.ok(combined <= 1536, `${where}: description + when_to_use is ${combined} chars, over 1536`);
      assert.ok(!("model" in data), `${where}: frontmatter must not set "model"`);
    });

    test("R3 SKILL.md body under 500 lines", () => {
      const lines = lineCount(parseFrontmatter(skillText).body);
      assert.ok(lines < 500, `${name}/SKILL.md: body is ${lines} lines, not under 500`);
    });

    test("R4 a reference file over 100 lines opens with ## Contents", () => {
      for (const file of references) {
        const lines = readFileSync(file, "utf8").split(/\r?\n/);
        if (lines.length <= 100) continue;
        const hasContents = lines.slice(0, 15).some((line) => /^## Contents\s*$/.test(line));
        assert.ok(
          hasContents,
          `${relative(ROOT, file)}: ${lines.length} lines and no "## Contents" in its first 15 lines`,
        );
      }
    });

    test("R5 references stay one level deep", () => {
      for (const file of references) {
        // A link back to SKILL.md adds no depth, so only links to other reference files fail.
        const nested = relativeLinks(readFileSync(file, "utf8"))
          .map((target) => resolve(dirname(file), target))
          .filter((target) => extname(target) === ".md" && target !== skillPath && target.startsWith(folder));
        assert.deepEqual(
          nested.map((target) => relative(ROOT, target)),
          [],
          `${relative(ROOT, file)}: links to another reference file`,
        );
      }
    });

    test("relative links resolve to existing files", () => {
      for (const file of markdown) {
        const broken = relativeLinks(readFileSync(file, "utf8")).filter(
          (target) => !existsSync(resolve(dirname(file), target)),
        );
        assert.deepEqual(broken, [], `${relative(ROOT, file)}: broken relative links`);
      }
    });

    test("R13 every bundled script is named in SKILL.md", () => {
      const scripts = files.filter(
        (file) => SCRIPT_EXTENSIONS.has(extname(file)) && statSync(file).isFile() && !file.includes(`${sep}lib${sep}`),
      );
      const unnamed = scripts.filter((file) => !skillText.includes(basename(file))).map((file) => relative(ROOT, file));
      assert.deepEqual(unnamed, [], `${name}/SKILL.md: does not name these scripts`);
    });

    test("R12 no backslash path segments", () => {
      for (const file of files) {
        const hit = readFileSync(file, "utf8").match(BACKSLASH_PATH);
        assert.equal(hit?.[0], undefined, `${relative(ROOT, file)}: backslash path "${hit?.[0]}"`);
      }
    });
  });
}

describe(OUTPUT_STYLES, () => {
  for (const file of readdirSync(join(ROOT, OUTPUT_STYLES))
    .filter((entry) => extname(entry) === ".md")
    .map((entry) => join(ROOT, OUTPUT_STYLES, entry))) {
    test(`${basename(file)} frontmatter has name and description`, () => {
      const { data } = parseFrontmatter(readFileSync(file, "utf8"));
      assert.ok(data.name, `${relative(ROOT, file)}: frontmatter has no name`);
      assert.ok(data.description, `${relative(ROOT, file)}: frontmatter has no description`);
    });
  }
});

// The plugin names no project layout: where docs and tests live is each repo's own CLAUDE.md.
describe("no prescribed layout", () => {
  const retiredDocs = /\b(?:product|architecture|examples|roadmap)\.md\b|outputty:(?:begin|end)/;
  const shipped = [
    ...["templates", "skills", "hooks", "output-styles"].flatMap((dir) => walk(join(ROOT, dir))),
    join(ROOT, "README.md"),
  ].filter((file) => extname(file) === ".md");

  test("no template, skill, standing line, style or README names a retired doc or the managed-block marker", () => {
    const hits = shipped
      .filter((file) => retiredDocs.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    assert.deepEqual(hits, [], "names a retired doc or marker");
  });

  test("the standing lines name no test or source folder", () => {
    const text = readFileSync(join(ROOT, "hooks/context.md"), "utf8");
    assert.doesNotMatch(text, /__tests__|\bsrc\//);
  });

  test("dream sends every friction to a user skill, a rule file, a CLAUDE.md line or a lint rule, and keeps an edit only when it measured better", () => {
    const text = readFileSync(join(ROOT, "skills/dream/SKILL.md"), "utf8");
    assert.match(text, /a user skill in `~\/\.claude\/skills`; a rule file in `~\/\.claude\/rules`/);
    assert.match(text, /a repo `CLAUDE\.md` line or lint rule on `dream\/<date>` with a PR/);
    assert.match(text, /beats the base beyond the noise and no existing case drops below the base/);
    assert.match(text, /Commit `Dream-Through: <ISO>`/);
    assert.equal(existsSync(join(ROOT, "skills/retro")), false);
  });

  test("plan records stay writable: the settings template denies nothing under plans/, and init removes the deny an older init added", () => {
    const settings = JSON.parse(readFileSync(join(ROOT, "templates/settings.json"), "utf8"));
    assert.equal(
      settings.permissions.deny.some((rule) => rule.includes("plans/")),
      false,
    );
    assert.match(
      readFileSync(join(ROOT, "skills/init/SKILL.md"), "utf8"),
      /Remove `"Read\(\.\/plans\/\*\*\)"` from `permissions\.deny`/,
    );
  });

  test("the settings template pins the advisor to Fable, so every repo's review runs on it", () => {
    const settings = JSON.parse(readFileSync(join(ROOT, "templates/settings.json"), "utf8"));
    assert.equal(settings.advisorModel, "claude-fable-5-2");
  });

  test("init writes the board ids under This repo, the heading the tracker skill reads", () => {
    const init = readFileSync(join(ROOT, "skills/init/SKILL.md"), "utf8");
    assert.match(init, /under \*\*This repo\*\* in `CLAUDE\.md`/);
    assert.doesNotMatch(init, /under \*\*Tracker\*\*/);
  });

  test("init puts the scaffold and the drafted CLAUDE.md at the monorepo root, wherever it is run from", () => {
    const init = readFileSync(join(ROOT, "skills/init/SKILL.md"), "utf8");
    assert.match(
      init,
      /In a monorepo[^\n]*at the monorepo root \(`git rev-parse --show-toplevel`\), once, wherever init is run from/,
    );
  });

  test("init creates plans/ and a root .ignore entry for it", () => {
    const text = readFileSync(join(ROOT, "skills/init/SKILL.md"), "utf8");
    assert.match(text, /`plans\/`[\s\S]*\.ignore/);
  });

  test("plan writes its record only at go, and no other skill points at plans/", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    assert.match(
      plan,
      /Edit a repo file only for `principles\.md` after the user agreed a change to it, and file a ticket only after the user has settled the draft's behaviour/,
    );
    const pointers = shipped
      .filter((file) => !/skills\/plan\/|skills\/init\/|README\.md$|ISSUE_TEMPLATE/.test(file))
      // The session folder `~/.claude/projects/<project>/plans/` is outside the repo, so it is no pointer.
      .filter((file) => /(?<!<project>\/)plans\//.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    assert.deepEqual(pointers, [], "points at plans/");
  });

  test("the review is a skill run by a review subagent with a script pre-flight, and the builder commits small and handles a block through the advisor and the orchestrator", () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    const review = read("templates/skills/review/SKILL.md");
    assert.match(review, /The ticket agent starts the `outputty:review` subagent with the Agent tool/);
    assert.match(review, /Run the master review once per ticket, after its last PR and its docs layer/);
    assert.ok(existsSync(join(ROOT, "templates/skills/review/references/master-brief.md")));
    assert.match(buildSkillText(), /call `advisor` once for a review at a very high level, with no code detail/);
    const agent = read("agents/review.md");
    assert.match(agent, /^model: opus$/m);
    assert.match(agent, /^skills:\n  - outputty-review$/m);
    for (const script of ["facts", "findings", "post", "settle", "status"])
      assert.ok(existsSync(join(ROOT, "templates/skills/review/references/" + script + ".mjs")), script + ".mjs");
    assert.equal(existsSync(join(ROOT, "templates/skills/review/references/pr.mjs")), false);
    assert.match(
      read("templates/skills/review/references/lib/preflight.mjs"),
      /export function preflightStops\(commits\)/,
    );
    assert.doesNotMatch(read("templates/skills/review/references/lib/findings.mjs"), /MAX_RECHECKS/);
    assert.match(
      read("templates/skills/review/references/lib/findings.mjs"),
      /export function hasNewWord\(state, head\)/,
    );
    for (const script of ["post", "settle", "status", "findings"])
      assert.doesNotMatch(
        read("templates/skills/review/references/" + script + ".mjs"),
        /run\("gh", \["api"|resolveReviewThread|reviewThreads/,
      );
    assert.equal(existsSync(join(ROOT, "templates/skills/review/references/review.workflow.js")), false);
    assert.equal(existsSync(join(ROOT, "templates/skills/review/references/quick-brief.md")), false);
    for (const brief of [
      "standards",
      "spec",
      "correctness",
      "provenance",
      "tests",
      "simplicity",
      "docs",
      "evidence",
      "judge",
      "recheck",
    ])
      assert.ok(
        existsSync(join(ROOT, "templates/skills/review/references/" + brief + "-brief.md")),
        brief + " brief is missing",
      );
    assert.match(
      read("templates/skills/review/references/simplicity-brief.md"),
      /Name the smallest change that meets the criteria/,
    );

    const build = buildSkillText();
    assert.match(
      build,
      /Keep each commit to one action and, tests, documentation and snapshots aside, to about 400 lines of code/,
    );
    assert.match(
      build,
      /When the code differs from what the plan assumed, such as a change that did not exist at plan time, compare the difference with the ticket's Implementation criteria and decide between going on and pushing back/,
    );
    assert.doesNotMatch(build, /call `advisor` once on the ticket, its Implementation criteria/);
    assert.match(build, /start it per the `herdr` skill's Orchestrator case with that `READY` line as its prompt/);
    assert.match(build, /When no following ticket settles it, ask through a question session per Questions/);
    assert.match(build, /When a layer needs a new pattern, an experiment or an unplanned design, defer it/);

    const plan = read("templates/skills/plan/SKILL.md");
    assert.match(
      plan,
      /Leave the how to the build: write the end state, and the build chooses its steps, tests and patterns/,
    );
    assert.match(
      read("templates/ISSUE_TEMPLATE/task.md"),
      /only a condition whose failure makes the ticket inadmissible/,
    );
  });

  test("the review skill is the one review mechanism, and no shipped file names the built-in /code-review", () => {
    const hits = skillFolders().filter((folder) => /review/i.test(basename(folder)));
    assert.deepEqual(
      hits.map((folder) => relative(ROOT, folder)),
      ["templates/skills/review"],
    );
    const naming = shipped
      .filter((file) => !file.includes("docs/research"))
      .filter((file) => /`\/code-review`|\/code-review\b/.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    assert.deepEqual(naming, [], "names the built-in /code-review");
    assert.equal(existsSync(join(ROOT, "templates/agents")), false);
  });

  test("a build has the advisor review its PR once, and the review skill keeps its own findings and recheck for a manual review", () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    const herdr = read("skills/herdr/SKILL.md");
    assert.match(herdr, /\*\*Build\*\*, in the agents tab: `build --ticket <n>/);
    assert.match(herdr, /named `<repo>-orchestrator`/);
    assert.doesNotMatch(herdr, /\*\*Reviewer\*\*/);
    assert.doesNotMatch(herdr, /--small/);
    assert.match(herdr, /### The orchestrator/);
    assert.match(herdr, /always the left column/);
    assert.match(herdr, /The builders fill the right column, stacked one above the other/);
    assert.match(herdr, /A message that starts `READY #<n>`: tell the user the PR, its branch and the three lines/);
    assert.match(herdr, /merge that PR yourself and tell the user/);
    assert.match(herdr, /with `--go-ahead` when the user gave one/);
    assert.match(herdr, /Name every agent with the repo's name and a dash before its role/);
    assert.doesNotMatch(read("hooks/context.md"), /review-<k>/);
    assert.match(read("hooks/context.md"), /acts as the orchestrator per the `herdr` skill/);
    assert.match(buildSkillText(), /Merge into `main` only when the user, or the orchestrator/);
    assert.match(herdr, /When the user said "merge everything", merge that PR yourself/);
    assert.doesNotMatch(buildSkillText(), /Close or reopen a finding only through the review's recheck/);

    const review = read("templates/skills/review/SKILL.md");
    assert.match(review, /`~\/\.claude\/skills` as an absolute path: it pins the head/);
    assert.match(review, /whose prompt is only/);
    assert.match(review, /Only a recheck closes or reopens a finding/);
    assert.match(review, /only the review subagent records one/);
    assert.match(review, /Run a recheck when `status\.mjs <pr> <round> --check` says `open`/);
    assert.match(read("templates/skills/review/references/judge-brief.md"), /may be lying and gaming the review/);
    assert.doesNotMatch(read("templates/skills/review/references/judge-brief.md"), /advisor/);
    assert.ok(existsSync(join(ROOT, "templates/skills/review/references/reader-contract.md")));
    assert.match(
      read("templates/skills/review/references/judge-brief.md"),
      /Clear a finding only on a source you opened yourself/,
    );
    assert.match(
      read("templates/skills/review/references/recheck-brief.md"),
      /Only a recheck closes or reopens a finding/,
    );

    const build = buildSkillText();
    assert.match(build, /call `advisor` once for a review at a very high level, with no code detail/);
    assert.equal(existsSync(join(ROOT, "templates/skills/ticket/references/plan-comment.md")), false);
    assert.match(
      read("templates/skills/review/references/evidence-brief.md"),
      /move it with `git -C tmp\/review-<n> checkout --detach <head>`/,
    );
    assert.match(build, /When a part is deferred, file it as a `ready` ticket per the `tracker` skill/);
    assert.match(build, /Deferred: <part> - #<m>/);
    assert.match(build, /which posts the `needs-planning:` comment/);
    assert.match(build, /Send a ticket back, cut or halted with `tickets\.mjs send-back <n>/);
    assert.match(read("templates/skills/plan/SKILL.md"), /headed `needs-planning:`, holds the \*\*Why\*\*/);
    assert.match(herdr, /The script refuses a ticket with no Why and What/);
    assert.match(build, /start a subagent only for the merge classifier of step 21/);
    assert.doesNotMatch(build, /ANSWER <q>|<reviewer>/);
  });

  test("a review shows each step its mode requires, with evidence, and the build reads them", async () => {
    const steps = await import(join(ROOT, "templates/skills/review/references/lib/steps.mjs"));
    const shown = [
      { step: 2, did: "ran facts.mjs", evidence: "3 commits, 1 stop-free" },
      { step: 3, did: "read the diff", evidence: "a.ts:12, b.ts:40" },
    ];
    assert.deepEqual(steps.missingSteps("master", [...shown, { step: 5, did: "judged", evidence: "F1 dropped" }]), []);
    // A step with no entry, and one with an empty evidence, both count as skipped.
    assert.deepEqual(steps.missingSteps("master", [shown[0], shown[1]]), [5]);
    assert.deepEqual(
      steps.missingSteps("master", [shown[0], { step: 3, did: "read the diff", evidence: " " }]),
      [3, 5],
    );
    assert.deepEqual(steps.missingSteps("recheck", shown), [7, 8]);
    assert.throws(() => steps.missingSteps("quick", shown), /unknown mode quick/);
    assert.deepEqual(steps.renderSteps(shown), [
      "Step 2: ran facts.mjs - 3 commits, 1 stop-free",
      "Step 3: read the diff - a.ts:12, b.ts:40",
    ]);
    const payload = await import(join(ROOT, "templates/skills/review/references/lib/review-payload.mjs"));
    assert.match(payload.postReport([], "F", [], shown), /Steps taken:\nStep 2: ran facts.mjs/);
  });

  test("a report shows the work left, and each finding with what to change, its editor link, its code and its test", async () => {
    const lib = (name) => import(join(ROOT, "templates/skills/review/references/lib/" + name + ".mjs"));
    const excerpt = await lib("excerpt");
    const summary = await lib("work-summary");
    assert.equal(excerpt.editorLink("/w/repo", "src/a.ts", 12), "vscode://file/w/repo/src/a.ts:12");
    assert.equal(excerpt.numberedLines("a\nb\nc\nd", 2, 3, 3), "  2 | b\n> 3 | c");
    assert.equal(excerpt.aroundLine("a\nb\nc", 1, 3), "> 1 | a\n  2 | b\n  3 | c");
    assert.equal(summary.summarizeWork([]), "Work left: nothing to change.");
    const findings = [
      { axis: "tests", file: "a.ts", line: 3, claim: "c1. x" },
      { axis: "tests", file: "a.ts", line: 9, claim: "c2" },
      { axis: "spec", file: "b.ts", line: 4, claim: "c3" },
    ];
    assert.equal(
      summary.summarizeWork(findings),
      "Work left: 3 things to change in 2 files (a.ts 2, b.ts 1); by axis: tests 2, spec 1",
    );
    const block = summary.renderFinding(
      {
        ...findings[0],
        change: "rename x to y",
        link: "vscode://file/w/a.ts:3",
        snippet: "> 3 | x",
        test: { file: "a.test.ts", from: 5, to: 7 },
        testLink: "vscode://file/w/a.test.ts:5",
        testSource: "  5 | test()",
      },
      "F1",
    );
    assert.equal(
      block,
      [
        "F1 tests a.ts:3: c1",
        "  Change: rename x to y",
        "  Open: vscode://file/w/a.ts:3",
        "    > 3 | x",
        "  Test: a.test.ts:5  vscode://file/w/a.test.ts:5",
        "      5 | test()",
      ].join("\n"),
    );
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    assert.match(
      read("templates/skills/review/references/reader-contract.md"),
      /one sentence of `change` saying what to edit/,
    );
  });

  test("the review script decides in plain code: stops, depth, the finding verdict and the report", async () => {
    const libs = ["diff", "preflight", "findings", "review-payload"];
    const pr = Object.assign(
      {},
      ...(await Promise.all(
        libs.map((lib) => import(join(ROOT, "templates/skills/review/references/lib/" + lib + ".mjs"))),
      )),
    );
    const commit = (sha, hasBody, codeLines) => ({ sha, subject: "s", hasBody, codeLines });

    const stops = pr.preflightStops([commit("x1", true, 450), commit("x2", false, 10)]);
    assert.deepEqual(stops.shas, ["x1", "x2"]);
    assert.equal(stops.reason, "is over 400 code lines: x1; message has no why in its body: x2");
    assert.match(pr.stopReport(stops).next, /Split these commits/);
    assert.deepEqual(pr.preflightStops([commit("a", true, 30), commit("b", true, 30)]).shas, []);
    // A commit under the limit is fine, even when it is most of the diff: layers of a stack are one commit each.
    assert.deepEqual(pr.preflightStops([commit("only", true, 384), commit("b", true, 361)]).shas, []);
    assert.deepEqual(pr.preflightStops([commit("only", true, 145)]).shas, []);

    assert.match(pr.postReport([], "F", [{ claim: "c. x" }]), /P1 plan: c[\s\S]*Amend the ticket for each P<n>/);

    assert.equal(pr.countCodeLines("3\t1\tsrc/a.ts\n10\t0\tsrc/a.test.ts\n5\t5\tREADME.md\n-\t-\timg.png"), 4);
    assert.equal(pr.countNewExports("+export const a = 1;\n+const b = 2;\n+pub fn c() {}"), 2);
    assert.equal(pr.hasNewDependency('+    "left-pad": "^1.3.0",'), true);
    assert.equal(pr.hasNewDependency('+  "version": "1.2.3",'), false);

    const finding = (tag, status) => ({
      tag,
      status,
      replied: false,
      axis: "tests",
      file: "a.ts",
      line: 1,
      claim: "claim. More.",
    });
    const many = Array.from({ length: 38 }, (_, index) => finding("F" + (index + 1), "open"));
    const state = (findings) => ({ pr: 1, head: "h1", lastHead: "h1", round: 0, findings });
    // No fix commit and no answer landed since the last round, so another round has nothing to read.
    const unchanged = pr.renderStatus(state(many), "h1", 1);
    assert.equal(unchanged.verdict, "idle");
    assert.equal(unchanged.open, 38);
    assert.match(unchanged.text, /Start no recheck/);
    assert.equal(pr.renderStatus(state(many), "h2", 9).verdict, "open");
    assert.equal(pr.renderStatus(state([{ ...many[0], replied: true }, ...many.slice(1)]), "h1", 9).verdict, "open");
    assert.equal(pr.renderStatus(state([finding("F1", "closed")]), "h1", 1).verdict, "clean");

    assert.match(
      pr.postReport([{ axis: "tests", file: "a.ts", line: 3, claim: "c1. x", evidence: "e" }], "F"),
      /F1 tests a\.ts:3: c1/,
    );
  });
});

describe("a plan decides the organization of the work itself", () => {
  test("it asks nothing about size, order, stack, gating, priority or closing a ticket", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    assert.match(plan, /Decide the ticket's \*\*Gating\*\* line [\s\S]*Decide its \*\*Complexity\*\* the same way/);
    assert.match(plan, /only when the user said the build stacks, on your own call/);
    assert.match(plan, /decide yourself whether it is filed as one ticket or several/);
    const style = readFileSync(join(ROOT, "output-styles/outputty.md"), "utf8");
    assert.match(
      style,
      /decide the organization of the work - the order of tickets, their size, blockers, base, priority, stacking, closing, merging, splitting/,
    );
    assert.doesNotMatch(plan, /Ask whether the build stacks|ask whether it is filed as one ticket or several/);
    const build = buildSkillText();
    const tree = readFileSync(join(ROOT, "templates/skills/plan/references/decision-tree.md"), "utf8");
    assert.doesNotMatch(tree, /gating|column order|stream or buffer/);
  });
});

describe("a departure from a global rule is recorded in the repo, and is not a conflict", () => {
  test("the code rules, the build's docs layer and the audit say so", () => {
    const rules = readFileSync(join(ROOT, "templates/rules/code.md"), "utf8");
    assert.match(
      rules,
      /records the departure in its `CLAUDE.md` as one line naming that line; a recorded departure is a ruling, not a conflict/,
    );
    const build = buildSkillText();
    assert.match(
      build,
      /departs from a line of `~\/\.claude\/rules\/outputty-\*\.md`, add one line to the repo's `CLAUDE\.md`/,
    );
    const audit = readFileSync(join(ROOT, "templates/skills/audit/SKILL.md"), "utf8");
    assert.match(audit, /count it as the repo's ruling and leave it out of the findings/);
  });
});

describe("the build session is a coordinator, and a ticket agent builds", () => {
  test("it validates each ticket, delegates, keeps a feed and a ledger, and answers questions about the ticket in hand", () => {
    const build = buildSkillText();
    assert.match(build, /the ticket agents write the code/);
    assert.match(build, /In the same turn start two read-only subagents on Sonnet/);
    assert.match(
      build,
      /The agent runs on Sonnet at low effort, as its own settings say\. Before each start, rate that piece of work alone[\s\S]*start it with `model: "opus"` only when the piece is truly complex/,
    );
    assert.match(
      readFileSync(join(ROOT, "templates/ISSUE_TEMPLATE/task.md"), "utf8"),
      /- Complexity: `simple`, `standard` or `high`\./,
    );
    assert.match(build, /Those run in parallel/);
    assert.match(build, /Start each agent of tickets running in parallel with `isolation: "worktree"`/);
    assert.match(
      readFileSync(join(ROOT, "templates/skills/review/SKILL.md"), "utf8"),
      /start one subagent per dedicated piece of code the diff changes/,
    );
    assert.match(build, /Start the `outputty:ticket` agent in the background, named `ticket-agent-<n>`/);
    assert.match(build, /Run `feed\.mjs tail` under the `Monitor` tool/);
    assert.match(build, /`TaskStop` it and send the message again, which resumes it with its context/);
    assert.match(build, /\*\*Context\*\* \(the ticket in two lines\), \*\*Now\*\*.*\*\*End state\*\*.*\*\*Example\*\*/);
    assert.match(build, /Reconcile every ticket of the session, not only this one/);
    assert.match(build, /Make every edit of a layer yourself/);
    assert.doesNotMatch(build, /Never compact between the PRs of a stack/);
    const agent = readFileSync(join(ROOT, "agents/ticket.md"), "utf8");
    assert.match(agent, /^model: sonnet$/m);
    assert.match(agent, /^effort: low$/m);
    assert.match(agent, /^skills:\n  - outputty-ticket$/m);
    assert.ok(existsSync(join(ROOT, "templates/skills/build/references/validate-brief.md")));
  });
});

describe("the review subagent reads every axis itself", () => {
  test("a build settles an open ruling from later tickets and past work, and asks the user only for a core premise", () => {
    const build = buildSkillText();
    assert.match(build, /Settle each ruling its body leaves open per/);
    assert.match(build, /recording `Inferred: <ruling> - <source>`/);
    assert.match(
      build,
      /The planner and the coordinator's review judge each ruling, ticket and change against `principles\.md`/,
    );
    assert.match(
      build,
      /settled as allowed: a capability the code exposes stays allowed unless it is a provable code bug/,
    );
    assert.match(
      readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8"),
      /plan a refusal, validation, warning or guard rail for it only when it is a provable code bug or the user explicitly says to fix it/,
    );
    assert.match(build, /Send the ticket back, per the same file, only when it has no \*\*How to validate\*\*/);
    assert.doesNotMatch(build, /contradicts a core premise/);
  });

  test("the review's Principles axis runs first, assumes cheating, and a violation halts the review and the build", async () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    const review = read("templates/skills/review/SKILL.md");
    assert.match(review, /run the Principles axis first, by \[references\/principles-brief\.md\]/);
    assert.match(review, /When step 3 found a violation, run none of them/);
    assert.match(review, /Treat the build as having tried to cheat, circumvent or work around `principles\.md`/);
    const brief = read("templates/skills/review/references/principles-brief.md");
    assert.match(brief, /tried to cheat, circumvent or work around `principles\.md`: assume it did/);
    assert.match(brief, /a test that holds a principle's behaviour rewritten, not added, so the change passes/);
    assert.match(brief, /a changed line is a violation, whoever wrote it/);
    const findings = await import(join(ROOT, "templates/skills/review/references/lib/findings.mjs"));
    assert.equal(findings.decideVerdict(1, false, true), "halt");
    assert.equal(findings.decideVerdict(1, true, true), "open");
    assert.equal(findings.decideVerdict(0, false, true), "clean");
    const payload = await import(join(ROOT, "templates/skills/review/references/lib/review-payload.mjs"));
    const report = payload.postReport(
      [{ axis: "principles", file: "a.ts", line: 1, claim: "c", evidence: "e", change: "x" }],
      "F",
    );
    assert.match(report, /^HALT - 1 finding recorded/);
    assert.match(report, /Pause the ticket, send it back to planning with the finding as its Why/);
    const ticket = read("templates/skills/ticket/references/blocked.md");
    assert.match(
      ticket,
      /When a finding on `principles\.md` stands, from the coordinator's review or your own reading/,
    );
    const plan = read("templates/skills/plan/SKILL.md");
    assert.match(plan, /contradicts a principle, say so in your first reply, quoting the principle line/);
    assert.match(plan, /a ticket that contradicts `principles\.md` as it stands is invalid and waits for that/);
  });

  test("principles.md is required by the standing lines, drafted by init, and read by plan, build and review", () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    assert.match(
      read("hooks/context.md"),
      /Every repo holds `principles\.md` at its root, in no fixed format: a high-level description of the project, what is being built and what must be built, always written as the desired future state/,
    );
    assert.match(read("hooks/context.md"), /A repo without one gets it from `\/outputty:init`/);
    assert.match(read("hooks/context.md"), /kept out of `CLAUDE\.md`'s imports/);
    assert.match(read("skills/init/SKILL.md"), /stays a file the standing lines already name, read on demand/);
    assert.match(
      read("skills/init/SKILL.md"),
      /With no `principles\.md`, draft it from the repo: dispatch one `Explore` agent per source[^\n]*governing opening sentence per section[^\n]*read on demand/,
    );
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /Read `principles\.md` first: it is the desired future state, so a ticket may be ahead of the code/,
    );
    assert.match(buildSkillText(), /The planner and the coordinator's review judge each ruling/);
    assert.match(
      read("templates/skills/review/references/principles-brief.md"),
      /Code that is merely behind `principles\.md` is not a violation/,
    );
  });

  test("the master review is the only review: no quick review, docs is its seventh axis, waiting findings go out at once", () => {
    const review = readFileSync(join(ROOT, "templates/skills/review/SKILL.md"), "utf8");
    assert.doesNotMatch(review, /quick review|Mode `review`|Mode `docs`/);
    assert.match(review, /\[Docs\]\(references\/docs-brief\.md\)[\s\S]*When an axis has nothing to read, skip it/);
    assert.match(review, /wait for all their results together/);
    assert.match(
      readFileSync(join(ROOT, "templates/skills/review/references/recheck-brief.md"), "utf8"),
      /Work read-only: your output is the settled findings/,
    );
  });

  test("the review keeps its findings in a local file and settles them there, never on GitHub", () => {
    const cwd = mkdtempSync(join(tmpdir(), "review-"));
    mkdirSync(join(cwd, "tmp"));
    const finding = { tag: "F1", axis: "tests", file: "a.ts", line: 1, claim: "c", status: "open", replied: false };
    writeFileSync(
      join(cwd, "tmp/review-7.json"),
      JSON.stringify({ pr: 7, head: "h", lastHead: "h", round: 0, findings: [finding] }),
    );
    const settle = (...args) =>
      spawnSync("node", [join(ROOT, "templates/skills/review/references/settle.mjs"), ...args], {
        cwd,
        encoding: "utf8",
      });
    const state = () => JSON.parse(readFileSync(join(cwd, "tmp/review-7.json"), "utf8")).findings[0];
    settle("reply", "7", "F1", "Fixed in abc: a.ts:1");
    assert.equal(state().reply, "Fixed in abc: a.ts:1");
    assert.equal(state().replied, true);
    settle("close", "7", "F1", "a.ts:1 shows it");
    assert.equal(state().status, "closed");
    assert.equal(state().replied, false);
    settle("reopen", "7", "F1", "broke again");
    assert.equal(state().status, "open");
    assert.notEqual(settle("close", "7", "F9").status, 0);
  });

  test("a READY message is relayed, never reviewed, and no skill claims a build's handover", () => {
    const review = readFileSync(join(ROOT, "templates/skills/review/SKILL.md"), "utf8");
    assert.doesNotMatch(review.split("\n")[2], /hands over a PR/);
    assert.match(
      readFileSync(join(ROOT, "hooks/context.md"), "utf8"),
      /A message that starts `READY #<n>` is the orchestrator's: relay it to the user per the `herdr` skill\. A feature branch the user asked to merge is merged as it is/,
    );
  });

  test("the master review starts no reader and no checker", () => {
    const review = readFileSync(join(ROOT, "templates/skills/review/SKILL.md"), "utf8");
    assert.match(review, /review the seven other axes yourself, one after another, each by its brief/);
    assert.match(review, /start a subagent only for the per-piece reads of a `high` ticket's master review/);
    assert.doesNotMatch(review, /start the readers|one checker per ten/);
    assert.doesNotMatch(readFileSync(join(ROOT, "README.md"), "utf8"), /three Sonnet readers/);
  });
});

describe("a read-only subagent names its model", () => {
  test("the style's briefs say a read-only subagent runs on sonnet or haiku and a fork inherits unless named", () => {
    const style = readFileSync(join(ROOT, "output-styles/outputty.md"), "utf8");
    assert.match(
      style,
      /Run a read-only subagent with an explicit model, `sonnet` or `haiku`; a fork inherits its parent's model unless one is named/,
    );
  });
});

describe("a conflict is reported only from whole quotes the session opened", () => {
  test("the style's briefs ask for whole-sentence quotes and a winning source, and the session opens every quote", () => {
    const style = readFileSync(join(ROOT, "output-styles/outputty.md"), "utf8");
    assert.match(style, /A brief that asks for conflicts or contradictions names the source that wins/);
    assert.match(style, /quote both sides as whole sentences with the command that prints the full text/);
    assert.match(
      style,
      /opening every quote a conflict rests on, not a sample, and reading the whole sentence around it/,
    );
    const audit = readFileSync(join(ROOT, "templates/skills/audit/SKILL.md"), "utf8");
    assert.match(audit, /quote each one in its finding as the whole sentence/);
  });
});

describe("a plan decides low-level choices itself", () => {
  test("it asks only what changes what the user sees or ships, and patterns only when the user opened them", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    assert.match(plan, /ask every decision whose prerequisites are settled that changes what the user sees or ships/);
    assert.match(
      readFileSync(join(ROOT, "output-styles/outputty.md"), "utf8"),
      /Decide every implementation choice - naming, placement, structure, which established pattern to follow/,
    );
  });
});

// A build stacks only on the user's opt-in: the `stack` label set at planning, never the size of the change.
describe("one PR per ticket by default", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");

  test("build picks no shape by the size of the change", () => {
    assert.doesNotMatch(buildSkillText(), /\d+\s+(?:or more\s+)?added lines/);
  });

  test("the default goal lines name no stack", () => {
    const goals = read("templates/skills/tracker/references/goal-lines.md")
      .split("\n")
      .filter((line) => line.startsWith("/goal "));
    assert.ok(goals.length > 0, "tickets prints no /goal line");
    for (const goal of goals) assert.doesNotMatch(goal, /stack/i, goal);
  });

  test("plan sets the stack label on the user's yes, and init creates it", () => {
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /Give the ticket the `stack` label only when the user said the build stacks/,
    );
    const tracker = read("templates/skills/tracker/SKILL.md");
    assert.match(read("skills/init/SKILL.md"), /`stack` 5319e7/);
    assert.match(tracker, /gh issue create [^\n]*--label ready,stack/);
    assert.match(tracker, /gh issue edit <n> --add-label stack/);
  });
});

// A prototype is a cheap Haiku session in its own tab and worktree; its stubs are the build's to replace.
describe("prototype hands a published branch to plan and build", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");

  test("prototype writes tests first, stubs with an exact marker, and opens no PR", () => {
    const prototype = read("templates/skills/prototype/SKILL.md");
    assert.match(prototype, /Write the tests first[\s\S]*Wire it/);
    assert.match(prototype, /`TODO: stub - /);
    assert.match(prototype, /the ticket's \*\*Base\*\* line is the only ticket edit/);
  });

  test("build and prototype try a judgement call only on the user's yes, one fork at a time per the style", () => {
    assert.doesNotMatch(read("templates/skills/ticket/SKILL.md"), /trial fork/);
    for (const path of ["templates/skills/prototype/SKILL.md"]) {
      assert.match(
        read(path),
        /(offer a trial\. On the user's yes|when a command measures it|On the user's yes), run one trial fork per [a-z]+, each judged on that observable/,
        path,
      );
      assert.doesNotMatch(read(path), /trial fork per [a-z]+ in parallel/, path);
      assert.match(read(path), /(no judgement call: take that choice|settles a choice, take that choice)/, path);
      assert.match(read(path), /start each fork with `isolation: "worktree"`/, path);
    }
    assert.match(read("output-styles/outputty.md"), /Run at most one that runs tests, builds or edits/);
  });

  test("herdr opens a prototype in its own worktree on Haiku", () => {
    assert.match(read("skills/herdr/SKILL.md"), /proto --ticket <n>/);
  });

  test("a build keeps moving: it sends a question to a question session, asks the advisor before the one criteria run, and reads each run in one call", () => {
    const build = buildSkillText();
    assert.match(
      build,
      /When a question needs the user, ask it through a question session per the `herdr` skill's Question case/,
    );
    assert.ok(
      build.indexOf("Call `advisor` on the finished diff") < build.indexOf("Run every Implementation-criteria case"),
      "the advisor runs after the criteria",
    );
    assert.match(build, /checks\.mjs --base <base>/);
    const hook = read("hooks/context.md");
    assert.match(hook, /Read the log in the next call/);
    assert.doesNotMatch(hook, /read the file in a separate call/);
    assert.match(read("output-styles/outputty.md"), /at most one that runs tests, builds or edits/);
  });

  test("build starts from the ticket's Base and finishes only with no stub left", () => {
    const build = buildSkillText();
    assert.match(build, /Start the build branch from the ticket's \*\*Base\*\*/);
    assert.match(
      build,
      /every case passes and the stub list in \[references\/branches-and-prs\.md\]\(references\/branches-and-prs\.md\) prints nothing/,
    );
    assert.match(
      read("templates/skills/ticket/references/branches-and-prs.md"),
      /git diff origin\/main\.\.\.HEAD \| grep '\^\+\.\*TODO: stub'/,
    );
  });
});

// A spike is one test case, and a change runs the tests it affects.
describe("spikes and test runs stay small", () => {
  test("the standing lines run a spike only on the user's ask, as one test case, and a test run only over what the change affects", () => {
    const text = readFileSync(join(ROOT, "hooks/context.md"), "utf8");
    assert.match(text, /Run a spike only when the user asks for one: write one test case/);
    assert.match(
      text,
      /Run only the test files the change affects, and the full suite only when the change is overarching/,
    );
    assert.doesNotMatch(text, /Run a spike as a fork/);
  });

  test("a plan never starts a build, and a build asks the advisor only when a change the plan did not foresee puts it in doubt", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    assert.match(plan, /End a plan at the filed ticket: another session picks it up/);
    assert.doesNotMatch(plan, /Fast-path fix|build it now|build tab per the/);
    assert.doesNotMatch(plan, /follow the `build` skill from its claim step in this session/);
    const build = buildSkillText();
    assert.doesNotMatch(build, /Call `advisor` when a fix fails, before the next attempt/);
    assert.doesNotMatch(build, /Call `advisor` on the finished diff/);
    assert.doesNotMatch(build, /When the code differs from what the plan assumed[^\n]*call `advisor`/);
  });

  test("planning lists both levels by reading, and leaves the spike rule to the standing lines", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    assert.match(plan, /Read the place in hand/);
    assert.ok(plan.indexOf("Read the place in hand") < plan.indexOf("Read one level up"));
    assert.doesNotMatch(plan, /Don't run a spike unless the user asks for one/);
  });

  test("planning runs the XY check before the first round and on every workaround, and always lists refusing the case", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    assert.match(plan, /Run the \*\*XY check\*\* first; its branches are the tree's first decision/);
    assert.match(
      plan,
      /again on any decision that works around a constraint an earlier ticket, plan record or session set/,
    );
    assert.match(
      plan,
      /Refuse the case: a hard requirement rejects the input behind the constraint.*List this branch every time/,
    );
  });
});

// The plugin, not init, supplies its lines and its style, so an upgrade reaches every session.
// Spec: https://code.claude.com/docs/en/hooks.md#sessionstart - plain stdout becomes context, capped at 10,000 characters.
describe("the plugin supplies its lines and style", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");

  test("the SessionStart hook prints hooks/context.md whole, under the 10,000-character cap", () => {
    const [entry] = JSON.parse(read("hooks/hooks.json")).hooks.SessionStart;
    const [hook] = entry.hooks;
    // Claude Code substitutes the plugin root inline in a hook's args before it runs the command.
    const args = hook.args.map((arg) => arg.replaceAll("${CLAUDE_PLUGIN_ROOT}", ROOT));
    const run = spawnSync(hook.command, args, { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, read("hooks/context.md"));
    assert.ok(run.stdout.length < 10_000, `the hook prints ${run.stdout.length} characters, at or over 10,000`);
  });

  test("nothing reported is trusted unchecked: each ticket and each agent result carries how to validate it, and this session filters", () => {
    const style = read("output-styles/outputty.md");
    assert.match(
      style,
      /Treat earlier context, tool results, tickets and other agents as possibly wrong: check against the source/,
    );
    assert.match(style, /return every number or finding with how to validate it/);
    assert.match(style, /This session is the source of truth/);
    assert.match(style, /When a result stays inconclusive after validation, ask the user/);
    assert.match(style, /A skill that gives its report a shape uses that shape in place of the Recap/);
    for (const template of ["templates/ISSUE_TEMPLATE/task.md", ".github/ISSUE_TEMPLATE/task.md"]) {
      assert.match(
        read(template),
        /## Solution[\s\S]*### How to validate[\s\S]*inputs, and a flowchart of how to reach it[\s\S]*the exact script that measures it[\s\S]*## Attempted/,
        template,
      );
    }
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /When the interview gives no \*\*How to validate\*\*, write one from the Implementation criteria/,
    );
  });

  test("no planning PR: a build starts from the ticket's Base, and a prototype branch is published for it", () => {
    for (const template of ["templates/ISSUE_TEMPLATE/task.md", ".github/ISSUE_TEMPLATE/task.md"]) {
      assert.match(
        read(template),
        /- Base: `main`, or `prototype\/<name>` - the branch on GitHub the build starts from\./,
        template,
      );
    }
    for (const skill of ["build", "plan", "prototype", "tracker"]) {
      assert.doesNotMatch(
        read(`templates/skills/${skill}/SKILL.md`),
        /planning PR|planning branch|planning-branch/i,
        skill,
      );
    }
    assert.match(
      read("templates/skills/ticket/references/branches-and-prs.md"),
      /git switch -c feature\/<slug>-<ticket#> origin\/<base>/,
    );
    assert.match(read("templates/skills/prototype/SKILL.md"), /git push -u origin prototype\/<name>/);
    assert.match(buildSkillText(), /Start the build branch from the ticket's \*\*Base\*\*/);
    assert.match(read("templates/skills/prototype/SKILL.md"), /A ticket: set its \*\*Base\*\* to the branch/);
    assert.match(read("templates/skills/plan/SKILL.md"), /Post the plan record on the ticket as one comment/);
  });

  test("a ticket states the problem and the end state, and leaves how to build it to the build", () => {
    for (const template of ["templates/ISSUE_TEMPLATE/task.md", ".github/ISSUE_TEMPLATE/task.md"]) {
      const ticket = read(template);
      assert.match(
        ticket,
        /## Problem[\s\S]*or the test that shows it, by path and test name[\s\S]*## Assumptions/,
        template,
      );
      assert.match(
        ticket,
        /## Solution\n\n<The end state, not how to build it:[^>]*the call the user writes[^>]*No file, symbol, seam or internal step\.>/,
        template,
      );
      assert.doesNotMatch(ticket, /Sibling|Where:|Grade|seam planning picked|construction site/, template);
      assert.doesNotMatch(ticket, /Review effort/, template);
    }
    const plan = read("templates/skills/plan/SKILL.md");
    assert.match(plan, /Leave files, symbols and seams to the build: it finds them\./);
    assert.doesNotMatch(plan, /production-grade|\*\*Grade\*\*|\*\*Where\*\*|Review effort/);
    const build = buildSkillText();
    assert.match(build, /Find the \*\*Sibling\*\* and the seam, and read them\./);
    assert.doesNotMatch(build, /\*\*Grade\*\*|\*\*Where\*\*|Build the seam that the ticket/);
    assert.match(
      buildSkillText(),
      /List the buildable tickets with `tickets\.mjs list`, or take the tickets the goal names in the order given\.\n- \[ \] 2\. Take the first ticket/,
    );
  });

  test("a question round covers one topic, which keeps its own plan file, and a picture comes only when the user asks", () => {
    const style = read("output-styles/outputty.md");
    assert.match(style, /List every topic first, then ask about one topic per round, named at the start of the round/);
    assert.match(style, /end-to-end example of it as the user would write it/);
    assert.match(style, /Give each spike, and each thread once two or more are open, its own plan file/);
    assert.doesNotMatch(style, /Pictures|charts/);
  });

  test("the output style is forced while the plugin is enabled, and keeps the coding instructions", () => {
    const { data } = parseFrontmatter(read("output-styles/outputty.md"));
    assert.equal(data["force-for-plugin"], "true");
    assert.equal(data["keep-coding-instructions"], "true");
  });

  test("the standing lines let CLAUDE.md win, and hold no personal toolset or line a single skill owns", () => {
    const text = read("hooks/context.md");
    assert.match(text, /CLAUDE\.md wins where it disagrees/);
    assert.doesNotMatch(text, /Prefer bun/);
    assert.doesNotMatch(text, /gate at construction|Gate a feature/i);
    assert.doesNotMatch(text, /latest `main`/);
    assert.doesNotMatch(text, /linter's config/);
  });

  test("init merges and copies nothing the plugin supplies, and removes what an older init merged", () => {
    const init = read("skills/init/SKILL.md");
    assert.doesNotMatch(init, /Merge `[^`]*(?:context|CLAUDE\.user)\.md`/);
    assert.doesNotMatch(init, /→ `~\/\.claude\/output-styles/);
    assert.doesNotMatch(init, /Set `"outputStyle"/);
    assert.match(init, /gate a feature at construction[^\n]*latest `main`[^\n]*linter's config before prose/);
    assert.match(init, /Keep the user's own Tools line, and every other line of the user's own/);
    assert.match(init, /`~\/\.claude\/output-styles\/outputty\.md`, and the `"outputStyle": "outputty"` key/);
  });

  test("init copies each workflow skill from templates/skills to ~/.claude/skills/outputty-<name>/ and removes none", () => {
    const names = [
      "audit",
      "build",
      "documentation",
      "plan",
      "prototype",
      "research",
      "review",
      "tracker",
      "ts-pattern",
      "tsup",
      "typescript-node",
    ];
    const init = read("skills/init/SKILL.md");
    for (const name of names) {
      assert.ok(
        existsSync(join(ROOT, "templates/skills", name, "SKILL.md")),
        "templates/skills/" + name + " is missing",
      );
      assert.equal(existsSync(join(ROOT, "skills", name)), false, "skills/" + name + " still ships in the plugin");
    }
    assert.match(init, /sync-template\.sh skills \$\{CLAUDE_PLUGIN_ROOT\}\/templates\/skills ~\/\.claude\/skills/);
    assert.match(init, /onboard-skill\.sh ~\/\.claude\/skills <folder>/);
    assert.match(init, /Leave every skill folder under `~\/\.claude\/skills\/` in place/);
    assert.doesNotMatch(init, /the plugin ships it as/);
  });

  test("the lines one skill needs live in that skill", () => {
    assert.match(buildSkillText(), /with a flag, gate where the code is constructed;/);
    assert.match(read("skills/herdr/SKILL.md"), /Create every worktree from the latest `main`/);
    assert.match(
      buildSkillText(),
      /Delete the docstring of each unit an edit changes before making the edit[^\n]*cut what the search does not find/,
    );
    assert.doesNotMatch(read("hooks/context.md"), /docstring that changes/);
  });
});

// The code rules live in one file that the build skill writes by and the audit skill checks against.
describe("the code rules have one home, and the audit covers all of them", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");
  const audit = read("templates/skills/audit/SKILL.md");
  const build = buildSkillText();

  test("the audit names every heading of the code rules", () => {
    const headings = [...read("templates/rules/code.md").matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    assert.ok(headings.includes("Names"), "the code rules lost their headings");
    const missing = headings.filter((heading) => !audit.includes(`**${heading}**`));
    assert.deepEqual(missing, [], "a code rule heading the audit does not cover");
  });

  test("the audit assumes nothing, edits nothing and leaves the plan to the user", () => {
    assert.match(audit, /as a question, and carry on the scan/);
    assert.match(audit, /The audit edits nothing and files nothing/);
    assert.match(audit, /the user decides how the plan is actioned/);
    assert.match(audit, /the plan holds only what no open question touches/);
  });

  test("a new capability is sugar first, then an extension, then a new primitive, and planning lists its shapes in that order", () => {
    assert.match(
      read("templates/rules/code.md"),
      /Add a capability as sugar over existing primitives, else extend one, else add a primitive/,
    );
    assert.match(read("templates/skills/plan/SKILL.md"), /in the order the code rules' \*\*Structure\*\* gives/);
  });

  test("a test reads as the code a user writes, holds its whole program, and ends in one stored snapshot", () => {
    const rules = read("templates/rules/code.md");
    assert.match(rules, /Test end to end through the public entry point against the real dependency/);
    assert.match(rules, /A test reads top to bottom as the user's whole program and its result/);
  });

  test("build and audit point at the code rules and restate none", () => {
    for (const skill of [build, audit]) assert.match(skill, /`~\/\.claude\/rules\/outputty-code\.md`/);
    assert.doesNotMatch(build, /^## (Packages|Names|Docstrings)$/m);
  });

  test("the code rules load in every session and name no one language's syntax as the rule", () => {
    const rules = read("templates/rules/code.md");
    assert.doesNotMatch(rules, /^---\npaths:/, "a paths filter would stop the code rules loading at launch");
    assert.doesNotMatch(rules, /TypeScript assertion function|per step \d|the ticket/);
    assert.match(rules, /Explore code through the `LSP` tool first/);
    assert.match(rules, /It is a deferred tool: load it with ToolSearch `select:LSP` before the first code lookup/);
    assert.match(
      read("output-styles/outputty.md"),
      /A brief for work that reads code tells the agent to load the `LSP` tool with ToolSearch `select:LSP`/,
    );
    assert.doesNotMatch(read("templates/rules/typescript.md"), /Explore code through the `LSP` tool/);
  });
});

// Every skill takes one shape: a domain skill lists Do and Don't by tool or topic, a procedure skill runs Steps.
describe("one shape for every skill", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");
  const proceduralSkills = [
    "audit",
    "build",
    "dream",
    "eval",
    "herdr",
    "init",
    "plan",
    "prototype",
    "research",
    "review",
    "ticket",
  ];
  const glossaryTerms = {
    audit: ["standing lines", "probe", "reader agent", "Next"],
    review: ["fixed point", "pre-flight", "finding", "recheck", "judge", "Standards", "Spec", "smell baseline"],
    build: [
      "Coordinator",
      "Ticket agent",
      "Feed",
      "Ledger",
      "Orchestrator",
      "Feature branch",
      "Go-ahead",
      "stop-hook turn",
    ],
    ticket: [
      "seam",
      "Sibling",
      "Gating",
      "Drafted against",
      "spike",
      "build-story artifact",
      "not-built-yet doc",
      "L<k>",
    ],
    documentation: ["spine", "code-forward standard", "de-slop", "mannered filler"],
    eval: ["section", "case", "grader", "base", "candidate", "round", "noise"],
    herdr: ["Herdr", "workspace", "pane", "pick", "needs-planning handoff", "/goal"],
    init: ["standing lines", "scaffold", "tracker ids", "drift"],
    plan: ["spike", "seam", "round", "XY check", "Attempted", "Base", "stack"],
    research: ["research session", "research document", "finding", "ultracode"],
    prototype: ["Sibling", "stub", "seam", "Base", "observable", "trial fork", "build-story artifact"],
    dream: ["friction", "window", "marker", "base"],
    tracker: ["Base", "buildable", "tier", "pick", "goal line"],
    "typescript-node": [
      "phantom property",
      "accumulated registry type",
      "builder",
      "state field",
      "record a fact",
      "construct signature",
      "hot generic type",
      "checkers",
      "declaration-merged registry",
    ],
  };

  for (const folder of skillFolders()) {
    const name = basename(folder);
    const body = parseFrontmatter(readFileSync(join(folder, "SKILL.md"), "utf8")).body;
    const headings = [...body.matchAll(/^## (.+)$/gm)].map((match) => match[1]);

    test(name + ": a bare title, the Glossary last, no fenced block", () => {
      assert.equal(body.match(/^# (.+)$/m)?.[1], name);
      assert.equal(headings.at(-1), "Glossary");
      assert.doesNotMatch(body, /^\s*(```|~~~)/m, "a SKILL.md body holds a fenced block");
    });

    test(
      name +
        ": every rule prescribes a scenario and its action, with no Don't section and no Don't, Never or Do not line",
      () => {
        assert.doesNotMatch(body, /^#{2,3} Don't$/m);
        assert.doesNotMatch(body, /^\s*- (Don't|Never|Do not)\b/m);
      },
    );

    test(name + ": every file under references/ is named by SKILL.md", () => {
      const skillText = readFileSync(join(folder, "SKILL.md"), "utf8");
      const unnamed = walk(folder)
        .filter((file) => file !== join(folder, "SKILL.md"))
        // A skill's evals/ folder holds its cases, which the skill text never names.
        .filter((file) => !relative(folder, file).startsWith("evals/"))
        // A lib file is an implementation detail of the script that imports it.
        .filter((file) => !relative(folder, file).includes("/lib/"))
        .filter((file) => !skillText.includes(relative(folder, file)))
        .map((file) => relative(ROOT, file));
      assert.deepEqual(unnamed, []);
    });

    test(name + ": every AskUserQuestion line reads four per call", () => {
      for (const line of body.split("\n").filter((line) => line.includes("AskUserQuestion")))
        assert.match(line, /four per call/, line);
    });

    test(name + ": the Glossary defines its terms", () => {
      const glossary = body.split("## Glossary")[1] ?? "";
      const defined = glossary.replaceAll("`", "").toLowerCase();
      for (const term of glossaryTerms[name] ?? [])
        assert.ok(defined.includes("**" + term.toLowerCase() + "**"), name + ": no Glossary line for " + term);
    });
  }

  test("a procedure skill has Steps made of checklist lines, and documentation has Validate instead", () => {
    for (const name of proceduralSkills) {
      const steps =
        readFileSync(
          join(
            skillFolders().find((folder) => basename(folder) === name),
            "SKILL.md",
          ),
          "utf8",
        )
          .split("\n## Steps")[1]
          ?.split("\n## ")[0] ?? "";
      assert.match(steps, /^- \[ \] 1\. /m, name + ": no checklist under ## Steps");
    }
    const documentation = read("templates/skills/documentation/SKILL.md");
    assert.doesNotMatch(documentation, /^## Steps$/m);
    assert.match(documentation.split("\n## Validate")[1].split("\n## ")[0], /^- \[ \] /m);
    for (const kind of ["tutorial", "how-to-guide", "reference", "explanation"]) {
      assert.match(documentation, new RegExp("^- .*\\[references/" + kind + "\\.md\\]", "m"), kind);
    }
  });

  test("a domain skill names no project's code or data, and the typescript snippets are one file each", () => {
    const hits = skillFolders().flatMap((folder) =>
      walk(folder)
        .filter((file) => /\.(md|ts|sql|txt|json)$/.test(file))
        .filter(
          (file) =>
            !file.includes("/chapters/") &&
            /\b(drain|Drained|lowercaseNames|DeepTech|ranges=Companies|Brand Name)\b|m\.query/.test(
              readFileSync(file, "utf8"),
            ),
        ),
    );
    assert.deepEqual(
      hits.map((file) => relative(ROOT, file)),
      [],
    );
    assert.equal(existsSync(join(ROOT, "templates/skills/typescript-node/references/fast-types.ts")), false);
  });

  test("the skill template shows both shapes, and init copies it", () => {
    const template = read("templates/skill-template.md");
    assert.match(template, /## The domain shape/);
    assert.match(template, /## The procedure shape/);
    assert.match(read("skills/init/SKILL.md"), /templates\/skill-template\.md` → `~\/\.claude\/skill-template\.md/);
    assert.match(read("CLAUDE.md"), /~\/\.claude\/skill-template\.md/);
  });
});

// A workflow skill reads the same way everywhere: its own procedures sit under Steps, never beside it.
describe("a workflow skill's top level is Steps, Do and Glossary", () => {
  for (const folder of skillFolders()) {
    const skill = basename(folder);
    const text = readFileSync(join(folder, "SKILL.md"), "utf8");
    if (!/^## Steps$/m.test(text)) continue;
    test(skill, () => {
      const headings = [...text.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
      assert.deepEqual(headings, ["Steps", "Do", "Glossary"]);
    });
  }
});

describe("the plugin names two advisor calls and no others", () => {
  test("context.md holds no advisor rule, the plan calls it before filing every time, and the review skill does not consult it", () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    assert.doesNotMatch(read("hooks/context.md"), /Call `advisor`/);
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /call `advisor` before filing, every time: it checks each claim/,
    );
    assert.doesNotMatch(read("templates/skills/review/SKILL.md"), /consult `advisor`|consults the advisor/);
  });
});

describe("a step that sorts items is a scope, its classes and one action per class", () => {
  test("the template names the sorting step and the Standards, Provenance and Tests briefs follow it", () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    assert.match(read("templates/skill-template.md"), /\n## The sorting step\n/);
    assert.match(read("templates/skill-template.md"), /Categorise each <item> as:/);
    for (const brief of ["standards", "provenance", "tests"]) {
      const text = read(`templates/skills/review/references/${brief}-brief.md`);
      assert.match(text, /Categorise each [a-z]+ as:/, brief);
      assert.match(text, /For each [a-z]+, take this action:/, brief);
      assert.match(text, /Once this is done:/, brief);
    }
  });
});

describe("the Standards reader sorts every comment the diff adds", () => {
  test("a tautology, an excuse and a stale comment are findings, and a decision record stays", () => {
    const brief = readFileSync(join(ROOT, "templates/skills/review/references/standards-brief.md"), "utf8");
    assert.match(brief, /Take every comment the diff adds or changes, except the docstring of an exported unit\./);
    assert.match(brief, /Tautology: restates what the code beside it shows/);
    assert.match(brief, /Excuse: a finding, "fix the implementation it excuses"/);
    assert.match(brief, /Tautology\/Stale: a finding, "delete the comment"/);
    assert.match(brief, /Decision record: keep it and report nothing/);
  });
});

describe("language use is a rule of the style, and every specific term is a line of context.md", () => {
  test("the style holds the language rule, context.md holds the plugin terms, and principles carry their terms to CLAUDE.md", () => {
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    const style = read("output-styles/outputty.md");
    assert.match(style, /\n## Language\n/);
    assert.match(style, /Write each line as a prescription, a scenario and its action/);
    assert.match(style, /A prohibition lives in the code, as a type, a lint rule or a test/);
    assert.match(style, /Name a thing with the trade's exact term, as an expert in the field would/);
    assert.match(style, /Open a section with its governing sentence/);
    assert.match(
      style,
      /add it to the \*\*Language\*\* section of the repo's `CLAUDE\.md`; a term of the plugin itself goes in `hooks\/context\.md`/,
    );
    const context = read("hooks/context.md");
    for (const term of [
      "Ticket",
      "Implementation criteria",
      "Complexity",
      "Parked",
      "Defer",
      "Amend",
      "Halt",
      "Non-negotiable",
      "Governing sentence",
      "Prescription",
    ])
      assert.match(context, new RegExp("\\*\\*" + term + "\\*\\*"), term);
    assert.match(
      read("skills/init/SKILL.md"),
      /each line a short prescription in which every word counts, the prohibitions left to the code, and each term it uses added to the \*\*Language\*\* section/,
    );
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /write it into `principles\.md` as a prescription under its section's governing sentence/,
    );
  });
});

describe("a parked ticket is hidden from every list and pick until the user asks for it", () => {
  test("it is never buildable, reads as parked, and the tracker, plan and init name the label", async () => {
    const order = await import(join(ROOT, "templates/skills/tracker/references/lib/order.mjs"));
    const ticket = {
      number: 7,
      title: "later",
      createdAt: "2026-01-01",
      labels: ["ready", "parked"],
      assignees: [],
      openBlockers: [],
      prs: [],
    };
    assert.equal(order.isBuildable(ticket), false);
    assert.equal(order.isBuildable({ ...ticket, labels: ["ready"] }), true);
    assert.equal(order.statusOf(ticket), "parked");
    const read = (path) => readFileSync(join(ROOT, path), "utf8");
    const tracker = read("templates/skills/tracker/SKILL.md");
    assert.match(tracker, /List the open, unparked tickets in build order/);
    assert.match(tracker, /On "show parked tickets", run `tickets\.mjs list --parked`/);
    assert.match(
      tracker,
      /Park a ticket with `tickets\.mjs park <n>`, which keeps its other labels, and release it with `unpark <n>`/,
    );
    assert.match(read("templates/skills/tracker/references/tickets.mjs"), /list --parked/);
    assert.match(read("templates/skills/plan/SKILL.md"), /label it `parked` in place of `ready`/);
    assert.match(read("skills/init/SKILL.md"), /`parked` d4c5f9/);
    assert.match(read("templates/skills/review/references/master-brief.md"), /--search "-label:parked"/);
  });
});

describe("plan checks the draft against the other planning sessions and open tickets before the advisor", () => {
  test("Sonnet agents at medium effort, one per ten items, report each conflict with its source", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");

    assert.match(plan, /\n- \[ \] 25\. On the user's yes to the draft, check it against the rest of the work/);
    assert.match(plan, /other scratch files in `~\/\.claude\/projects\/<project>\/plans\/`/);
    assert.match(plan, /every open ticket per the `tracker` skill, `parked` and `needs-planning` included/);
    assert.match(plan, /one agent per ten of them, all at once, each with `model: "sonnet"` and `effort: "medium"`/);
    assert.match(
      plan,
      /the draft breaks the item's interface or criteria, the item breaks the draft's, or both change the same behaviour/,
    );
    assert.match(
      plan,
      /ask only when a conflict changes the behaviour the user settled, or sits in a planning session still open/,
    );
  });
});

describe("plan files every ticket it splits into as ready", () => {
  test("a ticket split from the ticket being planned is never left for a second planning session", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");

    assert.match(plan, /label a ticket split from the ticket being planned `ready`, never `needs-planning`/);
    assert.match(plan, /no second planning session runs for it/);
  });
});

describe("plan checks the draft with the advisor before it files", () => {
  test("the advisor step comes after the user's yes to a draft and before the plan record and the ticket", () => {
    const plan = readFileSync(join(ROOT, "templates/skills/plan/SKILL.md"), "utf8");
    const at = (text) => plan.indexOf(text);

    assert.match(plan, /\n- \[ \] \d+\. Then call `advisor` before filing/);
    assert.ok(at("Size the work against one build") < at("check it against the rest of the work"));
    assert.ok(at("check it against the rest of the work") < at("call `advisor` before filing"));
    assert.ok(at("call `advisor` before filing") < at("File the ticket per the `tracker` skill, with its blockers"));
    assert.match(plan, /smallest that fixes the root cause/);
  });
});

// The build follows the flow in the README: simplify, review, merge by rule, loop over what is buildable.
describe("the build flow: simplify before review, merge by rule, branch from an open PR, loop", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");
  const build = buildSkillText();

  test("/build commits through the hook and the docs layer, and the coordinator reviews after the last layer", () => {
    const ticket = readFileSync(join(ROOT, "templates/skills/ticket/SKILL.md"), "utf8");
    const coordinator = readFileSync(join(ROOT, "templates/skills/build/SKILL.md"), "utf8");
    assert.ok(
      ticket.indexOf("commit it through the repo's pre-commit hook") <
        ticket.indexOf("Docs layer: use the `documentation` skill"),
    );
    assert.doesNotMatch(ticket, /advisor|simplify it before the review/);
    assert.match(coordinator, /When the last layer of a ticket returns/);
  });
  test("/build reads the following tickets before it asks the user", () => {
    assert.match(build, /Before any question to the user, read the open, unparked tickets that follow this one/);
    assert.match(build, /close this one with the comment `left to #<m>: <the part>`/);
    assert.match(build, /Before any question to the user, read the open, unparked tickets that follow this one/);
  });

  test("/build merges only when the Haiku classifier reports none of the three, or the user skipped manual review", () => {
    assert.match(build, /only when a `GO-AHEAD <branch>` is in force or the user said in this session to merge/);
    assert.match(
      build,
      /Merge into `main` only when the user, or the orchestrator on the user's "merge everything", does/,
    );
    assert.match(
      build,
      /run the typecheck command and write type-level tests only after the last layer of the ticket, the last PR of a `stack`, unless the ticket is about aligning typechecks/,
    );
    assert.match(build, /start its plan session per the `herdr` skill's Plan case with the same Why and What/);
    assert.doesNotMatch(read("skills/herdr/SKILL.md"), /NEEDS-PLANNING|BLOCKED #/);
    assert.match(
      build,
      /Start a Haiku agent briefed to read the whole PR diff and report three lines: a public API change, possibly breaking functionality, a major refactor/,
    );
    assert.match(build, /Otherwise leave the PR open/);
    assert.doesNotMatch(build, /Merge on the user's go-ahead/);
  });

  test("a ticket never branches from another ticket's open PR, and each ticket merges into the feature branch before the next starts", () => {
    assert.match(
      build,
      /merge each ticket's PR into the feature branch as soon as the ticket agent returns it[\s\S]*keep the PRs of different tickets apart/,
    );
    const tracker = read("templates/skills/tracker/SKILL.md");
    assert.doesNotMatch(tracker, /Start a build branch from an open blocker's PR/);
    assert.match(
      tracker,
      /\*\*Buildable\*\* - labelled `ready` and not `parked`, with no assignee and every blocker closed\./,
    );
  });

  test("a plan session on Fable calls no advisor, and classification runs on Haiku", () => {
    assert.doesNotMatch(build, /On a session running on Fable/);
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /On a session running on Fable, start a general-purpose agent briefed with the same checks in place of the `advisor` call/,
    );
    assert.match(
      build,
      /Run a classification task, such as the merge classifier of step 21, on Haiku, or on Sonnet for a named exception/,
    );
  });

  test("the tracker prints the loop goal line, and no goal line carries a turn cap", () => {
    const lines = read("templates/skills/tracker/references/goal-lines.md");
    assert.match(
      lines,
      /^\/goal every buildable ticket is built by following \/build: each PR is open and ready for review, or merged when the merge rule allows; the goal ends when no open ticket is buildable$/m,
    );
    assert.doesNotMatch(lines, /stop after \d+ turns/);
    assert.match(
      read("templates/skills/tracker/SKILL.md"),
      /Print the goal line for the first buildable ticket and the loop goal line/,
    );
  });
});

// A research session, a loop build session and every Herdr session start the same way.
describe("herdr opens research and loop sessions, in bypass-permissions mode, with no turn cap", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");

  test("/research is a user skill with a Herdr case on Opus 5.5 started with --effort ultracode and ends in docs/research/<slug>.md", () => {
    const skill = read("templates/skills/research/SKILL.md");
    assert.match(
      skill,
      /Output: a reference document `docs\/research\/<slug>.md` in a PR the session opens, and no ticket/,
    );
    assert.match(skill, /End the session at the research document: tickets stay with planning/);
    assert.ok(existsSync(join(ROOT, "templates/skills/research/evals/trigger/prompt.md")));
    const herdr = read("skills/herdr/SKILL.md");
    assert.match(herdr, /\*\*Research\*\*: `research --slug <slug> --topic/);
    assert.match(herdr, /\*\*Build loop\*\*, in the agents tab: `build-loop --goal/);
    assert.match(read("hooks/context.md"), /`\/plan`, `\/prototype`, `\/research` or `\/build` request/);
  });

  test("every Herdr session starts in bypass-permissions mode, and none carries a turn cap", () => {
    const herdr = read("skills/herdr/SKILL.md");
    assert.match(herdr, /scripts\/session\.mjs/);
    assert.match(herdr, /Start every session with `scripts\/session\.mjs`/);
    assert.doesNotMatch(herdr, /stop after \d+ turns/);
  });

  test("a plan or question session starts in auto mode and names the plan skill, and a question session answers its builder", () => {
    const herdr = read("skills/herdr/SKILL.md");
    assert.match(
      herdr,
      /A plan or question session starts with `--permission-mode auto`, and its first message names the `outputty-plan` skill/,
    );
    assert.match(herdr, /\*\*Question\*\*, for one question of a builder: `question --builder <name> --k <k> --text/);
    const plan = read("templates/skills/plan/SKILL.md");
    assert.match(plan, /send the builder the summary without being asked/);
    assert.match(plan, /which ends the session/);
  });
});

// The README is the one doc: one flowchart, short paragraphs, and no pointer to a deleted doc.
describe("the README is the only doc", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");
  const deleted = [
    ".claude/product.md",
    ".claude/architecture.md",
    ".claude/examples.md",
    ".claude/roadmap.md",
    "docs/security.md",
  ];

  test("the five split docs are gone and nothing in the repo points at them", () => {
    for (const path of deleted) assert.equal(existsSync(join(ROOT, path)), false, path);
    const pointer = /\.claude\/(product|architecture|examples|roadmap)\.md|docs\/security\.md/;
    for (const path of ["README.md", "CLAUDE.md", "skills/init/SKILL.md", "hooks/context.md"]) {
      assert.doesNotMatch(read(path), pointer, path);
    }
  });

  test("the README holds the flow as its one flowchart, and no paragraph runs past three sentences", () => {
    const readme = read("README.md");
    const flowcharts = readme.match(/^```mermaid\n[\s\S]*?^```$/gm) ?? [];
    assert.equal(flowcharts.length, 1);
    assert.match(flowcharts[0], /^```mermaid\nsequenceDiagram/);
    assert.match(flowcharts[0], /GO-AHEAD feature\/refunds/);
    assert.match(flowcharts[0], /ticket not ready: its own plan session/);
    assert.match(flowcharts[0], /Fixed in abc123, or an answer with a pointer/);
    assert.match(flowcharts[0], /merges feature\/refunds into main/);
    const prose = readme.replace(/^```[\s\S]*?^```$/gm, "").split("\n\n");
    for (const paragraph of prose) {
      if (/^(#|- |\d+\. )/.test(paragraph)) continue;
      const sentences = paragraph.split(/(?<=[.!?])\s+/).length;
      assert.ok(sentences <= 3, paragraph);
    }
  });
});

describe("the review is one advisor call, after the commit hook", () => {
  const read = (path) => readFileSync(join(ROOT, path), "utf8");

  test("the coordinator calls the advisor once for a high-level review, and no ticket agent does", () => {
    const coordinator = read("templates/skills/build/SKILL.md");
    assert.match(
      coordinator,
      /read the ticket and `principles\.md` and call `advisor` once for a review at a very high level, with no code detail/,
    );
    assert.match(
      coordinator,
      /what the problem was, its context, the decisions made and why, and whether they match `principles\.md`/,
    );
    const ticket = read("templates/skills/ticket/SKILL.md");
    assert.doesNotMatch(ticket, /advisor|start a review subagent|recheck|settle\.mjs|trial fork|simplify it/);
    assert.equal(existsSync(join(ROOT, "templates/skills/ticket/references/review-loop.md")), false);
  });

  test("every criterion carries its failing case, and a simple ticket is planned as one", () => {
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /each with the case that fails before the build and passes after it/,
    );
    assert.match(
      read("templates/ISSUE_TEMPLATE/task.md"),
      /each with the case that fails before the build and passes after it/,
    );
    assert.match(
      read("templates/skills/plan/SKILL.md"),
      /`simple` when one PR, no flag and a few lines in known places build it/,
    );
  });

  test("a simple ticket skips the advisor review, and every agent returns a summary that stands alone", () => {
    assert.match(
      read("templates/skills/build/SKILL.md"),
      /and its \*\*Complexity\*\* is not `simple`, read the ticket/,
    );
    assert.match(read("templates/skills/build/SKILL.md"), /to end with a summary that stands alone/);
    assert.match(
      read("templates/skills/ticket/SKILL.md"),
      /as a summary that stands alone: what you did, what you decided and why/,
    );
    assert.match(read("agents/ticket.md"), /as a summary that stands alone/);
  });
});
