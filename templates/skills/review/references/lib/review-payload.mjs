/** What the review records: the report the build reads back after the findings are written. */
import { firstSentence } from "./findings.mjs";
import { renderSteps } from "./steps.mjs";
import { renderFinding, summarizeWork } from "./work-summary.mjs";

/** What the build reads after a review wrote its findings: one block per finding, one line per plan finding, then the next step. */
export function postReport(findings, letter, plan = [], stepsTaken = [], first = 1) {
  const blocks = findings.map((finding, index) => renderFinding(finding, letter + (first + index)));
  const planLines = plan.map((item, index) => "P" + (index + 1) + " plan: " + firstSentence(item.claim));
  const title =
    findings.length +
    " finding" +
    (findings.length === 1 ? "" : "s") +
    " recorded, " +
    plan.length +
    " plan finding" +
    (plan.length === 1 ? "" : "s");
  const steps = [];
  if (findings.length > 0)
    steps.push(
      "Address every finding: a fix commit, or settle.mjs reply with one pointer, never close one. Then start a recheck at round 1.",
    );
  if (plan.length > 0)
    steps.push("File each P<n> as a needs-planning ticket per the tracker skill and start its own plan session.");
  if (steps.length === 0) steps.push("Nothing to address. Go on.");
  const stepLines = stepsTaken.length ? ["Steps taken:", ...renderSteps(stepsTaken)] : [];
  return [title, summarizeWork(findings), ...blocks, ...planLines, ...stepLines, "Next: " + steps.join(" ")].join("\n");
}
