/** The batch's ledger: one line per built ticket, kept in the body of the feature branch's PR. */

/** The ledger text with the line for `ticket` added, or replaced when it already has one; lines stay in ticket order. */
export function upsertLine(ledger, ticket, line) {
  const prefix = "- #" + ticket + " ";
  const lines = ledger.split("\n").filter((entry) => entry && !entry.startsWith(prefix));
  lines.push(prefix + line.replace(/\s+/g, " ").trim());
  return lines.sort((a, b) => Number(/#(\d+)/.exec(a)[1]) - Number(/#(\d+)/.exec(b)[1])).join("\n") + "\n";
}

/** The body with the section under `heading` set to `content`, added at the end when the body has no such section. */
export function replaceSection(body, heading, content) {
  const marker = "## " + heading;
  const start = body.indexOf(marker);
  if (start < 0) return body.trimEnd() + "\n\n" + marker + "\n\n" + content;
  const next = body.indexOf("\n## ", start + marker.length);
  const after = next < 0 ? "" : body.slice(next);
  return body.slice(0, start) + marker + "\n\n" + content + after;
}
