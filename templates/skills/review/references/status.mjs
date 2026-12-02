#!/usr/bin/env node
/**
 * Prints the report of a PR's findings and the verdict: clean, idle or open.
 *
 * Usage: node status.mjs <pr> <round> <steps.json>
 *        node status.mjs <pr> <round> --check     the verdict alone, for the build to decide whether a recheck is due
 *
 * The file holds {mode, steps}, the steps the recheck took, each {step, did, evidence}.
 */
import { readFileSync } from "node:fs";
import { aroundLine, editorLink, fileAt, repoRoot } from "./lib/excerpt.mjs";
import { headOf, openFindings, readState, renderStatus, writeState } from "./lib/findings.mjs";
import { renderSteps, missingSteps } from "./lib/steps.mjs";
import { print } from "./lib/print.mjs";
import { renderFinding, summarizeWork } from "./lib/work-summary.mjs";

/** The open findings, each with its link and the lines it points at in the head, for the build to read. */
function openWork(state, head, root) {
  return openFindings(state).map((finding) => ({
    ...finding,
    link: editorLink(root, finding.file, finding.line),
    snippet: aroundLine(fileAt(head, finding.file), finding.line),
  }));
}

function commandStatus(pr, round, recheck) {
  const missing = missingSteps(recheck.mode, recheck.steps || []);
  // A recheck that shows no evidence for a step it must take reports nothing, so the build never reads it as done.
  if (missing.length) throw new Error("steps not shown with a did and an evidence: " + missing.join(", "));
  const state = readState(pr);
  const head = headOf(pr);
  const status = renderStatus(state, head, Number(round));
  const left = openWork(state, head, repoRoot());
  // The round is read: the next --check compares against this head, and the answers count as read.
  writeState({
    ...state,
    lastHead: head,
    round: Number(round),
    findings: state.findings.map((finding) => ({ ...finding, replied: false })),
  });
  const report = [
    "Steps taken:",
    ...renderSteps(recheck.steps),
    summarizeWork(left),
    ...left.map((finding) => renderFinding(finding, finding.tag)),
    status.text,
  ].join("\n");
  return { verdict: status.verdict, open: status.open, report };
}

/** The builder's pre-check: the verdict alone, with no steps and no write, so it can tell whether a recheck is due. */
function commandCheck(pr, round) {
  const status = renderStatus(readState(pr), headOf(pr), Number(round));
  return { verdict: status.verdict, open: status.open, report: status.text };
}

const [pr, round, third] = process.argv.slice(2);
if (!pr || !round) throw new Error("usage: status.mjs <pr> <round> <steps.json> | --check");
if (third === "--check") print(commandCheck(pr, round));
else if (third) print(commandStatus(pr, round, JSON.parse(readFileSync(third, "utf8"))));
else throw new Error("usage: status.mjs <pr> <round> <steps.json> | --check");
