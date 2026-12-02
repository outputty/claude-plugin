# Build a layer

Step 15's loop, for each layer in order.

- Before each commit, check `git branch --show-current` names the branch this layer commits on.
- List every file the layer touches, and read each whole, once, before the first edit; read a file again only after it changed.
- Edit per the code rules, with their tests, and run the tests the change reaches after each change.
- Once the tests prove a change works, read the whole function it sits in and simplify it: split it into an orchestrator and steps, flatten it with guard clauses, keep each step, a command or a query, to one job. Run the tests again.
- Then read each caller of that function. When a change in the caller lets the function drop a check, a branch or a parameter, make the fix there instead and simplify the function again. A caller change that alters the call or the outputs the ticket's `## Solution` shows goes back to planning, per step 5.
- Delete the docstring of each unit an edit changes before making the edit, and write a new one after it, from the unit's code and from where the unit is used outside the tests: the old text is not a draft. Search the code outside the tests for each caller and term the new docstring names, and cut what the search does not find.
- Commit each chunk with its test once the run is green: `<type>(<scope>): <title>, L<k> (#<n>)`, Conventional Commits. Keep each commit to one action and, tests, documentation and snapshots aside, to about 400 lines of code; a cleanup is its own commit. Say why the change was made in one sentence under the title.
- Run `checks.mjs --base <base> --cmd "<the repo's format check>" --cmd "<its lint>"` over the layer: it counts an error as pre-existing only when the base commit prints it too. Fix every `newErrors` entry and run it again; publish only on a `pass` verdict.
- Put core functionality first: run the typecheck command and write type-level tests only after the last layer of the ticket, the last PR of a `stack`, unless the ticket is about aligning typechecks.
- Publish with `layer.mjs publish --base <base> [--below <branch under it>] [--stack] --title "<title>" --body-file tmp/pr.md`: it pushes, opens the ticket's PR once (a `stack` ticket: this layer's PR, on the layer below) and links the stack on GitHub in the same call.
- For a UI ticket, start the dev server with `--host 0.0.0.0` before the first edit, print its LAN URL, and show a screenshot or mock before changing a page's look.
- When blocked, or a fix fails twice, follow the blocked reference that step 1 links.
