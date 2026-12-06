# Docs review (2026-12-06)

Every doc was checked against the code in `friends-mobile/`. Code and `friends-mobile/CLAUDE.md` win over any doc. All doc items are done; the code findings below are tracked with their status.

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

| # | Problem | Status |
|---|---|---|
| 1 | Six test suites imported no app code (about 130 tests) | **Deleted.** Real DB tests are still missing (see `TEST_STRATEGY.md`) |
| 2 | Drizzle migrations, `drizzle.config.ts` and `db:*` scripts were never used | **Removed.** Raw SQL in `initializeDatabase()` is the documented way; `drizzle-kit` stays in devDependencies (removing it needs a lockfile update) |
| 3 | Foreign keys declared but `PRAGMA foreign_keys` is off | **Open.** Turning it on can make existing inserts fail on real data; needs an on-device trial first |
| 4 | `relationship_history` is never written | **Open.** Needs the lifecycle UI first |
| 5 | Mention regex missed Polish letters; autocomplete listed deleted people | **Fixed** (`lib/utils/mentions.ts`, `activePeople`), with tests |
| 6 | No rate limit on AI calls | **Fixed** (`lib/ai/rate-limit.ts`, 20 calls per 60 s), with tests |
| 7 | `estimateExtractionCost` used stale prices and was unused | **Removed** |
| 8 | Self-connections and duplicate pairs (audit CN-01) | **Fixed in code** (`lib/connections/validate.ts`, with tests); no DB constraint |
| 9 | Archived and deceased people stay in active lists, no archive UI | **Open.** Product decision, see `PRD.md` open questions |

## Kept as is

`COMPETITIVE_ANALYSIS.md` (market research), `audits/CONNECTIONS_AUDIT_2026-10.md` (dated audit), `superpowers/` (design records for pets and children).
