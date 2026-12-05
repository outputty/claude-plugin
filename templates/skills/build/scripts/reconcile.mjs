#!/usr/bin/env node
/**
 * Checks every ticket a session worked on and catches up on what was left unfinished.
 *
 * Usage: node reconcile.mjs --feature <branch> [--tickets <n>,<m>] [--fix]
 *
 * The session's tickets are those in the feature branch's ledger, those a PR into it closes, and those named with
 * --tickets. Each gets a verdict: done, merged-open (closed by --fix), pr-open, claimed-no-pr, closed-unmerged,
 * no-ledger-line or idle, with the action to take. Safe to run again: --fix only closes a ticket whose PR merged.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { ticketClosedBy } from "./lib/closing.mjs";
import { classifyTicket, sessionTickets } from "./lib/reconcile.mjs";
import { print, run } from "./lib/shell.mjs";

const gh = (...args) => run("gh", args).trim();
const { values } = parseArgs({
  options: { feature: { type: "string" }, tickets: { type: "string" }, fix: { type: "boolean" } },
});
if (!values.feature) throw new Error("usage: reconcile.mjs --feature <branch> [--tickets <n>,<m>] [--fix]");
const common = run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
const ledgerFile = join(common, "outputty-feed", "ledger-" + values.feature.replace(/[^\w.-]+/g, "-") + ".md");
const ledgerText = existsSync(ledgerFile) ? readFileSync(ledgerFile, "utf8") : "";
const prs = JSON.parse(
  gh(
    "pr",
    "list",
    "--base",
    values.feature,
    "--state",
    "all",
    "--limit",
    "200",
    "--json",
    "number,state,mergedAt,body",
  ),
);
const closedBy = new Map();
for (const pr of prs) {
  const ticket = ticketClosedBy(pr.body);
  if (ticket)
    closedBy.set(ticket, [
      ...(closedBy.get(ticket) ?? []),
      { number: pr.number, state: pr.state, merged: Boolean(pr.mergedAt) },
    ]);
}
const named = (values.tickets ?? "").split(",").filter(Boolean).map(Number);
const numbers = sessionTickets(ledgerText, [...closedBy.keys()], named);
const report = numbers.map((number) => {
  const issue = JSON.parse(gh("issue", "view", String(number), "--json", "state,assignees"));
  const mine = closedBy.get(number) ?? [];
  const ticket = {
    state: issue.state,
    assignees: issue.assignees,
    inLedger: ledgerText.includes("- #" + number + " "),
  };
  return { number, prs: mine.map((pr) => pr.number), ...classifyTicket(ticket, mine) };
});
const fixed = [];
for (const entry of report.filter((item) => values.fix && item.verdict === "merged-open")) {
  const merged = closedBy.get(entry.number).find((pr) => pr.merged);
  gh(
    "issue",
    "close",
    String(entry.number),
    "--reason",
    "completed",
    "--comment",
    "Merged in #" + merged.number + " into " + values.feature + ".",
  );
  fixed.push(entry.number);
}
print({ feature: values.feature, tickets: report, fixed });
