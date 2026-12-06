# Test Strategy

State on 2026-12-06: **29 suites, 371 tests, all passing** (`npm run test` in `friends-mobile/`; `npm run ci` = typecheck + lint + tests). Jest 30 with `ts-jest`, Node environment, no React Native Testing Library.

## What Jest runs

`jest.config.js` only picks up `lib/**/__tests__`, `store/**/__tests__` and `components/**/__tests__/*-test.tsx`. **`app/` and `hooks/` are excluded** (`modulePathIgnorePatterns`), so screens and TanStack Query hooks have no automated tests. Business logic is therefore kept in pure `lib/` modules on purpose (`lib/graph`, `lib/connections`, `lib/crypto`, `lib/utils`).

Time zone matters: tests run in `Europe/Warsaw` (see `jest.globalSetup.js`) to catch UTC+ date bugs. `d3-*` is mapped to UMD builds because the ESM builds do not load under Jest.

## Suites that test real code

| Area | Suites |
|---|---|
| Crypto (secrets) | `lib/crypto/__tests__/{aead,password-kdf,session}` |
| AI parsing and providers | `lib/ai/__tests__/{ai-service,story-extraction,brain-dump-diff}` |
| Relations and diet rules | `lib/constants/__tests__/{relations,diet}` |
| Connections and graph | `lib/connections/__tests__/describeConnection`, `lib/graph/__tests__/{layout,suggestions}` |
| Dates and formatting | `lib/utils/__tests__/{toDateText,flexibleDateText,flexiblePrecision,format,json,fileUri}` |
| Notifications | `lib/notifications/__tests__/birthday-reminders` |
| Export | `lib/export/__tests__/obsidianExport` |
| People and social | `lib/people/__tests__/{entityFilter,notes}`, `lib/social/__tests__/socialLinks` |
| Settings store | `store/__tests__/useSettings` |

## Suites that do not test the app (known weakness)

Six suites import **no application code**. They define their own helper functions inside the test file and assert on those, so they pass whatever the app does:

| Suite | What it actually exercises |
|---|---|
| `lib/db/__tests__/sql-injection.test.ts` | a local `isSafeString` that checks `typeof value === 'string'` |
| `lib/db/__tests__/relation-validation.test.ts` | local validators with an old, different relation vocabulary (`likes`, `worksAt`, `mentor`, ...) |
| `lib/db/__tests__/crud-operations.test.ts` | local `isValidPersonData` and similar |
| `lib/__tests__/search-filter.test.ts` | local filter/search functions over generated arrays |
| `lib/__tests__/edge-cases-stress.test.ts` | local helpers on large generated data |
| `components/__tests__/AppIntegration-test.tsx` | mocked hooks calling mocks |

Together they account for about a fifth of the test count, which is why older docs quoted numbers like "129 tests", "76 SQL injection tests" or "search in 1 ms for 10k records". Those figures do not describe the app. Replace these suites instead of extending them.

## Priorities (what to test next)

1. **Real database tests.** Run the actual schema and queries against in-memory SQLite (e.g. `better-sqlite3` through Drizzle, or `sql.js`) so that `activePeople`, soft-delete cascades (`useDeletePerson`), name uniqueness and extraction processing are exercised. This also gives SQL injection a real test.
2. **Extraction processing.** `processExtractionResults` in `hooks/useAIExtraction.ts` and `shouldAutoAccept` thresholds: duplicate skipping, conflict queueing, auto-accept vs review.
3. **Conflict resolution.** `useAcceptNewConflict` / `useAcceptBothConflict` (old relation becomes `past`, no double insert on double tap).
4. **Import/export round trip** (`hooks/useDataExport.ts`): exported JSON re-imports to the same data, CSV escaping, UTC dates.
5. **Notification rescheduling** when a birthday is edited or the person is deleted (issue 11).
6. **Replace** the six inert suites above.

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
