---
name: eval
description: Measures changes to Antigravity rules or skills against the Outputty eval suite using agy -p, comparing with-plugin vs empty control or candidate variants. Use when benchmarking or slimming instructions.
---

# eval

Run `node antigravity/scripts/eval.mjs` against any subset of eval cases (`claude/evals/` and `claude/templates/skills/*/evals/`) on any Antigravity model (`--model gemini-4-neon-medium`, etc.).

## Steps

- [ ] 1. Preview matched cases with `--dry-run`: `node antigravity/scripts/eval.mjs --tag <tags> --dry-run`.
- [ ] 2. Run an empty control (`--no-plugin`) first when deciding whether a rule or skill earns its tokens: `node antigravity/scripts/eval.mjs --no-plugin --tag <tags> --model gemini-4-neon-medium --out tmp/agy-eval-empty`.
- [ ] 3. Run the candidate plugin (`--plugin antigravity`) on the exact same cases and compare score, tool calls, tokens, and word count per check.
- [ ] 4. Keep a rule or skill line only when it fixes a failure seen under `--no-plugin` (or measurably cuts tool calls without regressions).
