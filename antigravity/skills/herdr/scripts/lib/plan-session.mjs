/** Plans an Antigravity (`agy`) session in Herdr: name, tab, worktree, model, mode, and prompt. */

export const NEON_HIGH = "gemini-4-neon-high";
export const NEON_MEDIUM = "gemini-4-neon-medium";
export const CARBON_LOW = "gemini-4-carbon-low";
const MAX_GOAL_CHARS = 4000;

/** Collapses runs of whitespace and newlines to a single space. */
export function flatten(text) {
  return text.replace(/\s+/g, " ").trim();
}

/** Lowest `<repo>-builder-<k>` name not currently held by a running agent. */
export function nextBuilderName(repo, agentNames) {
  for (let k = 1; ; k++) if (!agentNames.includes(repo + "-builder-" + k)) return repo + "-builder-" + k;
}

/** Highest number `k` among the repo's builders, or 0 when none exists. */
export function lastBuilderNumber(repo, agentNames) {
  const numbers = agentNames
    .map((name) => new RegExp("^" + repo + "-builder-(\\d+)$").exec(name))
    .filter(Boolean)
    .map((match) => Number(match[1]));
  return numbers.length ? Math.max(...numbers) : 0;
}

function need(request, ...fields) {
  const missing = fields.filter((field) => !request[field] || !String(request[field]).trim());
  if (missing.length) throw new Error("the " + request.case + " case needs --" + missing.join(" and --"));
}

/** Extracts Why and What from a ticket's last `needs-planning:` comment or its title + Problem line. */
export function reasonFromTicket(ticket) {
  const marked = [...ticket.comments].reverse().find((comment) => comment.body.startsWith("needs-planning:"));
  const why = marked && /\*\*Why:\*\*\s*(.+)/.exec(marked.body)?.[1];
  const what = marked && /\*\*What:\*\*\s*(.+)/.exec(marked.body)?.[1];
  if (why && what) return { why, what };
  const problem = /##\s*Problem\s*\n+([^\n]+)/i.exec(ticket.body || "")?.[1];
  return problem ? { why: ticket.title, what: problem } : null;
}

function askForPlanSkill(args) {
  return "Follow the plan skill with these arguments: " + args + " Stay in auto mode.";
}

function planPrompt(request) {
  if (request.idea) return askForPlanSkill(flatten(request.idea));
  need(request, "ticket", "why", "what");
  const sentence = (text) => flatten(text).replace(/\.$/, "");
  return askForPlanSkill(request.ticket + " Why: " + sentence(request.why) + ". What: " + sentence(request.what) + ".");
}

const CASES = {
  build(request, repo, names) {
    need(request, "ticket", "goal", "feature");
    const prompt = [
      request.goal,
      "Feature branch: " + request.feature,
      request.goAhead ? "GO-AHEAD " + request.feature : "",
    ];
    return {
      name: nextBuilderName(repo, names),
      label: "",
      placement: "agents",
      worktree: "ticket-" + request.ticket,
      model: NEON_MEDIUM,
      effort: "medium",
      bypass: true,
      prompt: flatten(prompt.join(" ")),
    };
  },
  "build-loop"(request, repo, names) {
    need(request, "goal");
    return {
      name: nextBuilderName(repo, names),
      label: "",
      placement: "agents",
      worktree: "build-loop",
      model: NEON_MEDIUM,
      effort: "medium",
      bypass: true,
      prompt: flatten(request.goal),
    };
  },
  orchestrator(request, repo) {
    const fallback = "List the open tickets per the tracker skill and start what is buildable.";
    return {
      name: repo + "-orchestrator",
      label: "",
      placement: "agents",
      worktree: "",
      model: NEON_MEDIUM,
      effort: "",
      bypass: true,
      prompt: flatten(request.prompt || fallback),
    };
  },
  research(request) {
    need(request, "slug", "topic");
    return {
      name: "research-" + request.slug,
      label: "(research) " + request.slug,
      placement: "tab",
      worktree: "research-" + request.slug,
      model: NEON_HIGH,
      effort: "high",
      bypass: true,
      prompt: "Follow the research skill for topic: " + flatten(request.topic),
    };
  },
  plan(request) {
    const id = request.ticket || request.slug;
    need({ ...request, id }, "id");
    return {
      name: "plan-" + id,
      label: "(plan) " + id,
      placement: "tab",
      worktree: "plan-" + id,
      model: NEON_HIGH,
      effort: "",
      bypass: false,
      auto: true,
      prompt: planPrompt(request),
    };
  },
  question(request) {
    need(request, "builder", "k", "text");
    const id = request.builder + "-" + request.k;
    return {
      name: request.builder + "-ask-" + request.k,
      label: "(ask) " + id,
      placement: "tab",
      worktree: "ask-" + id,
      model: NEON_HIGH,
      effort: "",
      bypass: false,
      auto: true,
      prompt: askForPlanSkill("question " + request.k + " from " + request.builder + ": " + flatten(request.text)),
    };
  },
  proto(request) {
    const id = request.ticket || request.slug;
    need({ ...request, id }, "id");
    const subject = request.ticket ? request.ticket : flatten(request.idea || request.slug);
    return {
      name: "proto-" + id,
      label: "(proto) " + id,
      placement: "tab",
      worktree: "proto-" + id,
      model: CARBON_LOW,
      effort: "",
      bypass: true,
      prompt: "Follow the prototype skill for: " + subject,
    };
  },
};

const BUILD_CASES = ["build", "build-loop"];

/** True for sessions that plan, prototype, research, or ask a question (never builders). */
export function isPlanningSession(agentName) {
  return /^(plan|proto|research)/.test(agentName) || /-ask-\d+$/.test(agentName);
}

/** Prevents a planning session from spawning a build session. */
export function forbidBuildFrom(caseName, ownName) {
  if (BUILD_CASES.includes(caseName) && ownName && isPlanningSession(ownName))
    throw new Error("a planning session never starts a build: " + ownName + " files its ticket and stops");
}

/** Builds the session descriptor for `request`, validating required fields and goal length. */
export function planSession(request, repo, agentNames) {
  const make = CASES[request.case];
  if (!make) throw new Error("unknown case " + request.case + ", expected " + Object.keys(CASES).join("|"));
  const session = make(request, repo, agentNames);
  if (session.prompt.startsWith("/goal") && session.prompt.length > MAX_GOAL_CHARS)
    throw new Error("the goal line is " + session.prompt.length + " characters; keep it under " + MAX_GOAL_CHARS);
  return session;
}

/** Returns CLI arguments passed to `agy` after `--` in `herdr agent start --kind agy`. */
export function agyArgs(session) {
  const args = [];
  if (session.bypass) args.push("--dangerously-skip-permissions");
  if (session.auto) args.push("--mode", "auto");
  if (session.model) args.push("--model", session.model);
  if (session.effort) args.push("--effort", session.effort);
  args.push("-i", session.prompt);
  return args;
}
