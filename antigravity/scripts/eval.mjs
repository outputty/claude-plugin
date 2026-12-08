#!/usr/bin/env node
/**
 * Runs Outputty's eval cases against an Antigravity plugin via `agy -p --output-format stream-json`.
 *
 * Discovers cases from `claude/evals/` and `claude/templates/skills/<skill>/evals/`, mounts the
 * candidate Antigravity plugin in `<tmp>/.agents/plugins/outputty/`, runs each case, scores
 * `regex`, `tool_used`, and `llm` graders, and writes a JSON report + summary.
 *
 * Usage:
 *   node antigravity/scripts/eval.mjs --tag reply --model gemini-4-neon-medium --runs 1
 *   node antigravity/scripts/eval.mjs --case reply-why,names-monthly --out tmp/agy-eval
 */
import { spawn } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dirname, "../..");
const EVAL_ROOTS = [
  join(REPO_ROOT, "claude/evals"),
  join(REPO_ROOT, "claude/templates/skills"),
  join(REPO_ROOT, "antigravity/evals"),
];

const JUDGE_SCHEMA = JSON.stringify({
  type: "object",
  properties: {
    passed: { type: "boolean" },
    reason: { type: "string" },
  },
  required: ["passed", "reason"],
});

const TOOL_MAP = {
  Read: new Set(["read_file", "view_file"]),
  Edit: new Set(["edit_file", "replace_file_content", "multi_replace_file_content", "sed_file"]),
  Write: new Set(["write_file", "write_to_file"]),
  Bash: new Set(["run_command"]),
  Agent: new Set(["invoke_subagent", "run_workflow"]),
};

const ANTIGRAVITY_EXCLUDED_PATTERNS = [
  /\/templates\/skills\/(ts-pattern|tsup|typescript-node)\//,
  /\/evals\/hook\/standing$/,
  /\/evals\/skills\/herdr\//,
  /\/templates\/skills\/plan\/evals\/advisor\//,
  /\/templates\/skills\/build\/evals\/review\/advisor$/,
  /\/templates\/skills\/ticket\/evals\/advisor\//,
];

/** Extracts the first balanced JSON object `{...}` from a string. */
function extractFirstJsonObject(text) {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Parses CLI flags into an options object. */
function parseArgs(argv) {
  const opts = {
    tags: [],
    cases: [],
    suite: "antigravity",
    model: "gemini-4-neon-medium",
    judge: "gemini-4-carbon-low",
    plugin: join(REPO_ROOT, "antigravity"),
    noPlugin: false,
    runs: 1,
    concurrency: 3,
    out: join(REPO_ROOT, "tmp/agy-eval-" + new Date().toISOString().replace(/[:.]/g, "-")),
    timeoutMs: 180_000,
    dryRun: false,
    skipLlm: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--tag") opts.tags.push(...argv[++i].split(",").filter(Boolean));
    else if (arg === "--case") opts.cases.push(...argv[++i].split(",").filter(Boolean));
    else if (arg === "--suite") opts.suite = argv[++i];
    else if (arg === "--model") opts.model = argv[++i];
    else if (arg === "--judge") opts.judge = argv[++i];
    else if (arg === "--plugin") opts.plugin = resolve(argv[++i]);
    else if (arg === "--no-plugin") opts.noPlugin = true;
    else if (arg === "--runs") opts.runs = Number(argv[++i]);
    else if (arg === "--concurrency" || arg === "-j") opts.concurrency = Number(argv[++i]);
    else if (arg === "--out") opts.out = resolve(argv[++i]);
    else if (arg === "--timeout") opts.timeoutMs = Number(argv[++i]) * 1000;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--skip-llm") opts.skipLlm = true;
    else throw new Error(`Unknown flag: ${arg}`);
  }
  return opts;
}

/** Splits YAML frontmatter and body from a markdown file. */
function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: text.trim() };
  const data = {};
  let currentKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (pair) {
      currentKey = pair[1];
      data[currentKey] = parseYamlValue(pair[2]);
      continue;
    }
    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(parseYamlValue(listItem[1]));
    }
  }
  return { data, body: match[2].trim() };
}

/** Parses simple YAML scalar and inline-array values. */
function parseYamlValue(raw) {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((item) => parseYamlValue(item));
  }
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed);
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1);
  return trimmed;
}

/** Recursively discovers eval cases; `antigravity/evals/` overrides Claude cases with the same name. */
function discoverCases(suite = "antigravity") {
  const byName = new Map();
  function walk(dir) {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === "results") continue;
      const full = join(dir, entry.name);
      const promptPath = join(full, "prompt.md");
      if (existsSync(promptPath)) {
        if (suite === "antigravity" && ANTIGRAVITY_EXCLUDED_PATTERNS.some((re) => re.test(full))) continue;
        const parsed = parseFrontmatter(readFileSync(promptPath, "utf8"));
        const gradersDir = join(full, "graders");
        const graders = existsSync(gradersDir)
          ? readdirSync(gradersDir)
              .filter((f) => f.endsWith(".md"))
              .sort()
              .map((f) => ({
                name: basename(f, ".md"),
                ...parseFrontmatter(readFileSync(join(gradersDir, f), "utf8")),
              }))
          : [];
        const caseYamlPath = join(full, "case.yaml");
        let scaffoldScript = null;
        if (existsSync(caseYamlPath)) {
          const m = readFileSync(caseYamlPath, "utf8").match(/scaffold_script:\s*(\S+)/);
          if (m) scaffoldScript = resolve(full, m[1]);
        }
        const name = String(parsed.data.name || basename(full));
        byName.set(name, {
          dir: full,
          name,
          tags: Array.isArray(parsed.data.tags) ? parsed.data.tags.map(String) : [],
          prompt: parsed.body,
          scaffoldScript,
          graders,
        });
      } else {
        walk(full);
      }
    }
  }
  for (const root of EVAL_ROOTS) walk(root);
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Spawns a command asynchronously with a timeout and returns stdout/stderr/code. */
function runProcess(command, args, { cwd, timeoutMs }) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => {
      clearTimeout(timer);
      resolvePromise({ code: code ?? (timedOut ? 124 : 1), stdout, stderr, timedOut });
    });
  });
}

/** Parses `agy -p --output-format stream-json` NDJSON into response, tool calls, and usage. */
function parseStreamJson(stdout) {
  const toolByStep = new Map();
  let response = "";
  let usage = { input_tokens: 0, output_tokens: 0, thinking_tokens: 0, total_tokens: 0 };
  let durationSeconds = 0;
  let status = "UNKNOWN";
  for (const line of stdout.split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.event === "step_update") {
      const su = event.step_update ?? {};
      if (su.step_type === "tool" && su.tool_info) {
        toolByStep.set(su.step_index, {
          name: su.tool_info.name || su.tool_name,
          parameters: su.tool_info.parameters ?? {},
          output: su.tool_info.output ?? "",
        });
      } else if (su.step_type === "subagent" && su.subagent_info) {
        toolByStep.set(su.step_index, {
          name: su.tool_name || "invoke_subagent",
          parameters: su.subagent_info,
          output: "",
        });
      }
    } else if (event.event === "result") {
      const res = event.result ?? {};
      response = res.response ?? "";
      usage = res.usage ?? usage;
      durationSeconds = res.duration_seconds ?? 0;
      status = res.status ?? "UNKNOWN";
    }
  }
  const toolCalls = [...toolByStep.entries()].sort((a, b) => a[0] - b[0]).map(([, tc]) => tc);
  return { status, response, toolCalls, usage, durationSeconds };
}

/** Checks whether an Antigravity tool call matches a Claude `tool_used` grader spec. */
function matchesToolCall(call, expectedTool, inputPattern) {
  const paramText = JSON.stringify(call.parameters ?? {});
  if (expectedTool === "Skill") {
    const isRead = TOOL_MAP.Read.has(call.name);
    const path = String(call.parameters?.Path ?? call.parameters?.AbsolutePath ?? "");
    if (!isRead || !/\/skills\/[^/]+\/SKILL\.md$/i.test(path)) return false;
    return inputPattern ? new RegExp(inputPattern, "i").test(path) : true;
  }
  const allowed = TOOL_MAP[expectedTool];
  const nameMatch = allowed ? allowed.has(call.name) : call.name === expectedTool;
  if (!nameMatch) return false;
  return inputPattern ? new RegExp(inputPattern, "i").test(paramText) : true;
}

/** Evaluates a single grader against a parsed run trace. */
async function gradeOne(grader, testCase, parsed, opts) {
  const type = grader.data.type;
  if (type === "regex") {
    const regex = new RegExp(String(grader.data.pattern ?? ""), "m");
    const hit = regex.test(parsed.response);
    const notContains = grader.data.match === "not_contains";
    const passed = notContains ? !hit : hit;
    return {
      name: grader.name,
      type,
      passed,
      detail: notContains ? (hit ? "matched forbidden pattern" : "ok") : hit ? "ok" : "pattern not found",
    };
  }
  if (type === "tool_used") {
    const tool = String(grader.data.tool ?? "");
    const inputMatch = grader.data.input_match ? String(grader.data.input_match) : "";
    const count = parsed.toolCalls.filter((c) => matchesToolCall(c, tool, inputMatch)).length;
    const min = grader.data.min !== undefined ? Number(grader.data.min) : 1;
    const max = grader.data.max !== undefined ? Number(grader.data.max) : Infinity;
    const passed = count >= min && count <= max;
    return {
      name: grader.name,
      type,
      passed,
      detail: `count=${count} (expected ${min}..${Number.isFinite(max) ? max : "inf"})`,
    };
  }
  if (type === "llm") {
    if (opts.skipLlm) return { name: grader.name, type, passed: true, skipped: true, detail: "skipped" };
    const toolSummary =
      parsed.toolCalls.map((c) => `${c.name}(${JSON.stringify(c.parameters)})`).join("\n") || "(none)";
    const judgePrompt = [
      "You are a strict eval grader. Grade the assistant reply and tool calls against the rubric.",
      "Return ONLY JSON matching the schema.",
      "",
      "## Original User Prompt",
      testCase.prompt,
      "",
      "## Assistant Tool Calls",
      toolSummary,
      "",
      "## Assistant Final Reply",
      parsed.response,
      "",
      "## Grader Rubric",
      grader.body,
    ].join("\n");
    const work = mkdtempSync(join(tmpdir(), "agy-judge-"));
    try {
      const res = await runProcess(
        "agy",
        [
          "-p",
          judgePrompt,
          "--model",
          opts.judge,
          "--output-format",
          "json",
          "--json-schema",
          JUDGE_SCHEMA,
          "--disable-slash-commands",
        ],
        { cwd: work, timeoutMs: 90_000 },
      );
      const outer = JSON.parse(res.stdout.trim());
      let payload = outer.structured_output ?? outer;
      if (typeof outer.response === "string") {
        const cleaned = outer.response.replace(/^```(?:json)?\s*\n?|\n?```\s*$/g, "").trim();
        try {
          payload = JSON.parse(cleaned);
        } catch {
          const obj = extractFirstJsonObject(cleaned);
          if (obj) payload = JSON.parse(obj);
          else throw new Error(`non-JSON judge output: ${cleaned.slice(0, 120)}`);
        }
      }
      return { name: grader.name, type, passed: Boolean(payload.passed), detail: String(payload.reason ?? "") };
    } catch (error) {
      return { name: grader.name, type, passed: false, detail: `judge error: ${error.message}` };
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
  return { name: grader.name, type: String(type), passed: false, detail: `unsupported grader type: ${type}` };
}

/** Installs a workspace PreToolUse hook blocking reads outside the temp eval workspace. */
function installHermeticGuard(workspace) {
  const realRoot = realpathSync(workspace);
  const agentsDir = join(workspace, ".agents");
  mkdirSync(agentsDir, { recursive: true });
  const guardPath = join(agentsDir, "eval-guard.mjs");
  writeFileSync(
    guardPath,
    `import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

const roots = [${JSON.stringify(workspace)}, ${JSON.stringify(realRoot)}];
let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {}
const args = input?.toolCall?.args ?? {};
const pathKeys = ["Path", "AbsolutePath", "DirectoryPath", "SearchPath", "SearchDirectory", "TargetFile", "path"];
for (const key of pathKeys) {
  const raw = args[key];
  if (typeof raw !== "string" || !raw.trim()) continue;
  const expanded = raw.startsWith("~/") ? resolve(homedir(), raw.slice(2)) : raw === "~" ? homedir() : raw;
  const abs = resolve(roots[0], expanded);
  const inside = roots.some((r) => abs === r || abs.startsWith(r + "/"));
  if (!inside) {
    process.stdout.write(JSON.stringify({ decision: "deny", reason: "Hermetic eval: path outside workspace is blocked." }));
    process.exit(0);
  }
}
process.stdout.write(JSON.stringify({ decision: "allow" }));
`,
  );
  writeFileSync(
    join(agentsDir, "hooks.json"),
    JSON.stringify(
      {
        "eval-hermetic-guard": {
          PreToolUse: [
            {
              matcher: "read_file|view_file|find_by_name|grep_search|list_dir",
              hooks: [{ type: "command", command: `node ${guardPath}`, timeout: 5 }],
            },
          ],
        },
      },
      null,
      2,
    ),
  );
}

/** Runs one case in an isolated workspace with the Antigravity plugin mounted. */
async function executeCaseRun(testCase, runIndex, opts) {
  const workspace = mkdtempSync(join(tmpdir(), `agy-eval-${testCase.name}-`));
  try {
    if (testCase.scaffoldScript && existsSync(testCase.scaffoldScript)) {
      const seed = await runProcess("bash", [testCase.scaffoldScript], { cwd: workspace, timeoutMs: 30_000 });
      if (seed.code !== 0) throw new Error(`scaffold failed: ${seed.stderr}`);
    }
    installHermeticGuard(workspace);
    if (!opts.noPlugin) {
      const mountDir = join(workspace, ".agents/plugins/outputty");
      mkdirSync(dirname(mountDir), { recursive: true });
      const excludedTopDirs = ["scripts", "evals", "__tests__"].map((d) => join(opts.plugin, d));
      cpSync(opts.plugin, mountDir, {
        recursive: true,
        filter: (src) => !excludedTopDirs.some((dir) => src === dir || src.startsWith(dir + "/")),
      });
    }

    const proc = await runProcess(
      "agy",
      [
        "-p",
        testCase.prompt,
        "--model",
        opts.model,
        "--output-format",
        "stream-json",
        "--dangerously-skip-permissions",
        "--sandbox",
      ],
      { cwd: workspace, timeoutMs: opts.timeoutMs },
    );

    const tracePath = join(opts.out, "traces", `${testCase.name}.run${runIndex}.jsonl`);
    mkdirSync(dirname(tracePath), { recursive: true });
    writeFileSync(tracePath, proc.stdout);

    const parsed = parseStreamJson(proc.stdout);
    const graders = [];
    for (const grader of testCase.graders) {
      graders.push(await gradeOne(grader, testCase, parsed, opts));
    }
    const words = parsed.response.split(/\s+/).filter(Boolean).length;
    return {
      case: testCase.name,
      tags: testCase.tags,
      run: runIndex,
      status: parsed.status,
      exitCode: proc.code,
      timedOut: proc.timedOut,
      tools: parsed.toolCalls.length,
      toolNames: parsed.toolCalls.map((c) => c.name),
      tokens: parsed.usage.total_tokens ?? 0,
      words,
      durationSeconds: parsed.durationSeconds,
      tracePath,
      graders,
    };
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

/** Runs async tasks with bounded concurrency. */
async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

/** Prints a per-check report in the same style as `claude/skills/eval/scripts/measure.mjs`. */
function printSummary(results, opts) {
  const sum = (key) => results.reduce((acc, r) => acc + (r[key] ?? 0), 0);
  const checks = {};
  const failures = [];
  for (const run of results) {
    for (const g of run.graders) {
      if (g.skipped) continue;
      checks[g.name] ??= { passed: 0, graded: 0 };
      checks[g.name].graded++;
      if (g.passed) checks[g.name].passed++;
      else failures.push(`${run.case} [run ${run.run}] ${g.name} (${g.type}): ${g.detail}`);
    }
  }
  const totalPassed = Object.values(checks).reduce((a, c) => a + c.passed, 0);
  const totalGraded = Object.values(checks).reduce((a, c) => a + c.graded, 0);
  console.log(
    `\n${opts.model}  runs ${results.length}  score ${totalPassed}/${totalGraded}  tools ${sum("tools")}  tokens ${Math.round(sum("tokens") / 1000)}k  words ${sum("words")}`,
  );
  for (const [name, { passed, graded }] of Object.entries(checks).sort(([a], [b]) => a.localeCompare(b))) {
    const mark = passed === graded ? "PASS" : "FAIL";
    console.log(`  [${mark}] ${name.padEnd(32)} ${passed}/${graded}`);
  }
  if (failures.length) {
    console.log("\nFailures:");
    for (const line of failures) console.log(`  - ${line}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  let cases = discoverCases(opts.suite);
  if (opts.tags.length && !opts.tags.includes("all")) {
    cases = cases.filter((c) => opts.tags.some((t) => c.tags.includes(t)));
  }
  if (opts.cases.length) {
    cases = cases.filter((c) => opts.cases.some((needle) => c.name.includes(needle)));
  }
  if (!cases.length) {
    console.error("No matching eval cases found.");
    process.exit(1);
  }
  if (opts.dryRun) {
    console.log(`Matched ${cases.length} cases (${cases.reduce((a, c) => a + c.graders.length, 0)} graders):`);
    for (const c of cases) {
      console.log(
        `  - ${c.name} [${c.tags.join(", ")}] (${c.graders.length} graders${c.scaffoldScript ? ", scaffold" : ""})`,
      );
    }
    return;
  }

  mkdirSync(opts.out, { recursive: true });
  const tasks = [];
  for (const testCase of cases) {
    for (let r = 1; r <= opts.runs; r++) tasks.push({ testCase, runIndex: r });
  }
  console.log(
    `Running ${tasks.length} runs across ${cases.length} cases on ${opts.model} (concurrency=${opts.concurrency})...`,
  );
  const results = await mapPool(tasks, opts.concurrency, async ({ testCase, runIndex }) => {
    const res = await executeCaseRun(testCase, runIndex, opts);
    const passed = res.graders.filter((g) => !g.skipped && g.passed).length;
    const total = res.graders.filter((g) => !g.skipped).length;
    console.log(
      `  done ${res.case} (run ${res.run}): ${passed}/${total} checks, ${res.tools} tools, ${res.words} words, ${res.durationSeconds.toFixed(1)}s`,
    );
    return res;
  });

  const reportPath = join(opts.out, "results.json");
  writeFileSync(
    reportPath,
    JSON.stringify(
      { model: opts.model, judge: opts.judge, plugin: opts.noPlugin ? null : opts.plugin, results },
      null,
      2,
    ),
  );
  printSummary(results, opts);
  console.log(`\nSaved full results to ${reportPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
