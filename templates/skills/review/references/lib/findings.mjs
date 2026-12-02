/** The review's findings of one PR, kept in tmp/review-<pr>.json, and the verdict a round reaches. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { run } from "./github.mjs";

export const statePath = (pr) => "tmp/review-" + pr + ".json";

/** The first sentence of a text, cut to one line. */
export function firstSentence(text) {
  return text.split("\n")[0].split(". ")[0].slice(0, 160);
}

/** The PR's findings: {pr, head, lastHead, round, findings}, each finding open or closed. */
export function readState(pr) {
  if (!existsSync(statePath(pr))) throw new Error("no findings for PR " + pr + ": the master review writes them first");
  return JSON.parse(readFileSync(statePath(pr), "utf8"));
}

export function writeState(state) {
  mkdirSync("tmp", { recursive: true });
  writeFileSync(statePath(state.pr), JSON.stringify(state, null, 2) + "\n");
}

/** The head commit of the PR's branch. */
export function headOf(pr) {
  return run("gh", ["pr", "view", String(pr), "--json", "headRefOid", "--jq", ".headRefOid"]).trim();
}

/** The findings no recheck has closed. */
export const openFindings = (state) => state.findings.filter((finding) => finding.status === "open");

/** True when a fix commit landed since the last round, or the builder answered an open finding the recheck has not read. */
export function hasNewWord(state, head) {
  if (head !== state.lastHead) return true;
  return openFindings(state).some((finding) => finding.replied);
}

/** True for a finding that breaks principles.md, which no fix by the builder settles. */
export const isPrinciples = (finding) => finding.axis === "principles";

export function decideVerdict(open, changed, halted = false) {
  // Nothing is open, so the review is done.
  if (open === 0) return "clean";
  // An open principles finding with no word since stops the build: only planning settles it, so no recheck would read anything new.
  if (halted && !changed) return "halt";
  // No fix and no answer since the last round, so a recheck would read what it already read.
  if (!changed) return "idle";
  return "open";
}

/** What the build does for a verdict. */
export function nextStep(verdict, open, round) {
  if (verdict === "halt")
    return "HALT: a finding breaks principles.md. Pause the ticket and send it back to planning; planning returns it ready once the principle is settled.";
  if (verdict === "clean") return "Every finding is closed. Go on.";
  if (verdict === "idle")
    return (
      "Nothing changed on the " +
      open +
      " open findings since the last round. Start no recheck: fix a finding, answer it with settle.mjs reply, or send each decision to a question session, then run status again."
    );
  return "Address what is still open, then start a recheck at round " + (round + 1) + ".";
}

/** One line per finding: its state, its tag, its place and the builder's last word. */
export function describeFinding(finding) {
  const word = finding.reply || finding.note || firstSentence(finding.claim);
  return finding.status + " " + finding.tag + " " + finding.file + ":" + finding.line + " - " + firstSentence(word);
}

export function renderStatus(state, head, round) {
  const open = openFindings(state).length;
  const halted = openFindings(state).some(isPrinciples);
  const verdict = decideVerdict(open, hasNewWord(state, head), halted);
  const title = "Findings: " + state.findings.length + " in all, " + open + " open, verdict " + verdict;
  return {
    verdict,
    open,
    text: [title, ...state.findings.map(describeFinding), "Next: " + nextStep(verdict, open, round)].join("\n"),
  };
}
