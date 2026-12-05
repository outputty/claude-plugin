#!/usr/bin/env node
/**
 * Records what a ticket delivered, in one line, in the body of the feature branch's PR.
 *
 * Usage: node ledger.mjs add <ticket> "<what it delivered, one line>" --feature <branch>
 *
 * The line is kept in the git directory too, so a batch whose PR is not open yet loses nothing; the PR body's
 * "Built" section is rewritten from it whenever the PR exists. Running it again for a ticket replaces its line.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { replaceSection, upsertLine } from "./lib/ledger.mjs";
import { print, run } from "./lib/shell.mjs";

const { positionals, values } = parseArgs({ allowPositionals: true, options: { feature: { type: "string" } } });
const [command, ticket, line] = positionals;
if (command !== "add" || !ticket || !line || !values.feature) {
  throw new Error('usage: ledger.mjs add <ticket> "<one line>" --feature <branch>');
}
const common = run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
const dir = join(common, "outputty-feed");
mkdirSync(dir, { recursive: true });
const file = join(dir, "ledger-" + values.feature.replace(/[^\w.-]+/g, "-") + ".md");
const ledger = upsertLine(existsSync(file) ? readFileSync(file, "utf8") : "", ticket, line);
writeFileSync(file, ledger);
const prs = JSON.parse(run("gh", ["pr", "list", "--head", values.feature, "--state", "open", "--json", "number,body"]));
if (prs.length) {
  const body = replaceSection(prs[0].body || "", "Built", ledger);
  const bodyFile = join(dir, "pr-body.md");
  writeFileSync(bodyFile, body);
  run("gh", ["pr", "edit", String(prs[0].number), "--body-file", bodyFile]);
}
print({ ticket: Number(ticket), pr: prs[0]?.number ?? null, ledger: ledger.trim().split("\n") });
