# Docs review (2026-12-06)

Every doc was checked against the code in `friends-mobile/`. Code and `friends-mobile/CLAUDE.md` win over any doc. All items from the first pass are now done.

## Removed (still in git history)

| File | Why |
|---|---|
| `TASKS.md` | Plan for an Express + PostgreSQL + Prisma stack; replaced by `HANDOFF.md` and `issues/` |
| `docs/SYSTEM_AUDIT.md` | Aug 2026 audit; its findings are fixed (see `issues/`) |
| `BUILD_GUIDE.md`, `QUICK_BUILD.md` | Duplicated `friends-mobile/docs/BUILD_APK.md` |
| `AI_MODEL_SELECTION.md`, `QUICK_START_AI_MODELS.md` | Described Claude 3.5 Sonnet; code uses `claude-haiku-4-5` and Gemini |
| `FIGMA_DESIGN_GUIDE.md` | Wireframes of the old design; replaced by the `fz` system |
| `PERFORMANCE_BENCHMARKS.md` | One-off numbers from the inert test suites |
| `SECURITY_REPORT.md` | Reported "76 SQL injection tests" that never touch the database; replaced by `SECURITY.md` |

## Rewritten against the code

| Doc | Main correction |
|---|---|
| `RELATION_USAGE_GUIDE.md` | 13 relation types, not 20; status / intensity / assertion axes; diet chips |
| `RELATION_METADATA_SCHEMAS.md` | Metadata is free-form JSON; per-type schemas never existed |
| `EXAMPLE_STORIES_AND_RELATIONS.md` | Examples use the real types |
| `DATABASE_CONSTRAINTS.md` | Enums are TypeScript-only; no foreign keys or CHECKs at runtime |
| `AI_EXTRACTION_STRATEGY.md` | Real pipeline, thresholds, brain dump; cost constants flagged stale |
| `CONFLICT_DETECTION.md` | Food-database engine was never built; three real layers documented |
| `CONNECTIONS.md` | Asymmetry solved by type and `describeConnection`, not by an inverse column |
| `RELATIONSHIP_LIFECYCLE.md` | Implemented vs schema-only; archive, memorial, history log are not built |
| `VISUALIZATION_AND_EXAMPLES.md` | Now documents the real graph |
| `AI_ERROR_HANDLING.md` | Real retry values; fallback, partial results and rate limiting not implemented |
| `AGENT_MENTION_REFERENCE.md` | Real resolution rules and regex limits |
| `TEST_STRATEGY.md` | 371 tests; six suites test nothing real |
| `SQLITE_DRIZZLE_GUIDE.md`, `DATABASE_SCHEMA_FINAL.md` | Schema ships through raw SQL, drizzle migrations are not applied |
| `../PRD.md` | Now a product overview of what exists |
| `../README.md`, `docs/README.md` | Current stack, tracking table, index |

## Problems in the code that the docs uncovered

Not fixed here (docs-only pass); worth issues:

1. **Inert test suites.** `sql-injection`, `relation-validation`, `crud-operations`, `search-filter`, `edge-cases-stress` and `AppIntegration-test` import no app code (about 120 tests). Replace with real in-memory SQLite tests.
2. **Schema management.** Raw `CREATE TABLE`/`ALTER TABLE` in `initializeDatabase()` is the real source of truth; the drizzle-kit migrations and the `schema.ts` indexes are not applied. Either adopt drizzle migrations or delete `lib/db/migrations/` and the `db:*` scripts.
3. **Foreign keys off.** `REFERENCES ... ON DELETE CASCADE` is declared but `PRAGMA foreign_keys` is not enabled.
4. **`relationship_history` is never written.**
5. **Mention regex** `/@(\w+)/` misses Polish letters and multi-word names (`components/story/MentionTextInput.tsx`); the autocomplete also lists deleted people.
6. **Rate limiting** for AI calls (`lib/ai/ai-service.ts:482`).
7. **`estimateExtractionCost`** uses Claude 3.5 Sonnet prices.
8. **Self-connections and duplicate pairs** are not blocked (audit CN-01).
9. **Archived and deceased people** stay in active lists; archiving has no UI.

## Kept as is

`COMPETITIVE_ANALYSIS.md` (market research), `audits/CONNECTIONS_AUDIT_2026-10.md` (dated audit), `superpowers/` (design records for pets and children).
