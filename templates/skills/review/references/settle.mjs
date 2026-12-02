#!/usr/bin/env node
/**
 * Settles one finding in tmp/review-<pr>.json: close it, keep it open with a note, reopen it, or record the builder's answer.
 *
 * Usage: node settle.mjs close|keep|reopen|reply <pr> <tag> [text]
 *
 *   close   marks the finding closed, with the source that shows it fixed (the recheck only)
 *   keep    leaves the finding open, with what is still wrong (the recheck only)
 *   reopen  marks a closed finding open again (the recheck only)
 *   reply   records the builder's one pointer on an open finding, for the next recheck to read
 */
import { readState, writeState } from "./lib/findings.mjs";
import { print } from "./lib/print.mjs";

const COMMANDS = {
  close: (finding, text) => Object.assign(finding, { status: "closed", note: text, replied: false }),
  keep: (finding, text) => Object.assign(finding, { status: "open", note: text, replied: false }),
  reopen: (finding, text) => Object.assign(finding, { status: "open", note: text }),
  reply: (finding, text) => Object.assign(finding, { reply: text, replied: true }),
};

const [command, pr, tag, text = ""] = process.argv.slice(2);
if (!COMMANDS[command] || !pr || !tag) throw new Error("usage: settle.mjs close|keep|reopen|reply <pr> <tag> [text]");
const state = readState(pr);
const finding = state.findings.find((candidate) => candidate.tag === tag);
if (!finding) throw new Error("no finding " + tag + " in PR " + pr);
COMMANDS[command](finding, text);
writeState(state);
print({ [command]: tag, status: finding.status });
