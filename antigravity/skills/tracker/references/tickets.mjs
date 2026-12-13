#!/usr/bin/env node
/**
 * Lists, reads, claims and sends back tickets.
 *
 * Usage:
 *   node tickets.mjs features                   the features with a buildable ticket now, the most buildable first
 *   node tickets.mjs list [--feature <branch>]  open, unparked tickets in build order, with the goal lines; only that feature's when named
 *   node tickets.mjs tag <n> --feature <branch>   label a ticket feature:<slug> for the feature/<slug> it targets
 *   node tickets.mjs list --parked              the parked tickets alone
 *   node tickets.mjs park <n>                   label it parked, so no list, pick or build shows it
 *   node tickets.mjs unpark <n>                 remove the parked label, keeping the others
 *   node tickets.mjs read <n>                   one ticket: body, labels, comments, open blockers, base, draft commit
 *   node tickets.mjs claim <n>                  assign it to you
 *   node tickets.mjs send-back <n> --why <text> --what <text>
 *                                               label it needs-planning, post the Why and What, print the plan prompt
 *
 * Why it exists: the pick, the claim and the send-back were hand-typed gh calls, and a send-back once opened a plan
 * session with no reason in it. Every command is safe to run again.
 */
import { parseArgs } from "node:util";
import { goalLines, isBuildable, orderTickets, renderFeatures, renderList, unblockedFeatures } from "./lib/order.mjs";
import { baseOf, featureLabel, hasHowToValidate, planPrompt, sendBackComment } from "./lib/ticket.mjs";
import { print, run } from "./lib/shell.mjs";

const gh = (...args) => run("gh", args).trim();
const json = (...args) => JSON.parse(gh(...args));

function openBlockers(number) {
  return gh(
    "api",
    "repos/{owner}/{repo}/issues/" + number + "/dependencies/blocked_by",
    "--jq",
    '.[] | select(.state == "open") | .number',
  )
    .split("\n")
    .filter(Boolean)
    .map(Number);
}

function openTickets(onlyParked, feature) {
  const byFeature = feature ? ["--label", featureLabel(feature)] : [];
  const issues = json(
    "issue",
    "list",
    "--state",
    "open",
    "--limit",
    "200",
    ...byFeature,
    "--json",
    "number,title,labels,assignees,createdAt",
  );
  const prs = json("pr", "list", "--state", "all", "--limit", "200", "--json", "number,title,state");
  const isParked = (issue) => issue.labels.some((label) => label.name === "parked");
  const parkedCount = issues.filter(isParked).length;
  const shown = issues.filter((issue) => isParked(issue) === onlyParked);
  const tickets = shown.map((issue) => ({
    number: issue.number,
    title: issue.title,
    createdAt: issue.createdAt,
    labels: issue.labels.map((label) => label.name),
    assignees: issue.assignees.map((person) => person.login),
    // A parked ticket is listed by its label alone, so its blockers cost no call.
    openBlockers: onlyParked ? [] : openBlockers(issue.number),
    prs: prs.filter((pr) => pr.title.includes("#" + issue.number)),
  }));
  return { tickets, parkedCount };
}

function list(onlyParked, feature) {
  const { tickets, parkedCount } = openTickets(onlyParked, feature);
  const ordered = orderTickets(tickets);
  const buildable = ordered.filter(isBuildable).map((ticket) => ticket.number);
  const parked = parkedCount + " parked: ask for them with `tickets.mjs list --parked`";
  return { list: renderList(ordered), buildable, goal: goalLines(buildable), ...(onlyParked ? {} : { parked }) };
}

function features() {
  const { features, waiting } = unblockedFeatures(openTickets(false).tickets);
  return { features: renderFeatures(features), waiting: "features with no buildable ticket: " + waiting };
}

function tag(number, feature) {
  const label = featureLabel(feature);
  // A feature's first ticket needs its label created; --force keeps a rerun safe.
  gh("label", "create", label, "--color", "1d76db", "--force");
  gh("issue", "edit", number, "--add-label", label);
  return { ticket: Number(number), label };
}

function park(number) {
  gh("label", "create", "parked", "--color", "d4c5f9", "--force");
  gh("issue", "edit", number, "--add-label", "parked");
  return { ticket: Number(number), parked: true };
}

function unpark(number) {
  gh("issue", "edit", number, "--remove-label", "parked");
  return { ticket: Number(number), parked: false };
}

function read(number) {
  const issue = json("issue", "view", number, "--json", "number,title,body,labels,assignees,comments");
  return {
    number: issue.number,
    title: issue.title,
    labels: issue.labels.map((label) => label.name),
    assignees: issue.assignees.map((person) => person.login),
    openBlockers: openBlockers(number),
    base: baseOf(issue.body),
    hasHowToValidate: hasHowToValidate(issue.body),
    stack: issue.labels.some((label) => label.name === "stack"),
    body: issue.body,
    comments: issue.comments.map((comment) => comment.body),
  };
}

function sendBack(number, why, what) {
  const body = sendBackComment(why, what);
  const comments = json("issue", "view", number, "--json", "comments").comments;
  // The same comment twice would tell the plan session nothing new, so a rerun skips it.
  const posted = comments.some((comment) => comment.body === body);
  if (!posted) gh("issue", "comment", number, "--body", body);
  gh("issue", "edit", number, "--add-label", "needs-planning", "--remove-label", "ready", "--remove-assignee", "@me");
  return { ticket: Number(number), commented: !posted, prompt: planPrompt(number, why, what) };
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    why: { type: "string" },
    what: { type: "string" },
    parked: { type: "boolean" },
    feature: { type: "string" },
  },
});
const [command, number] = positionals;
if (command === "features") print(features());
else if (command === "list") print(list(values.parked === true, values.feature));
else if (command === "tag" && number && values.feature) print(tag(number, values.feature));
else if (command === "park" && number) print(park(number));
else if (command === "unpark" && number) print(unpark(number));
else if (command === "read" && number) print(read(number));
else if (command === "claim" && number) {
  gh("issue", "edit", number, "--add-assignee", "@me");
  print({ ticket: Number(number), claimed: true });
} else if (command === "send-back" && number) print(sendBack(number, values.why ?? "", values.what ?? ""));
else
  throw new Error(
    "usage: tickets.mjs features | list [--parked] [--feature <branch>] | tag <n> --feature <branch> | park <n> | unpark <n> | read <n> | claim <n> | send-back <n> --why <text> --what <text>",
  );
