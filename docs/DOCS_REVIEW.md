# Docs review (2026-12-06)

Each doc was checked against the code in `friends-mobile/`. Code and `friends-mobile/CLAUDE.md` win over any doc.

## Removed (in git history)

| File | Why |
|---|---|
| `../TASKS.md` | Pre-implementation plan for Express + PostgreSQL + Prisma; replaced by `HANDOFF.md` and `issues/` |
| `SYSTEM_AUDIT.md` | Aug 2026 audit; every finding fixed (see `issues/`) |
| `BUILD_GUIDE.md`, `QUICK_BUILD.md` | Duplicates of `friends-mobile/docs/BUILD_APK.md` (current, covers local and EAS builds) |
| `AI_MODEL_SELECTION.md`, `QUICK_START_AI_MODELS.md` | Describe Claude 3.5 Sonnet (`claude-3-5-sonnet-20241022`); code uses `claude-haiku-4-5` and `gemini-2.5-flash-lite` (`lib/ai/ai-service.ts`) |
| `FIGMA_DESIGN_GUIDE.md` | Wireframes for the old Paper-based design; replaced by the `fz` design system (`lib/design/tokens.ts`) |
| `PERFORMANCE_BENCHMARKS.md` | One-off results from "129 tests" era; the suite has 368 tests now |

## Fixed in this pass

- `DATABASE_SCHEMA_FINAL.md`: migrations path is `lib/db/migrations/`, not `drizzle/`
- `SQLITE_DRIZZLE_GUIDE.md`: stack versions (expo-sqlite 58, drizzle 0.45)
- `docs/README.md`: index rebuilt for the remaining files

## To change (not done yet)

| File | Problem | Action |
|---|---|---|
| `RELATION_USAGE_GUIDE.md`, `RELATION_METADATA_SCHEMAS.md`, `EXAMPLE_STORIES_AND_RELATIONS.md`, `DATABASE_CONSTRAINTS.md`, `AI_EXTRACTION_STRATEGY.md` | Describe **20** relation types. Code has **13** (`ALLOWED_RELATION_TYPES` in `lib/constants/relations.ts`: DOES, AVOIDS, LIKES, DISLIKES, HAS, LIVES_IN, IS, CAN, DID, STRUGGLES_WITH, WANTS, KNOWS, HAS_IMPORTANT_DATE) | Rewrite against the 13 types, cut the rest. ~150 KB, biggest cleanup left |
| `VISUALIZATION_AND_EXAMPLES.md` | Says "8 core relations", "hierarchical ontology", Phase 1 web visualisation. The real graph is `app/network.tsx` + `lib/graph/*` (Skia + d3-force) | Replace with a short doc on the graph, or delete |
| `RELATIONSHIP_LIFECYCLE.md` | Large design doc. Schema has `archived`, `deceased`, `merged` statuses and a status-history enum, so part is implemented | Compare with `schema.ts`; keep what is implemented, delete the rest |
| `CONNECTIONS.md` | "Current state" section predates the connections audit and the pet/child work | Update, or fold into `docs/audits/CONNECTIONS_AUDIT_2026-10.md` |
| `CONFLICT_DETECTION.md` | Check it matches `lib/ai/extraction.ts` | Verify, trim |
| `AI_ERROR_HANDLING.md` | "Rate Limiting (TODO)" section; model names may be stale | Update or implement rate limiting (`ai-service.ts:482`) |
| `SECURITY_REPORT.md` | Only covers SQL injection tests. Missing: Argon2id secrets, session unlock, biometrics | Rename/extend to a real security overview |
| `TEST_STRATEGY.md` | Counts and priorities from the early suite | Refresh numbers |
| `COMPETITIVE_ANALYSIS.md` | Market research, not tied to code | Keep as is |
| `AGENT_MENTION_REFERENCE.md` | @mention syntax; check it matches the current parser | Verify |
| `../PRD.md` | Original web/PostgreSQL vision, bannered as such | Trim to a current product description, or leave as a record |
| `superpowers/` | Plan and spec for pet/child connections (done) | Keep as design records |
