/** What became of each ticket a session worked on: closed with its PR merged, or work left to catch up on. */

/**
 * The verdict and the action for one ticket.
 * `ticket`: {state: "OPEN"|"CLOSED", assignees, inLedger}; `prs`: the PRs that close it, each {number, state, merged}.
 */
export function classifyTicket(ticket, prs) {
  const merged = prs.find((pr) => pr.merged);
  const open = prs.find((pr) => pr.state === "OPEN");
  if (ticket.state === "CLOSED") {
    // A closed ticket none of whose PRs merged was closed without its work landing.
    if (prs.length && !merged) return { verdict: "closed-unmerged", action: "reopen it, or say where the work went" };
    if (!ticket.inLedger && merged) return { verdict: "no-ledger-line", action: "add its ledger line" };
    return { verdict: "done", action: "" };
  }
  if (merged) return { verdict: "merged-open", action: "close it" };
  if (open)
    return { verdict: "pr-open", action: "merge #" + open.number + " when a go-ahead is in force, else leave it" };
  if (ticket.assignees.length) return { verdict: "claimed-no-pr", action: "send it back to planning, or release it" };
  return { verdict: "idle", action: "" };
}

/** The tickets of a session: those the ledger lists, those a PR into the feature branch closes, and those named. */
export function sessionTickets(ledgerText, closedByPrs, named) {
  const fromLedger = [...ledgerText.matchAll(/^- #(\d+) /gm)].map((match) => Number(match[1]));
  return [...new Set([...fromLedger, ...closedByPrs, ...named])].sort((a, b) => a - b);
}
