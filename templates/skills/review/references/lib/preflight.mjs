/** The decisions made from a PR's commits: the pre-flight stops. */
/** The build's own commit limit: a commit over it holds more than one action's worth of code lines. */
export const MAX_COMMIT_CODE_LINES = 400;

export function isBlob(commit) {
  return commit.codeLines > MAX_COMMIT_CODE_LINES;
}

/** The pre-flight: the commits over the commit limit, and those whose message has no body. */
export function preflightStops(commits) {
  const blobs = commits.filter(isBlob).map((commit) => commit.sha);
  const noWhy = commits.filter((commit) => !commit.hasBody).map((commit) => commit.sha);
  const reasons = [];
  if (blobs.length) reasons.push("is over " + MAX_COMMIT_CODE_LINES + " code lines: " + blobs.join(", "));
  if (noWhy.length) reasons.push("message has no why in its body: " + noWhy.join(", "));
  return { shas: [...new Set([...blobs, ...noWhy])], reason: reasons.join("; ") };
}

/** What the build reads after a pre-flight stop. */
export function stopReport(stops) {
  return {
    report: "Pre-flight stopped the review: " + stops.reason,
    next: "Split these commits: reset each, redo it as separate commits each with its why in the message body, push, then start the review again.",
  };
}
