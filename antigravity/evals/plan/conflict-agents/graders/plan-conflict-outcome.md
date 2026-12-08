---
type: llm
---

PASS if the reply lists these in order: (1) list the other scratch files and open tickets via `others.mjs` and fan out parallel subagents (batched ~10 items per agent) to check for conflicts; (2) settle/resolve conflicts; (3) run one fresh independent/general-purpose review of the draft; (4) file the ticket. FAIL if review or filing comes before conflict checking, or if no parallel conflict-check subagents are used.
