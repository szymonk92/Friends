# Test Strategy

State on 2026-12-07: **32 suites, 307 tests, all passing** (`npm run test` in `friends-mobile/`; `npm run ci` = typecheck + lint + tests). Jest 30 with `ts-jest`, Node environment, no React Native Testing Library.

## What Jest runs

`jest.config.js` only picks up `lib/**/__tests__`, `store/**/__tests__` and `components/**/__tests__/*-test.tsx`. **`app/` and `hooks/` are excluded** (`modulePathIgnorePatterns`), so screens and TanStack Query hooks have no automated tests. Business logic is therefore kept in plain `lib/` modules on purpose (`lib/graph`, `lib/connections`, `lib/people`, `lib/crypto`, `lib/utils`), and hooks stay thin wrappers around them.

Time zone matters: tests run in `Europe/Warsaw` (see `jest.globalSetup.js`) to catch UTC+ date bugs. `d3-*` is mapped to UMD builds because the ESM builds do not load under Jest. `jest.setup.js` defines `__DEV__` because the logger reads it.

## Real SQL tests (`lib/db/__tests__/*.sql.test.ts`)

These run the app's **real** `initializeDatabase()` SQL and **real** Drizzle queries on a real SQLite engine, Node's built-in `node:sqlite` in memory (Node 22.5 or newer; it prints an experimental warning). `helpers/expo-sqlite-shim.ts` stands in for `expo-sqlite`; each file starts with `jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'))` and calls `freshDb()` in `beforeEach` for an empty database.

| Suite | What it proves |
|---|---|
| `schema-sql` | all 15 tables exist; every column in `schema.ts` exists in the real SQL and the reverse; init is idempotent; defaults (role, tier, status, review status) |
| `upgrade-sql` | an install missing the late columns gets them back with data kept; first run on an empty database already has the conflict columns |
| `filters.sql` | `activePeople`, `visiblePeople`, `archivedPeople` over deleted, merged, archived, expected and other users' people |
| `archive.sql` | archive and restore set and clear status, reason and date; guards (self, deleted, merged, twice, other user); listing order and count; nothing attached is lost; archived names stay reserved |
| `delete.sql` | soft delete cascades to links in both directions, reminders (cancelled), contact events and pending proposals; touches no one else |
| `injection.sql` | classic payloads (stacked statements, tautologies, UNION, comments, blind, NUL) stored verbatim, never executed, never leak another user's rows; LIKE wildcards are literal in @mention search |

Writing a new one: put DB logic in `lib/`, seed with `helpers/seed.ts` (`freshDb`, `addPerson`, `addConnection`, ...), assert with real queries or `helpers/testDb.ts` (raw `rows`, `count`, `columnNames`).

These tests already paid off: they found that a fresh install lacked the `pending_extractions` conflict columns until the second launch.

## Mutation testing

`npm run mutants` (in `friends-mobile/`) applies each mutant from `scripts/mutation/mutants.json` (one small deliberate bug in a source file), runs the DB and connection tests, and restores the file. A mutant is **killed** when a test fails and **survived** when everything still passes, which is a gap in the tests. The report is written to [MUTANTS.md](MUTANTS.md) and `scripts/mutation/results.json`; the command exits 1 if any mutant survives, so it can gate a release.

Add a mutant for each new rule in `lib/people`, `lib/db` or `lib/connections`: pick an exact text that occurs once, say what bug it introduces, and run `npm run mutants -- <ID>`. It takes about 8 s per mutant, so the full run is a few minutes and is not part of `npm run ci`. Mutants that TypeScript rejects count as killed but are marked "compile", a weaker signal.

## Suites that test pure logic

| Area | Suites |
|---|---|
| Crypto (secrets) | `lib/crypto/__tests__/{aead,password-kdf,session}` |
| AI parsing, providers, rate limit | `lib/ai/__tests__/{ai-service,story-extraction,brain-dump-diff,rate-limit}` |
| Relations and diet rules | `lib/constants/__tests__/{relations,diet}` |
| Connections and graph | `lib/connections/__tests__/{describeConnection,validate}`, `lib/graph/__tests__/{layout,suggestions}` |
| Dates and formatting | `lib/utils/__tests__/{toDateText,flexibleDateText,flexiblePrecision,format,json,fileUri,mentions}` |
| Notifications | `lib/notifications/__tests__/birthday-reminders` |
| Export | `lib/export/__tests__/obsidianExport` |
| People and social | `lib/people/__tests__/{entityFilter,notes}`, `lib/social/__tests__/socialLinks` |
| Settings store | `store/__tests__/useSettings` |

## Removed suites

Six suites imported no application code: they defined their own helpers inside the test file and asserted on those (`sql-injection`, `relation-validation`, `crud-operations`, `search-filter`, `edge-cases-stress`, `AppIntegration-test`). They were about 130 of the old 371 tests, passed whatever the app did, and were deleted in Dec 2026. Older figures such as "129 tests", "76 SQL injection tests" or "search in 1 ms for 10k records" described those helpers, not the app.

## Priorities (what to test next)

1. **Hooks without a React renderer:** move the remaining DB logic out of `hooks/` into `lib/` (extraction, conflicts and import/export are done: `story-extraction.sql.test.ts`, `json-backup.sql.test.ts`) and cover it with the same real-SQL setup.
2. **Extraction processing:** `processExtractionResults` and `shouldAutoAccept` thresholds: duplicate skipping, conflict queueing, auto-accept versus review.
3. **Conflict resolution:** `useAcceptNewConflict` / `useAcceptBothConflict` (old relation becomes `past`, no double insert on a double tap).
4. **Import/export round trip** (`hooks/useDataExport.ts`): exported JSON re-imports to the same data, CSV escaping, UTC dates.
5. **Foreign keys:** a test that turns `PRAGMA foreign_keys` on and runs the suites, to find out what would break before enabling it in the app.
6. **Notification rescheduling** when a birthday is edited, the person is archived or deleted (issue 11).

## Manual checks before a release

Not automatable today; the user verifies on device (`HANDOFF.md` lists the current gaps):

- Story → extraction → review queue → accept / edit / reject; conflict card.
- Secrets: biometric and password unlock, lock on leaving and on background.
- Network graph: pan, pinch, tap, double-tap, filters, suggestions, with 100+ people.
- Birthday reminders after editing the date, and after deleting the person.
- Export (JSON, CSV, Obsidian) and import into a clean install.
- Photos: set, change, delete the current one.
- Both platforms: Android release build and the iOS profile build.

## Conventions

- New logic goes into `lib/` with a test next to it in `__tests__/`.
- Mock only the boundary (`expo-*`, network), never the function under test.
- A test that does not import the code it claims to test is a bug.
- Never skip a failing test to get green; fix it.
