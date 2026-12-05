#!/usr/bin/env node
/**
 * Lists what a plan's draft is checked against before it is filed: the other planning sessions' scratch files and every
 * open ticket, ten to a line.
 *
 * Usage: node others.mjs <plans-dir> <own-slug>
 *
 * Prints one JSON array per line, each item "plan <path>" or "ticket #<n> <title>".
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const LINE_SIZE = 10;
const USAGE = "usage: others.mjs <plans-dir> <own-slug>";

/**
 * Lists the scratch files of the other planning sessions: each holds a draft.
 *
 * Args:
 *   plansDir: the folder that holds the scratch files.
 *   ownSlug: the running session's scratch file name, without `.md`, which is left out.
 *
 * Returns:
 *   One "plan <path>" item per other scratch file; none when the folder does not exist.
 */
export function listOtherPlans(plansDir, ownSlug) {
  // A first plan in a project has no folder yet, and there is nothing to conflict with.
  if (!existsSync(plansDir)) return [];
  return readdirSync(plansDir)
    .filter((name) => name.endsWith(".md") && name !== ownSlug + ".md")
    .sort()
    .map((name) => "plan " + join(plansDir, name));
}

/**
 * Lists every open ticket, `parked` and `needs-planning` included.
 *
 * Returns:
 *   One "ticket #<n> <title>" item per open ticket.
 *
 * Raises:
 *   Error: when `gh` fails, because a check that cannot read the tickets must not pass.
 */
export function listOpenTickets() {
  const json = execFileSync("gh", ["issue", "list", "--state", "open", "--limit", "500", "--json", "number,title"], {
    encoding: "utf8",
  });
  return JSON.parse(json).map((ticket) => "ticket #" + ticket.number + " " + ticket.title);
}

/** Splits items into lines of at most `size`. */
export function chunk(items, size) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, line) =>
    items.slice(line * size, (line + 1) * size),
  );
}

/** Prints each line of items as one JSON array. */
function printLines(lines) {
  for (const line of lines) console.log(JSON.stringify(line));
}

/**
 * Reads the folder and the tickets, and prints the items the draft is checked against.
 *
 * Raises:
 *   Error: when a plans folder or slug is missing, since the draft cannot be told from the others without them.
 */
export function orchestrateOthers(plansDir, ownSlug) {
  // Without the folder and the slug the script cannot tell the running draft from the others.
  if (!plansDir || !ownSlug) throw new Error(USAGE);
  const items = [...listOtherPlans(plansDir, ownSlug), ...listOpenTickets()];
  printLines(chunk(items, LINE_SIZE));
}

/** Tells whether this file is the one node was started with, also through a symlink. */
function isMainModule() {
  return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
}

if (isMainModule()) orchestrateOthers(...process.argv.slice(2));
