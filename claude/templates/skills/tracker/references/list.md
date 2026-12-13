# The feature list and the ticket list

`tickets.mjs features` prints one line per feature with a buildable ticket now and a blank line, the most buildable first, in this shape.

```text
1. feature/<slug>                   3 buildable of 7 open · 2 blocked · 1 needs-planning

2. no feature label                 1 buildable of 1 open
```

It ends with the count of features with no buildable ticket. A feature's tickets print as follows.

The list prints one line per ticket and a blank line, in this shape.

```text
1. #<n> <title>                     buildable · priority:high

2. #<n> <title>                     blocked by #<m>

3. #<n> <title>                     In Progress · 2 open PRs, 1 merged

4. #<n> <title>                     needs-planning
```

The list leaves out parked tickets and ends with their count; `tickets.mjs list --parked` prints them in the same shape, each with the status `parked`.

A ticket whose body shows a call or an output gets its before/after in its own fence under its line.
