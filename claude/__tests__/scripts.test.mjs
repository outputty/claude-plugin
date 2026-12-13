import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, test } from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = join(ROOT, "..");
const BUILD = join(ROOT, "templates/skills/build/scripts");
const TRACKER = join(ROOT, "templates/skills/tracker/references");
const HERDR = join(ROOT, "skills/herdr/scripts");
const load = (path) => import(path);
const node = (script, args, options = {}) =>
  execFileSync("node", [script, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options });

function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), "scripts-test-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  writeFileSync(join(dir, "a.txt"), "one\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  return { dir, git };
}

describe("the herdr session script starts each case by its rules", () => {
  const session = (args) => JSON.parse(node(join(HERDR, "session.mjs"), [...args, "--dry-run", "--repo", "shop"]));

  test("a plan session for a ticket carries its Why and What, and a bare one is refused", () => {
    const started = session([
      "plan",
      "--ticket",
      "1769",
      "--why",
      "a ruling is open",
      "--what",
      "decide it",
      "--agents",
      "x",
    ]);
    assert.equal(started.name, "plan1769");
    assert.deepEqual(started.args.slice(-1), [
      "Run the outputty-plan skill with the Skill tool and these arguments: 1769 Why: a ruling is open. What: decide it. Stay in auto mode: no plan mode, no ExitPlanMode.",
    ]);
    // The plan and question sessions start in auto mode, and a typed /plan would turn plan mode on.
    assert.equal(started.args.includes("bypassPermissions"), false);
    assert.deepEqual(
      started.args.slice(started.args.indexOf("--permission-mode"), started.args.indexOf("--permission-mode") + 2),
      ["--permission-mode", "auto"],
    );
    assert.equal(started.args.at(-1).startsWith("/plan"), false);
    // A ticket with neither a send-back comment nor a Problem line has no reason to give.
    const dir = mkdtempSync(join(tmpdir(), "empty-ticket-"));
    writeFileSync(join(dir, "t.json"), JSON.stringify({ title: "T", body: "", comments: [] }));
    assert.throws(
      () => session(["plan", "--ticket", "1769", "--agents", "x", "--ticket-file", join(dir, "t.json")]),
      /needs --why and --what/,
    );
  });

  test("a builder takes the lowest free number, in the agents tab, in bypass mode, with its feature branch", () => {
    const started = session([
      "build",
      "--ticket",
      "5",
      "--goal",
      "/goal ticket #5 is built",
      "--feature",
      "feature/x",
      "--go-ahead",
      "--agents",
      "shop-builder-1,shop-orchestrator",
    ]);
    assert.equal(started.name, "shop-builder-2");
    assert.equal(started.placement, "agents");
    assert.deepEqual(started.args, [
      "--worktree",
      "ticket-5",
      "--permission-mode",
      "bypassPermissions",
      "--model",
      "sonnet",
      "--effort",
      "medium",
      "/goal ticket #5 is built Feature branch: feature/x GO-AHEAD feature/x",
    ]);
  });

  test("a question session is named after its builder and runs in the default mode", () => {
    const started = session([
      "question",
      "--builder",
      "shop-builder-1",
      "--k",
      "3",
      "--text",
      "Cast  here?\nor later?",
      "--agents",
      "x",
    ]);
    assert.equal(started.name, "shop-builder-1-ask-3");
    assert.equal(
      started.args.at(-1),
      "Run the outputty-plan skill with the Skill tool and these arguments: question 3 from shop-builder-1: Cast here? or later? Stay in auto mode: no plan mode, no ExitPlanMode.",
    );
  });

  test("a plan for a ticket takes its Why and What from the ticket, so its prompt is never bare", async () => {
    const lib = await load(join(HERDR, "lib/plan-session.mjs"));
    const marked = {
      title: "T",
      body: "",
      comments: [{ body: "hi" }, { body: "needs-planning:\n**Why:** a ruling is open\n**What:** decide it" }],
    };
    assert.deepEqual(lib.reasonFromTicket(marked), { why: "a ruling is open", what: "decide it" });
    const plain = { title: "Cursor paths", body: "## Problem\n\nA nested path is refused.\n", comments: [] };
    assert.deepEqual(lib.reasonFromTicket(plain), { why: "Cursor paths", what: "A nested path is refused." });
    assert.equal(lib.reasonFromTicket({ title: "T", body: "", comments: [] }), null);
    const dir = mkdtempSync(join(tmpdir(), "ticket-"));
    writeFileSync(join(dir, "t.json"), JSON.stringify(marked));
    const started = JSON.parse(
      node(join(HERDR, "session.mjs"), [
        "plan",
        "--ticket",
        "9",
        "--ticket-file",
        join(dir, "t.json"),
        "--dry-run",
        "--repo",
        "shop",
        "--agents",
        "x",
      ]),
    );
    assert.equal(
      started.args.at(-1),
      "Run the outputty-plan skill with the Skill tool and these arguments: 9 Why: a ruling is open. What: decide it. Stay in auto mode: no plan mode, no ExitPlanMode.",
    );
  });

  test("a planning session never starts a build", async () => {
    const lib = await load(join(HERDR, "lib/plan-session.mjs"));
    assert.throws(() => lib.forbidBuildFrom("build", "plan1769"), /never starts a build/);
    assert.throws(() => lib.forbidBuildFrom("build-loop", "shop-builder-1-ask-3"), /never starts a build/);
    // A builder, the orchestrator and the repo's own session may start builds.
    for (const own of ["shop-builder-1", "shop-orchestrator", "shop", undefined]) lib.forbidBuildFrom("build", own);
    lib.forbidBuildFrom("plan", "plan1769");
  });

  test("a session whose agent exists is not started again, and a goal over 4000 characters is refused", () => {
    assert.equal(session(["orchestrator", "--agents", "shop-orchestrator"]).status, "exists");
    assert.throws(
      () => session(["build-loop", "--goal", "/goal " + "x".repeat(4000), "--agents", "x"]),
      /keep it under 4000/,
    );
  });
});

describe("the build scripts read state and do only what is missing", () => {
  test("a stack's chain, its base and its restack plan come from the PRs' own base branches", async () => {
    const chain = await load(join(BUILD, "lib/chain.mjs"));
    const prs = [
      { number: 3, headRefName: "l3", baseRefName: "l2" },
      { number: 1, headRefName: "l1", baseRefName: "feature/x" },
      { number: 2, headRefName: "l2", baseRefName: "l1" },
    ];
    assert.deepEqual(
      chain.chainFrom(prs, "l3", "feature/x").map((pr) => pr.number),
      [1, 2, 3],
    );
    assert.equal(chain.bottomBase(prs, "l3"), "feature/x");
    assert.deepEqual(chain.restackPlan(chain.chainFrom(prs, "l3", "feature/x"), "l1"), [
      { branch: "l2", onto: "l1" },
      { branch: "l3", onto: "l2" },
    ]);
    assert.throws(() => chain.chainFrom(prs, "l3", "main"), /no open PR for branch feature\/x/);
  });

  test("checks tells a new error from one the base commit already prints", () => {
    const { dir, git } = tempRepo();
    const checks = (command) => {
      try {
        return JSON.parse(node(join(BUILD, "checks.mjs"), ["--base", "HEAD", "--cmd", command], { cwd: dir }));
      } catch (error) {
        return JSON.parse(error.stdout);
      }
    };
    assert.equal(checks("echo fine").verdict, "pass");
    // The same error at the base is not new.
    assert.equal(checks("echo 'error: old'; exit 1").results[0].status, "pre-existing only");
    // A file only the head has makes an error the base never printed.
    writeFileSync(join(dir, "bad"), "");
    const fresh = checks("test -e bad && echo 'error: bad file' && exit 1; exit 0");
    assert.equal(fresh.verdict, "fail");
    assert.deepEqual(fresh.results[0].newErrors, ["error: bad file"]);
    assert.ok(git("status", "--short").length > 0);
  });

  test("a merged PR finishes the ticket its body closes, which GitHub leaves open on a feature branch", async () => {
    const closing = await load(join(BUILD, "lib/closing.mjs"));
    assert.equal(closing.ticketClosedBy("Fix.\n\nCloses #1575 <!-- top PR only -->"), 1575);
    assert.equal(closing.ticketClosedBy("resolves #12"), 12);
    assert.equal(closing.ticketClosedBy("Mentions #9 only"), null);
    assert.equal(closing.ticketClosedBy(""), null);
    const layer = readFileSync(join(BUILD, "layer.mjs"), "utf8");
    assert.match(layer, /"issue", "close"|"issue",\s*"close"/);
  });

  test("the feed records each milestone, shared by every worktree, and shows them oldest first", () => {
    const { dir } = tempRepo();
    const feed = (...args) => node(join(BUILD, "feed.mjs"), args, { cwd: dir });
    assert.match(feed("add", "7", "started", "claimed"), /#7 started: claimed/);
    feed("add", "7", "review returned", "3 things to change in 2 files");
    feed("add", "9", "started");
    assert.throws(() => feed("add", "7", "napping"), /unknown event napping/);
    const lines = feed("show", "7").trim().split("\n");
    assert.equal(lines.length, 2);
    assert.match(lines[1], /#7 review returned: 3 things to change in 2 files$/);
    assert.equal(feed("show", "--last", "1").trim().split("\n").length, 1);
  });

  test("the ledger keeps one line per ticket, in ticket order, and rewrites its section of a PR body", async () => {
    const ledger = await load(join(BUILD, "lib/ledger.mjs"));
    let text = ledger.upsertLine("", 9, "second");
    text = ledger.upsertLine(text, 3, "first");
    text = ledger.upsertLine(text, 9, "second, revised");
    assert.equal(text, "- #3 first\n- #9 second, revised\n");
    assert.equal(ledger.replaceSection("Body\n", "Built", text), "Body\n\n## Built\n\n" + text);
    assert.equal(
      ledger.replaceSection("Body\n\n## Built\n\nold\n\n## Next\n\nx\n", "Built", text),
      "Body\n\n## Built\n\n" + text + "\n## Next\n\nx\n",
    );
  });

  test("reconcile gives each ticket of a session a verdict and an action", async () => {
    const lib = await load(join(BUILD, "lib/reconcile.mjs"));
    const pr = (number, state, merged) => ({ number, state, merged });
    const ticket = (state, assignees = [], inLedger = true) => ({ state, assignees, inLedger });
    assert.equal(lib.classifyTicket(ticket("CLOSED"), [pr(1, "MERGED", true)]).verdict, "done");
    assert.equal(lib.classifyTicket(ticket("OPEN"), [pr(1, "MERGED", true)]).verdict, "merged-open");
    assert.equal(lib.classifyTicket(ticket("OPEN"), [pr(2, "OPEN", false)]).verdict, "pr-open");
    assert.equal(lib.classifyTicket(ticket("OPEN", ["me"]), []).verdict, "claimed-no-pr");
    assert.equal(lib.classifyTicket(ticket("OPEN"), []).verdict, "idle");
    assert.equal(lib.classifyTicket(ticket("CLOSED"), [pr(3, "CLOSED", false)]).verdict, "closed-unmerged");
    assert.equal(lib.classifyTicket(ticket("CLOSED", [], false), [pr(1, "MERGED", true)]).verdict, "no-ledger-line");
    assert.deepEqual(lib.sessionTickets("- #9 b\n- #3 a\n", [3, 12], [5]), [3, 5, 9, 12]);
  });

  test("cleanup removes a review's worktree and folders, and a rerun finds nothing", () => {
    const { dir, git } = tempRepo();
    mkdirSync(join(dir, "tmp/review-7-evidence"), { recursive: true });
    git("worktree", "add", "--detach", join(dir, "tmp/review-7"), "HEAD");
    const first = JSON.parse(node(join(BUILD, "cleanup.mjs"), ["7"], { cwd: dir }));
    assert.equal(first.removed.length, 2);
    assert.equal(existsSync(join(dir, "tmp/review-7")), false);
    assert.deepEqual(JSON.parse(node(join(BUILD, "cleanup.mjs"), ["7"], { cwd: dir })).removed, []);
  });

  test("drift reads the draft commit and the paths a ticket names, and classifies each", async () => {
    const body = await load(join(BUILD, "lib/ticket-body.mjs"));
    const text = "- Drafted against: `abc1234`\nSee `src/a.ts:12`, `src/a.ts`, `README.md` and `--flag`.";
    assert.equal(body.draftedAgainst(text), "abc1234");
    assert.deepEqual(body.pathsIn(text), ["src/a.ts", "README.md"]);
    assert.equal(body.classifyPath(false, ""), "gone");
    assert.equal(body.classifyPath(true, " a | 2 +-"), "changed");
    assert.equal(body.classifyPath(true, ""), "unchanged");
  });
});

describe("the tracker scripts order tickets, refuse a blank send-back and label each ticket with its feature", () => {
  const ticket = (number, extra) => ({
    number,
    title: "t" + number,
    createdAt: "2026-0" + number,
    labels: ["ready"],
    assignees: [],
    openBlockers: [],
    prs: [],
    ...extra,
  });

  test("buildable tickets come first by priority, and the goal lines match references/goal-lines.md", async () => {
    const order = await load(join(TRACKER, "lib/order.mjs"));
    const tickets = [
      ticket(1, { labels: ["ready", "priority:low"] }),
      ticket(2, { labels: [] }),
      ticket(3, { labels: ["ready", "priority:high"] }),
      ticket(4, { openBlockers: [9] }),
      ticket(5),
    ];
    assert.deepEqual(
      order.orderTickets(tickets).map((entry) => entry.number),
      [3, 5, 1, 4, 2],
    );
    assert.equal(order.statusOf(tickets[3]), "blocked by #9");
    assert.equal(order.statusOf(tickets[2]), "buildable · priority:high");
    const lines = readFileSync(join(TRACKER, "goal-lines.md"), "utf8");
    const goal = order.goalLines([3]);
    assert.ok(lines.includes(goal.loop));
    assert.ok(lines.includes(goal.one.replace("#3", "#<n>").replace("/build 3", "/build <n>")));
  });

  test("a send-back needs both parts, and a plan prompt carries them", async () => {
    const body = await load(join(TRACKER, "lib/ticket.mjs"));
    assert.throws(() => body.sendBackComment("a reason", "  "), /needs a Why and a What/);
    assert.equal(body.sendBackComment("r.", "w."), "needs-planning:\n**Why:** r.\n**What:** w.");
    assert.equal(
      body.planPrompt("7", "r.", "w"),
      "Run the outputty-plan skill with the Skill tool and these arguments: 7 Why: r. What: w. Stay in auto mode: no plan mode, no ExitPlanMode.",
    );
    assert.equal(body.baseOf("- Base: `prototype/x`"), "prototype/x");
    assert.equal(body.baseOf("no base"), "main");
  });

  test("show me tickets lists the features with a buildable ticket now, the most buildable first", async () => {
    const order = await load(join(TRACKER, "lib/order.mjs"));
    const tickets = [
      ticket(1, { labels: ["ready", "feature:kernel"] }),
      ticket(2, { labels: ["ready", "feature:kernel"], openBlockers: [1] }),
      ticket(3, { labels: ["ready", "feature:cli"] }),
      ticket(4, { labels: ["ready", "feature:cli"] }),
      ticket(5, { labels: ["needs-planning", "feature:docs"] }),
      ticket(6, { labels: ["ready"] }),
    ];
    const { features, waiting } = order.unblockedFeatures(tickets);
    assert.deepEqual(order.renderFeatures(features).split("\n\n"), [
      "1. feature/cli   2 buildable of 2 open",
      "2. feature/kernel   1 buildable of 2 open · 1 blocked",
      "3. no feature label   1 buildable of 1 open",
    ]);
    // feature/docs has nothing buildable now, so it is only counted.
    assert.equal(waiting, 1);
  });

  test("a ticket is labelled with the feature it targets, and a tag without one is refused", async () => {
    const ticket = await load(join(TRACKER, "lib/ticket.mjs"));
    assert.equal(ticket.featureLabel("feature/consistency-pass"), "feature:consistency-pass");
    assert.throws(() => ticket.featureLabel("feature/"), /needs the feature it targets/);
    assert.throws(() => node(join(TRACKER, "tickets.mjs"), ["tag", "12"]), /tag <n> --feature <branch>/);
  });
});

describe("the build picks tickets by facts a script reads", () => {
  test("it takes the first buildable ticket and each later one that shares no path, and says why it skips the rest", async () => {
    const { orchestratePick } = await load(join(BUILD, "lib/pick.mjs"));
    const ticket = (number, over = {}) => ({
      number,
      closed: false,
      onFeature: false,
      openBlockers: [],
      gone: [],
      paths: ["src/" + number + ".ts"],
      ...over,
    });
    const picked = orchestratePick([
      ticket(1),
      ticket(2, { paths: ["src/1.ts"] }),
      ticket(3, { closed: true }),
      ticket(4, { openBlockers: [9] }),
      ticket(5, { gone: ["src/save.ts"] }),
      ticket(6, { onFeature: true }),
      ticket(7),
    ]);
    assert.deepEqual(picked.take, [1, 7]);
    assert.deepEqual(
      picked.skip.map((entry) => [entry.ticket, entry.reason]),
      [
        [2, "overlap"],
        [3, "done"],
        [4, "blocked"],
        [5, "outdated"],
        [6, "done"],
      ],
    );
  });
});

describe("every script a skill names exists", () => {
  test("the build, ticket and tracker skills name only scripts that sit in a scripts or references folder", () => {
    const folders = [BUILD, TRACKER, HERDR];
    const skills = ["build", "ticket", "tracker"];
    const files = skills.flatMap((name) =>
      [
        join(ROOT, "templates/skills", name, "SKILL.md"),
        ...(existsSync(join(ROOT, "templates/skills", name, "references"))
          ? readdirSync(join(ROOT, "templates/skills", name, "references"))
              .filter((entry) => entry.endsWith(".md"))
              .map((entry) => join(ROOT, "templates/skills", name, "references", entry))
          : []),
      ].filter((path) => existsSync(path)),
    );
    const known = new Set(folders.flatMap((folder) => readdirSync(folder)));
    const named = new Set(
      files.flatMap((path) => [...readFileSync(path, "utf8").matchAll(/\b([\w-]+\.mjs)\b/g)].map((match) => match[1])),
    );
    assert.deepEqual(
      [...named].filter((name) => !known.has(name)),
      [],
    );
  });
});
