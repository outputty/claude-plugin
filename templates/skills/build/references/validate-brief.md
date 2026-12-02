# The validation brief

A quick, read-only check, before a ticket is built, that it still makes sense. Work read-only: your output is the answer below. Answer in at most ten lines.

Input: the ticket number, the feature branch, and one source to check: the queue or the branch.

## The queue

1. Read the ticket: `node ~/.claude/skills/outputty-tracker/references/tickets.mjs read <n>`.
2. List the open tickets: `tickets.mjs list`. Read each ticket that names the same files, terms or blockers.
3. Does another open ticket cover, supersede, duplicate or contradict part of this one? Name it.

## The branch

1. `git fetch origin <feature>`, then `git log --oneline origin/<base>..origin/<feature>`.
2. Open each file and symbol the ticket names on `origin/<feature>`. Is a criterion already true there, or a premise of the ticket false?

## The verdict

One word, then the reason: `ok`; `outdated` (a premise or the work around it changed: say what); `done` (every criterion already holds); `duplicate of #<m>`. Give each reason as the whole sentence from the source, with the command or `file:line` that shows it.
