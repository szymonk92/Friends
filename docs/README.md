# FriendZ — Documentation

AI-powered social memory manager. All app code lives in `friends-mobile/`.

---

## Quick Start

```bash
cd friends-mobile
npm install
npm run android     # or ios / web
npm run ci          # typecheck + lint + test before committing
```

---

## Active Docs

### Database & Storage
| Doc | Purpose |
|-----|---------|
| [DATABASE_SCHEMA_FINAL.md](DATABASE_SCHEMA_FINAL.md) | Table overview (source of truth: `lib/db/schema.ts`) |
| [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md) | Where rules are enforced: enums, soft delete, uniqueness, known gaps |
| [SQLITE_DRIZZLE_GUIDE.md](SQLITE_DRIZZLE_GUIDE.md) | SQLite + Drizzle patterns, how schema changes really ship |

### AI & Extraction
| Doc | Purpose |
|-----|---------|
| [AI_EXTRACTION_STRATEGY.md](AI_EXTRACTION_STRATEGY.md) | Pipeline: context, people resolution, auto-accept thresholds, brain dump |
| [AI_ERROR_HANDLING.md](AI_ERROR_HANDLING.md) | Retry, error classification, what is not implemented |
| [CONFLICT_DETECTION.md](CONFLICT_DETECTION.md) | Three conflict layers and the review flow |

### Relations & Relationships
| Doc | Purpose |
|-----|---------|
| [RELATION_USAGE_GUIDE.md](RELATION_USAGE_GUIDE.md) | Decision tree for the 13 relation types |
| [RELATION_METADATA_SCHEMAS.md](RELATION_METADATA_SCHEMAS.md) | Free-form metadata JSON and the keys features use |
| [RELATIONSHIP_LIFECYCLE.md](RELATIONSHIP_LIFECYCLE.md) | Implemented vs schema-only lifecycle features |
| [CONNECTIONS.md](CONNECTIONS.md) | Person-to-person links and asymmetric display |
| [EXAMPLE_STORIES_AND_RELATIONS.md](EXAMPLE_STORIES_AND_RELATIONS.md) | Worked examples of extraction output |
| [VISUALIZATION_AND_EXAMPLES.md](VISUALIZATION_AND_EXAMPLES.md) | The network graph: data, layout, gestures |
| [AGENT_MENTION_REFERENCE.md](AGENT_MENTION_REFERENCE.md) | @mention syntax, resolution rules, limits |

### Build & Testing
Build guide: [`friends-mobile/docs/BUILD_APK.md`](../friends-mobile/docs/BUILD_APK.md).

| Doc | Purpose |
|-----|---------|
| [TEST_STRATEGY.md](TEST_STRATEGY.md) | What the 307 tests cover (real SQL, injection), mutation workflow, next priorities |
| [MUTANTS.md](MUTANTS.md) | Mutation-testing report: which deliberate DB bugs the tests catch |
| [SECURITY.md](SECURITY.md) | Security overview: secrets, keys, data flows, open items |

### Product
| Doc | Purpose |
|-----|---------|
| [COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md) | Market landscape and differentiation |

---

See [DOCS_REVIEW.md](DOCS_REVIEW.md) for which docs are stale and what is left to rewrite.
