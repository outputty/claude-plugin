/** What the review records: the report the build reads back after the findings are written. */
import { firstSentence } from "./findings.mjs";
import { renderSteps } from "./steps.mjs";
import { renderFinding, summarizeWork } from "./work-summary.mjs";

/** What the build reads after a review wrote its findings: one block per finding, one line per plan finding, then the next step. */
export function postReport(findings, letter, plan = [], stepsTaken = [], first = 1) {
  const blocks = findings.map((finding, index) => renderFinding(finding, letter + (first + index)));
  const planLines = plan.map((item, index) => "P" + (index + 1) + " plan: " + firstSentence(item.claim));
  const halted = findings.some((finding) => finding.axis === "principles");
  const title =
    (halted ? "HALT - " : "") +
    findings.length +
    " finding" +
    (findings.length === 1 ? "" : "s") +
    " recorded, " +
    plan.length +
    " plan finding" +
    (plan.length === 1 ? "" : "s");
  const steps = [];
  if (halted)
    steps.push(
      "HALT: a finding breaks principles.md. Pause the ticket, send it back to planning with the finding as its Why, and return `HALT <n>` to the coordinator; planning returns it ready once the principle is settled.",
    );
  if (findings.length > 0 && !halted)
    steps.push(
      "Address every finding: a fix commit, or settle.mjs reply with one pointer, never close one. Then start a recheck at round 1.",
    );
  if (plan.length > 0)
    steps.push(
      "Amend the ticket for each P<n> that serves its goal, or defer it to a ready ticket per the tracker skill.",
    );
  if (steps.length === 0) steps.push("Nothing to address. Go on.");
  const stepLines = stepsTaken.length ? ["Steps taken:", ...renderSteps(stepsTaken)] : [];
  return [title, summarizeWork(findings), ...blocks, ...planLines, ...stepLines, "Next: " + steps.join(" ")].join("\n");
}
