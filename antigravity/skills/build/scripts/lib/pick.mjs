/** Which of the listed tickets the build starts now, and why each other one waits or goes back. */

/**
 * Splits tickets into the ones to start now and the ones to skip, each with its reason.
 *
 * The first ticket that can be built is taken, and so is each later one that shares no path with a ticket already
 * taken, because two tickets that edit one path cannot run in parallel.
 *
 * Args:
 *   infos: the tickets in build order, each { number, closed, onFeature, openBlockers, gone, paths }.
 *
 * Returns:
 *   { take: number[], skip: { ticket, reason, why }[] }; reason is "done", "blocked", "outdated" or "overlap".
 *
 * Examples:
 *   orchestratePick([{ number: 1, closed: false, onFeature: false, openBlockers: [], gone: [], paths: ["a.ts"] }])
 *   // { take: [1], skip: [] }
 */
export function orchestratePick(infos) {
  const decisions = decideTickets(infos);
  return { take: takenNumbers(decisions), skip: skippedEntries(decisions) };
}

/** Decides each ticket in order against the tickets taken before it. */
function decideTickets(infos) {
  const decisions = [];
  for (const info of infos) {
    const takenBefore = decisions.filter((decision) => !decision.rejection).map((decision) => decision.info);
    decisions.push({ info, rejection: findRejection(info, takenBefore) });
  }
  return decisions;
}

/** The numbers of the tickets with no rejection. */
function takenNumbers(decisions) {
  return decisions.filter((decision) => !decision.rejection).map((decision) => decision.info.number);
}

/** One entry per rejected ticket, with its reason and why. */
function skippedEntries(decisions) {
  return decisions
    .filter((decision) => decision.rejection)
    .map((decision) => ({ ticket: decision.info.number, ...decision.rejection }));
}

/** The reason a ticket cannot start now, or null when it can. */
function findRejection(info, takenBefore) {
  // A closed ticket, or one a merged PR on the feature branch closes, has nothing left to build.
  if (info.closed || info.onFeature) return { reason: "done", why: "closed, or its PR merged into the feature branch" };
  // An open blocker means the ticket is not buildable yet, so it waits.
  if (info.openBlockers.length) return { reason: "blocked", why: "open blockers " + listNumbers(info.openBlockers) };
  // A path the plan read that is gone from the feature branch breaks a premise, so planning decides.
  if (info.gone.length) return { reason: "outdated", why: info.gone.join(", ") + " gone from the feature branch" };
  const overlap = findOverlap(info, takenBefore);
  // Two tickets that edit one path cannot run in parallel without a merge conflict, so the later one waits.
  if (overlap) return { reason: "overlap", why: overlap.path + " is also in #" + overlap.ticket };
  return null;
}

/** The first path the ticket shares with an earlier taken ticket, and that ticket's number; null when none. */
function findOverlap(info, takenBefore) {
  for (const other of takenBefore) {
    const path = info.paths.find((candidate) => other.paths.includes(candidate));
    if (path) return { path, ticket: other.number };
  }
  return null;
}

/** Writes ticket numbers as "#1, #2". */
function listNumbers(numbers) {
  return numbers.map((number) => "#" + number).join(", ");
}
