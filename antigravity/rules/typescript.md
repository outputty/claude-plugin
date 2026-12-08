---
trigger: glob
globs: "**/*.ts, **/*.tsx, **/*.mts"
description: TypeScript assertions, TSDoc, testing, and non-obvious type rules.
---

# TypeScript

- **Validation & narrowing**: parse unchecked input once at the public entry (e.g., Zod); use `asserts value is T` or `node:assert` for invariants, type guards (`value is T`) when both outcomes are valid, and refactor types instead of `as unknown as T` or `!`.
- **TSDoc**: use `/** ... */` with a plain-English opening explaining **why** the unit exists and an `@example`; add `@param`, `@returns`, or `@throws` only for constraints or semantics the TypeScript signature does not already show.
- **Tests**: run targeted tests (`vitest run --sinceLastRun` or `vitest related <files> --run`) after edits; run the full suite only for overarching changes.
- **Type traps**: place `@ts-expect-error` directly above the failing line; treat `TS2578` as a broken negative probe; declare callbacks returning `void` / `Promise<void>`; wrap indexed-access conditional types as `[T[K]] extends [U]` to avoid unintended distribution; attach `.catch(() => {})` to promises awaited later; use `return await` inside `await using`; omit `baseUrl` for TS 7 (`TS5102`).
