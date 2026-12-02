#!/usr/bin/env node
/**
 * Prints every finding of a PR's review from tmp/review-<pr>.json, with its state and the builder's answer.
 *
 * Usage: node findings.mjs <pr>
 */
import { headOf, readState } from "./lib/findings.mjs";
import { print } from "./lib/print.mjs";

export function commandFindings(pr) {
  const state = readState(pr);
  return {
    head: headOf(pr),
    pinnedHead: state.head,
    round: state.round,
    findings: state.findings.map((finding) => ({
      tag: finding.tag,
      axis: finding.axis,
      status: finding.status,
      file: finding.file,
      line: finding.line,
      claim: finding.claim,
      evidence: finding.evidence,
      change: finding.change,
      reply: finding.reply || "",
      note: finding.note || "",
    })),
  };
}

const [pr] = process.argv.slice(2);
if (!pr) throw new Error("usage: findings.mjs <pr>");
print(commandFindings(pr));
