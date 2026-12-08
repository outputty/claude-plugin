/** The live feed of a build: one short line per milestone of a ticket, appended as the ticket agent reaches it. */

export const EVENTS = [
  "started",
  "plan posted",
  "layer pushed",
  "review started",
  "review returned",
  "recheck",
  "docs",
  "master review",
  "criteria",
  "ready",
];

/** One feed entry as a JSON line; an event the feed does not know is the caller's error. */
export function feedLine(ticket, event, text, at) {
  if (!EVENTS.includes(event)) throw new Error("unknown event " + event + ", expected " + EVENTS.join("|"));
  return JSON.stringify({ at, ticket: Number(ticket), event, text: text || "" });
}

/** The line of a report that says how much work is left, else its first line. */
export function reportSummary(text) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.find((line) => line.startsWith("Work left:")) ?? lines[0] ?? "";
}

/** The line the build prints for an entry: the time, the ticket, the event and its text. */
export function formatFeed(entry) {
  const time = entry.at.slice(11, 19);
  return time + " #" + entry.ticket + " " + entry.event + (entry.text ? ": " + entry.text : "");
}

/** The entries of a feed file's text, oldest first; a torn last line is ignored. */
export function parseFeed(text) {
  return text
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
}
