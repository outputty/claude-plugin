#!/usr/bin/env node
/**
 * The live feed of a build: the ticket agent records each milestone, the build session reads them.
 *
 * Usage:
 *   node feed.mjs add <ticket> <event> ["<one line>"]    append a milestone: started, plan posted, layer pushed,
 *                                                        review started, review returned, recheck, docs,
 *                                                        master review, criteria, ready
 *   node feed.mjs report <ticket> <event> <file>         keep a report whole and add its milestone with the path
 *   node feed.mjs show [<ticket>] [--last <n>]           print the feed, oldest first
 *   node feed.mjs tail                                   print each new entry as it lands, for the Monitor tool
 *
 * The feed lives in the repo's git directory, shared by every worktree, so a ticket agent in its own worktree and
 * the build session read the same file.
 */
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { feedLine, formatFeed, parseFeed, reportSummary } from "./lib/feed.mjs";
import { run } from "./lib/shell.mjs";

const POLL_MS = 1000;
const common = run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
const dir = join(common, "outputty-feed");
mkdirSync(dir, { recursive: true });

function entriesOf(ticket) {
  const files = readdirSync(dir).filter((name) => name.endsWith(".jsonl") && (!ticket || name === ticket + ".jsonl"));
  return files
    .flatMap((name) => parseFeed(readFileSync(join(dir, name), "utf8")))
    .sort((a, b) => a.at.localeCompare(b.at));
}

function tail() {
  const seen = new Map();
  for (const name of readdirSync(dir)) seen.set(name, statSync(join(dir, name)).size);
  setInterval(() => {
    for (const name of readdirSync(dir).filter((file) => file.endsWith(".jsonl"))) {
      const size = statSync(join(dir, name)).size;
      const before = seen.get(name) ?? 0;
      if (size <= before) continue;
      seen.set(name, size);
      const text = readFileSync(join(dir, name), "utf8").slice(before);
      for (const entry of parseFeed(text)) console.log(formatFeed(entry));
    }
  }, POLL_MS);
}

const { positionals, values } = parseArgs({ allowPositionals: true, options: { last: { type: "string" } } });
const [command, ticket, event, text] = positionals;

/** Keeps a report file in the shared feed folder and returns its path. */
function keepReport(ticketNumber, label, file) {
  const reports = join(dir, "reports");
  mkdirSync(reports, { recursive: true });
  const kept = join(reports, ticketNumber + "-" + label.replace(/\W+/g, "-") + "-" + Date.now() + ".md");
  copyFileSync(file, kept);
  return kept;
}

if (command === "add" && ticket && event) {
  const line = feedLine(ticket, event, text, new Date().toISOString());
  appendFileSync(join(dir, Number(ticket) + ".jsonl"), line + "\n");
  console.log(formatFeed(JSON.parse(line)));
} else if (command === "report" && ticket && event && text) {
  const kept = keepReport(Number(ticket), event, text);
  const line = feedLine(
    ticket,
    event,
    reportSummary(readFileSync(kept, "utf8")) + " - report: " + kept,
    new Date().toISOString(),
  );
  appendFileSync(join(dir, Number(ticket) + ".jsonl"), line + "\n");
  console.log(formatFeed(JSON.parse(line)));
} else if (command === "show") {
  const entries = entriesOf(ticket ? Number(ticket) : "");
  const shown = values.last ? entries.slice(-Number(values.last)) : entries;
  console.log(shown.map(formatFeed).join("\n"));
} else if (command === "tail") {
  tail();
} else {
  throw new Error("usage: feed.mjs add <ticket> <event> [text] | show [<ticket>] [--last <n>] | tail");
}
