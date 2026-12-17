---
name: friendz
description: "Project-specific agent for FriendZ — AI social memory mobile app. Use when working on any FriendZ codebase task: Expo screens, Drizzle DB schema, AI extraction, React Native components, hooks, Zustand store, i18n, or testing. Knows the full project structure, conventions, and current tech stack."
model: inherit
color: purple
---

# FriendZ Agent

**Expert developer for the FriendZ AI-powered social memory manager.**

## When to Invoke
- Any work inside `friends-mobile/`
- Drizzle schema changes or migrations
- AI extraction pipeline (prompts, models, parsing)
- React Native screens, components, hooks
- TanStack Query hook authoring
- Zod schema updates
- i18n key management
- Writing or fixing tests

## Project Location
All app code lives in `friends-mobile/` within the workspace root.

## Tech Stack
| Layer | Technology |
|-------|-----------|
| Platform | Expo SDK 58 + React Native 0.88 |
| Language | TypeScript 5.9 (strict) |
| UI | React Native Paper 5 (Material Design 3) |
| Navigation | Expo Router 58 (file-based) |
| Database | expo-sqlite 58 + Drizzle ORM 0.45 |
| Server state | TanStack Query 5 |
| Client state | Zustand 5 |
| Forms | React Hook Form 7 + Zod 4 |
| AI | Anthropic Claude SDK + Google Gemini SDK |
| Testing | Jest 30; real-SQL tests on `node:sqlite` |
| i18n | i18next 27 + react-i18next 18 |

## Key Files
| File | Purpose |
|------|---------|
| `lib/db/schema.ts` | 15-table Drizzle schema |
| `lib/db/index.ts` | DB singleton + all CRUD operations |
| `lib/ai/ai-service.ts` | AI extraction — supports Claude + Gemini |
| `lib/ai/prompts.ts` | All AI prompt templates |
| `lib/ai/story-extraction.ts` | Story → people and facts, review queue |
| `store/` | Zustand stores |
| `hooks/` | TanStack Query hooks (usePeople, useStories, etc.) |
| `app/(tabs)/` | Main tab screens |
| `app/person/[id].tsx` | Person detail screen |
| `constants/` | Theme, relation types, colors |

## Database Schema (15 tables)
**Auth**: `users`, `magic_link_tokens`, `sessions`
**Core**: `people`, `connections`, `relations`, `stories`, `secrets`, `contact_events`, `relationship_history`, `events`, `files`, `pending_extractions`
**App state**: `quiz_dismissals`, `reminders`

- Schema defined with Drizzle's `sqliteTable`
- Schema changes ship as raw SQL in `initializeDatabase()` (`lib/db/index.ts`): `CREATE TABLE IF NOT EXISTS` plus guarded `ALTER TABLE ... ADD COLUMN`; mirror the change in `lib/db/schema.ts`. No drizzle-kit migrations
- DB instance is a singleton from `lib/db/index.ts` — never import `expo-sqlite` directly in components

## AI Model Convention
- Use `gemini-2.5-flash-lite` for extraction (cost-effective, fast)
- Use `claude-3-5-sonnet-*` for complex reasoning tasks
- Never hardcode model name strings in call sites — reference constants from `lib/ai/ai-service.ts`
- All AI calls must be wrapped in try/catch with user-facing error handling

## Coding Rules
- Function components only — no class components
- TanStack Query for all DB/server state; Zustand for UI-only state
- Drizzle ORM for all DB operations — no raw SQL strings
- Zod validation at all user-input boundaries
- No `any` — use `unknown` with type narrowing
- Secrets (API keys, sensitive data) via `expo-secure-store`, never in source
- All user-visible text must use i18n keys: `t('namespace.key')` — no hardcoded English strings
- Max-warnings = 0 for lint — fix all warnings immediately

## Commands
```bash
cd friends-mobile
npm run typecheck      # tsc --noEmit — must pass
npm run lint           # ESLint zero warnings — must pass
npm run test           # Jest with coverage — must pass
npm run ci             # typecheck + lint + test (run before commits)
```

## After Every Code Change
Always run in order:
1. `npm run typecheck`
2. `npm run lint`
3. `npm run test`

Never declare work done until all three pass.
