# Inner Circle (Friends)

> Never forget what matters. Remember the stories, preferences and connections that make your relationships special.

**Inner Circle** is an AI-assisted social memory manager for Android and iOS. You write natural stories about people in your life, and the app extracts preferences, shared experiences and who-knows-whom into structured, searchable data. All data stays on your device.

Naming: the product is *Inner Circle*; the repo, the `friends-mobile/` folder and the Android bundle id (`com.friendz.app`) keep the older *Friends* / *FriendZ* names.

## Example

> "I met Ola 10 years ago, we have been to Italy together many times, we always eat ice cream"

The app proposes: person **Ola**, met 10 years ago, repeated shared trips to Italy, preference *ice cream*. You review the proposals in the extraction queue before they are saved.

## Features

- **People** – profiles, birthdays with reminders, photos, gifts, diet and food preferences
- **Stories and timeline** – free-text memories, @mentions, shared timeline
- **AI extraction** – Anthropic Claude or Google Gemini, with a review queue and conflict detection
- **Connections graph** – who knows whom, relation types, suggestions from shared stories
- **Secrets** – encrypted notes (Argon2id key, biometric or password unlock, kept in memory only per visit)
- **Party planner and diet checklist** – menus and seating based on guest preferences
- **Import / export** – contacts import, JSON, CSV and Obsidian export
- **i18n** – English and Polish

## Architecture

Local-first: no backend and no cloud database. Optional calls go directly to the AI provider with the user's own API key.

| Layer | Technology |
|---|---|
| Platform | Expo SDK 58, React Native 0.88, React 19.3 |
| Language | TypeScript (strict) |
| Storage | expo-sqlite + Drizzle ORM |
| State | TanStack Query (server state), Zustand (client state) |
| UI | `fz` design system on React Native Paper, Expo Router |
| Graph | Skia + d3-force |
| Tests | Jest 30 + jest-expo |

Details: [`friends-mobile/CLAUDE.md`](friends-mobile/CLAUDE.md).

## Development

```bash
cd friends-mobile
npm install
npm run start      # Expo dev server
npm run android    # run on Android
npm run ios        # run on iOS
npm run ci         # typecheck + lint + tests (run before every commit)
```

Release builds: [`friends-mobile/docs/BUILD_APK.md`](friends-mobile/docs/BUILD_APK.md).

## Where things are tracked

| What | Where |
|---|---|
| Current state, gotchas, next steps | [`HANDOFF.md`](HANDOFF.md) |
| Bugs and work items (all 23 done) | [`issues/`](issues/README.md) |
| Product requirements (original vision) | [`PRD.md`](PRD.md) |
| Design and technical docs | [`docs/`](docs/) |
| Audits | [`docs/audits/`](docs/audits/), [`docs/SYSTEM_AUDIT.md`](docs/SYSTEM_AUDIT.md) (historical, Aug 2026) |

The old `TASKS.md` (a pre-implementation plan for an Express + PostgreSQL + Prisma stack) was removed; it is still in git history.

## Docs worth reading

- [AI Extraction Strategy](docs/AI_EXTRACTION_STRATEGY.md)
- [Agent Mention Reference](docs/AGENT_MENTION_REFERENCE.md)
- [Relation Usage Guide](docs/RELATION_USAGE_GUIDE.md)
- [Database Schema](docs/DATABASE_SCHEMA_FINAL.md)
- [Security Report](docs/SECURITY_REPORT.md)
- [Test Strategy](docs/TEST_STRATEGY.md)

Several design docs predate the implementation (they mention PostgreSQL, Neo4j, a web app); where they disagree with the code, the code and `friends-mobile/CLAUDE.md` win.
