# Project: Inner Circle (FriendZ Mobile)

Product name is **Inner Circle**; repo/folder/bundle id (`friends-mobile`, `com.friendz.app`) keep the old FriendZ name.

AI-powered social memory manager — tracks people, relationships, stories, and preferences with local-first SQLite storage and AI extraction.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Platform | Expo SDK 58 + React Native 0.88 (React 19.3, Hermes) |
| Language | TypeScript 5.9 (strict) |
| UI | `fz` design system (`lib/design/tokens.ts`, `components/{PrimaryButton,Pill,AppBar,FormKit}`) on top of React Native Paper 5 (themed to fz) |
| Navigation | Expo Router 58 (file-based) |
| Database | expo-sqlite 58 + Drizzle ORM 0.45 |
| Server state | TanStack Query 5 |
| Client state | Zustand 5 |
| Forms | React Hook Form 7 + Zod 4 |
| AI | Anthropic Claude SDK 1.x (no `temperature`) + Google Gemini SDK |
| Testing | Jest 30 + ts-jest; real-SQL tests on `node:sqlite`; mutation testing (`npm run mutants`) |
| i18n | i18next 27 + react-i18next 18 |

---

## Project Structure

```
friends-mobile/
├── app/              # Expo Router screens
│   ├── (tabs)/       # Main tab navigation
│   ├── person/[id].tsx
│   └── _layout.tsx
├── components/       # Reusable React Native components
├── hooks/            # TanStack Query hooks
├── lib/
│   ├── db/           # Drizzle schema + DB instance + CRUD
│   ├── ai/           # AI extraction service + prompts
│   └── utils/        # Helper functions
├── store/            # Zustand stores
├── constants/        # Theme, relation types, colors
└── assets/           # Fonts, images
```

---

## Commands

```bash
npm run start          # Expo dev server
npm run android        # Run on Android
npm run ios            # Run on iOS
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint (zero warnings)
npm run test           # Jest with coverage
npm run ci             # typecheck + lint + test (pre-commit)
```

---

## Agents

### Project Agent
Use `@friendz` for all FriendZ-specific work — it has full codebase context.
→ Defined in `.github/agents/friendz.agent.md`

### Global Agents (for specialized domains)

| Task | Agent |
|------|-------|
| React Native / Expo UI | `@react-native` |
| Database / Drizzle migrations | `@database` |
| Tests (Jest, RNTL) | `@testing` |
| Security / encryption | `@security` |
| Performance optimization | `@performance` |
| Code review | `@reviewer` |
| AI/ML features | `@ai-ml` |
| Debugging errors | `@debugging` |
| Android device testing | `@android-device-debug` |
| E2E mobile tests | `@detox-e2e` |

---

## Project-Specific Rules

### Code
- Function components only — no class components
- TanStack Query for DB/server state; Zustand for UI-only state
- Drizzle ORM for all DB operations — no raw SQL
- Zod validation at all user-input boundaries
- No `any` — use `unknown` with type narrowing

### AI
- Default extraction model: `gemini-2.5-flash-lite` (cost-effective)
- Anthropic option: `claude-haiku-4-5` (see `ANTHROPIC_MODEL` in `lib/ai/ai-service.ts`)
- Never hardcode model names in call sites — use constants from `lib/ai/ai-service.ts`

### Security
- API keys and secrets via `expo-secure-store` only — never in source
- Secrets tab: XChaCha20-Poly1305 (`lib/crypto/aead.ts`); password mode = random data key wrapped with Argon2id (`lib/crypto/password-kdf.ts`). Unlock once per visit (`unlockSession`), key lives in memory only, locked on leave/background. Old XOR format intentionally unsupported
- No sensitive data in logs or error messages

### i18n
- All user-visible strings use i18n keys: `t('namespace.key')`
- No hardcoded English strings in components

### Quality Gates (zero tolerance)
- `npm run typecheck` must pass — no suppression with `@ts-ignore`
- `npm run lint` must pass — max-warnings = 0
- `npm run test` must pass — fix failures, don't skip

---

## Database

- **Text in any script**: compare names with `sameText`, search with `foldText`, check length with `textWeight` (`lib/utils/text.ts`). Never `\w`, `[a-z]`, SQLite `lower()` or `LIKE` on user text: ASCII only
- **Multi-step writes** go in `db.transaction((tx) => …)` with `.run()/.all()/.get()`; the callback must be synchronous
- **Person lists**: never filter people by hand; use `activePeople` / `visiblePeople` (hides archived) / `archivedPeople` from `lib/db/filters.ts`
- **Tests**: DB logic lives in `lib/` and is tested in `lib/db/__tests__/*.sql.test.ts` against a real in-memory SQLite (shim in `helpers/`). After changing DB rules run `npm run mutants` and add a mutant for the new rule
- **Schema**: `lib/db/schema.ts` — 15 tables
- **Instance**: `lib/db/index.ts` — singleton, never import `expo-sqlite` in components
- **Schema changes**: tables are created by raw SQL in `initializeDatabase()` (`lib/db/index.ts`); add columns with `ALTER TABLE ... ADD COLUMN` in its try/catch lists **and** in `schema.ts`. There are no drizzle-kit migrations (removed Dec 2026). See `docs/SQLITE_DRIZZLE_GUIDE.md`

**Tables (auth):** `users`, `magic_link_tokens`, `sessions`  
**Tables (core):** `people`, `connections`, `relations`, `stories`, `secrets`, `contact_events`, `relationship_history`, `events`, `files`, `pending_extractions`  
**Tables (app state):** `quiz_dismissals`, `reminders`
