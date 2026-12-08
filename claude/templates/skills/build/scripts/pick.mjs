#!/usr/bin/env node
/**
 * Picks the tickets the build starts now, by mechanical checks only.
 *
 * Usage: node pick.mjs --feature <branch> <ticket> [<ticket> ...]
 *
 * Give the tickets in build order. Prints { take, skip }: each skipped ticket is "done", "blocked", "outdated" or
 * "overlap". Send an "outdated" ticket back to planning; the others wait or are already finished.
 *
 * Why it exists: two Sonnet agents read the queue and the branch for every ticket and cost a turn each; a closed
 * ticket, an open blocker, a gone path and a shared path are facts a script reads.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { orchestratePick } from "./lib/pick.mjs";
import { pathsIn } from "./lib/ticket-body.mjs";
import { print, run } from "./lib/shell.mjs";

const DRIFT_SCRIPT = fileURLToPath(new URL("./drift.mjs", import.meta.url));
const USAGE = "usage: pick.mjs --feature <branch> <ticket> [<ticket> ...]";

/** Runs a `gh` command and returns its trimmed output. */
function runGh(...args) {
  return run("gh", args).trim();
}

/**
 * Reads the feature branch and the ticket numbers from the command line.
 *
 * Raises:
 *   Error: when the feature branch or every ticket is missing, since there is nothing to pick without them.
 */
function parseArguments(argv) {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { feature: { type: "string" } },
  });
  // Without a feature branch there is nothing to check a ticket against.
  if (!values.feature) throw new Error(USAGE);
  // Without a ticket there is nothing to pick.
  if (!positionals.length) throw new Error(USAGE);
  return { feature: values.feature, tickets: positionals.map(Number) };
}

/** Reads a ticket's body and state. */
function readIssue(ticket) {
  return JSON.parse(runGh("issue", "view", String(ticket), "--json", "body,state"));
}

/** Reads the numbers of the open tickets that block this one. */
function readOpenBlockers(ticket) {
  const openOnly = '.[] | select(.state == "open") | .number';
  const output = runGh("api", "repos/{owner}/{repo}/issues/" + ticket + "/dependencies/blocked_by", "--jq", openOnly);
  return output.split("\n").filter(Boolean).map(Number);
}

/** Reads the bodies of the PRs already merged into the feature branch. */
function readMergedBodies(feature) {
  const output = runGh("pr", "list", "--base", feature, "--state", "merged", "--limit", "200", "--json", "body");
  return JSON.parse(output).map((pr) => pr.body);
}

/** Reads the paths the ticket names that are gone from the feature branch, using drift.mjs. */
function readGonePaths(ticket, feature) {
  const output = execFileSync(process.execPath, [DRIFT_SCRIPT, String(ticket), "--base", feature], {
    encoding: "utf8",
  });
  return JSON.parse(output)
    .paths.filter((entry) => entry.state === "gone")
    .map((entry) => entry.path);
}

/** Tells whether any merged PR body closes the ticket ("Closes #n", "Fixes #n" or "Resolves #n"). */
function isClosedByMergedPr(ticket, mergedBodies) {
  const closing = new RegExp("\\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\\s+#" + ticket + "\\b", "i");
  return mergedBodies.some((body) => closing.test(body));
}

/** Gathers the facts that decide whether one ticket can start. */
function orchestrateTicketFacts(ticket, feature, mergedBodies) {
  const issue = readIssue(ticket);
  return {
    number: ticket,
    closed: issue.state === "CLOSED",
    onFeature: isClosedByMergedPr(ticket, mergedBodies),
    openBlockers: readOpenBlockers(ticket),
    gone: readGonePaths(ticket, feature),
    paths: pathsIn(issue.body),
  };
}

/** Gathers the facts of every listed ticket, in the order given. */
function readTicketFacts(tickets, feature) {
  const mergedBodies = readMergedBodies(feature);
  return tickets.map((ticket) => orchestrateTicketFacts(ticket, feature, mergedBodies));
}

/** Reads the command line, gathers each ticket's facts and returns the pick. */
export function orchestrateBuildPick(argv) {
  const { feature, tickets } = parseArguments(argv);
  const facts = readTicketFacts(tickets, feature);
  return orchestratePick(facts);
}

print(orchestrateBuildPick(process.argv.slice(2)));
