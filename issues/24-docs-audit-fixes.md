# 24 — Fixes found while auditing the docs

**Status:** done
**Depends on:** none
**Priority:** P2 · **Effort:** M

## Goal
Docs were rewritten against the code (`docs/DOCS_REVIEW.md`); this issue records the code defects that surfaced and how they were closed.

## Done
- Deleted six test suites that imported no application code (about 130 tests).
- Mentions: `lib/utils/mentions.ts` (any-alphabet letters), autocomplete uses `activePeople`; tests added.
- AI calls: local sliding-window rate limit, 20 per 60 s (`lib/ai/rate-limit.ts`); tests added. Removed unused `estimateExtractionCost`.
- Connections: `findConnectionProblem` blocks self-links and duplicate pairs in the form and in `useCreateConnection` (audit CN-01); tests added.
- Removed unused drizzle-kit migrations, `drizzle.config.ts` and `db:*` scripts; schema changes ship through `initializeDatabase()`.

## Left open
- `PRAGMA foreign_keys` is off while the SQL declares cascades. Enable only after an on-device trial.
- `relationship_history` is never written.
- Archived / deceased people stay in active lists; no archive UI.
- No real database tests (in-memory SQLite).
