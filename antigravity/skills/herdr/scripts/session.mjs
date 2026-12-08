#!/usr/bin/env node
/**
 * Starts an Antigravity (`agy`) session in Herdr for one case:
 * build, build-loop, orchestrator, research, plan, question, or proto.
 *
 * Usage: node session.mjs <case> [--ticket n] [--idea text] [--slug s] [--topic t] [--why text] [--what text]
 *                         [--goal line] [--feature branch] [--go-ahead] [--builder name] [--k n]
 *                         [--text question] [--prompt text] [--dry-run] [--repo name] [--agents a,b]
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { agyArgs, forbidBuildFrom, lastBuilderNumber, planSession, reasonFromTicket } from "./lib/plan-session.mjs";
import { findPaneId, shell } from "./lib/herdr.mjs";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    ticket: { type: "string" },
    idea: { type: "string" },
    slug: { type: "string" },
    topic: { type: "string" },
    why: { type: "string" },
    what: { type: "string" },
    goal: { type: "string" },
    feature: { type: "string" },
    "go-ahead": { type: "boolean" },
    builder: { type: "string" },
    k: { type: "string" },
    text: { type: "string" },
    prompt: { type: "string" },
    "dry-run": { type: "boolean" },
    repo: { type: "string" },
    agents: { type: "string" },
    "ticket-file": { type: "string" },
  },
});

const request = { case: positionals[0], ...values, goAhead: values["go-ahead"] };
const git = (...args) => shell("git", args).trim();
const repo = values.repo || basename(dirname(git("rev-parse", "--path-format=absolute", "--git-common-dir")));
const listed = values.agents !== undefined ? null : JSON.parse(shell("herdr", ["agent", "list"])).result.agents;
const agents = listed ? listed.map((agent) => agent.name).filter(Boolean) : values.agents.split(",").filter(Boolean);
const own = listed?.find((agent) => agent.pane_id === process.env.HERDR_PANE_ID)?.name;
forbidBuildFrom(request.case, own);

if (request.case === "plan" && request.ticket && !(request.why && request.what)) {
  const ticket = values["ticket-file"]
    ? JSON.parse(readFileSync(values["ticket-file"], "utf8"))
    : JSON.parse(shell("gh", ["issue", "view", request.ticket, "--json", "title,body,comments"]));
  const reason = reasonFromTicket({ ...ticket, comments: ticket.comments || [] });
  Object.assign(request, {
    ...reason,
    ...(request.why && { why: request.why }),
    ...(request.what && { what: request.what }),
  });
}

const session = planSession(request, repo, agents);
const args = agyArgs(session);

function ensureWorktree(toplevel, worktreeName) {
  if (!worktreeName) return toplevel;
  const dir = join(toplevel, ".agents/worktrees", worktreeName);
  if (existsSync(dir)) return dir;
  mkdirSync(dirname(dir), { recursive: true });
  shell("git", ["fetch", "origin", "main"]);
  shell("git", ["worktree", "add", dir, "-b", worktreeName, "origin/main"]);
  return dir;
}

function startAgent(pane) {
  shell("herdr", ["agent", "start", session.name, "--kind", "agy", "--pane", pane, "--", ...args]);
}

function isListed() {
  return JSON.parse(shell("herdr", ["agent", "list"])).result.agents.some((agent) => agent.name === session.name);
}

function placeIn(workspace, cwd) {
  const create = (label) =>
    findPaneId(
      JSON.parse(
        shell("herdr", ["tab", "create", "--workspace", workspace, "--cwd", cwd, "--label", label, "--no-focus"]),
      ),
      "root_pane",
    );
  if (session.placement === "tab") return create(session.label);
  const ownAgent = (name) => listed.find((agent) => agent.name === name && agent.workspace_id === workspace);
  const orchestrator = ownAgent(repo + "-orchestrator");
  if (!orchestrator || session.name === repo + "-orchestrator") return create("(agents)");
  const last = lastBuilderNumber(repo, agents);
  const from = last ? ownAgent(repo + "-builder-" + last) : orchestrator;
  const direction = last ? "down" : "right";
  return findPaneId(
    JSON.parse(shell("herdr", ["pane", "split", from.pane_id, "--direction", direction, "--cwd", cwd, "--no-focus"])),
    "pane",
    from.pane_id,
  );
}

if (!process.env.HERDR_ENV && !values["dry-run"]) {
  console.log("not in Herdr; run: agy " + args.map((arg) => JSON.stringify(arg)).join(" "));
} else if (agents.includes(session.name)) {
  console.log(JSON.stringify({ status: "exists", name: session.name }, null, 2));
} else if (values["dry-run"]) {
  console.log(
    JSON.stringify(
      {
        status: "dry-run",
        kind: "agy",
        name: session.name,
        placement: session.placement,
        label: session.label,
        worktree: session.worktree,
        args,
      },
      null,
      2,
    ),
  );
} else {
  const toplevel = git("rev-parse", "--show-toplevel");
  const cwd = ensureWorktree(toplevel, session.worktree);
  const pane = placeIn(process.env.HERDR_WORKSPACE_ID, cwd);
  startAgent(pane);
  if (!isListed()) startAgent(pane);
  console.log(JSON.stringify({ status: isListed() ? "started" : "failed", name: session.name, pane, cwd }, null, 2));
}
