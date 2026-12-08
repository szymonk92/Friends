# Product Overview: Inner Circle

*Replaces the original PRD (Nov 2025: web app, PostgreSQL, OpenAI, Neo4j), which is in git history. This page describes the product as built. Last checked against the code on 2026-12-06.*

## Purpose

People forget the details that make relationships feel personal: what a friend likes, what they cannot eat, what you did together, who knows whom. Inner Circle lets you write the way you think (short stories and notes) and turns that into structured, searchable data about the people in your life, on your own phone.

## Principles

1. **Local-first and private.** Everything lives in SQLite on the device. No account, no backend. The only network call is to the AI provider the user chose, with the user's own key.
2. **AI proposes, the user decides.** Low-confidence or conflicting extractions go to a review queue; nothing sensitive is saved silently ([AI_EXTRACTION_STRATEGY](docs/AI_EXTRACTION_STRATEGY.md)).
3. **Nothing is lost by accident.** Soft deletes only; history of facts is kept through `status: past` rather than overwriting.
4. **Useful without AI.** Everything can be entered by hand; AI is a shortcut, not a requirement.

## Who it is for

- **The thoughtful host:** remembers diets, favourites and past events when cooking, buying gifts or planning a party.
- **The person with a big social circle** (family, friends, colleagues, old classmates) who wants to remember birthdays, what changed in someone's life and how people connect.

## Features (implemented)

| Area | What the app does | Where |
|---|---|---|
| People | Profiles for people and pets: photo, nickname, birthday (full or partial) with reminder, met date and place, social links, languages, tags, notes, important dates | `app/person/`, `components/person/` |
| Stories | Free-text memories with @mentions, timeline, search | `app/(tabs)/`, `app/story/` |
| AI extraction | Story → people, relations (13 types), conflicts, ambiguity questions; Claude or Gemini | `lib/ai/`, [RELATION_USAGE_GUIDE](docs/RELATION_USAGE_GUIDE.md) |
| Review queue | Approve, edit or reject proposals; conflict cards | `app/review-extractions.tsx` |
| Brain dump | Paste what you know about a person, review a diff against what is stored | `components/person/BrainDumpSection.tsx` |
| Connections | Friend, family, parent/child, partner, colleague, pet links with status and strength | [CONNECTIONS](docs/CONNECTIONS.md) |
| Network graph | Force-directed who-knows-whom view, filters, suggested links | [VISUALIZATION_AND_EXAMPLES](docs/VISUALIZATION_AND_EXAMPLES.md) |
| Shared interests | Groups people who like the same things | `app/shared-interests.tsx` |
| Diets and food | One-tap diet chips, diet checklist, food quiz | `app/diet-checklist.tsx`, `app/food-quiz.tsx` |
| Party planner | Guest picker with likes and dislikes of the guests | `app/party-planner.tsx` |
| Gift ideas | Per-person gift list with priority, price range, purchased state | `components/person/PersonGiftIdeas.tsx` |
| Secrets | Encrypted notes, biometric or password unlock | [SECURITY](docs/SECURITY.md) |
| Reminders | Birthday notifications | `lib/notifications/` |
| Import / export | Contacts import; JSON, CSV and Obsidian export | `app/import-contacts.tsx`, `hooks/useDataExport.ts` |
| Languages | English, Polish | `lib/i18n/locales/` |

## Not built (from the original vision)

- Accounts, cloud sync, sharing between users. (`syncVersion` columns are reserved, nothing uses them.)
- Web app, PostgreSQL, Neo4j, vector search.
- Meal planning and seating optimisation beyond the simple party planner.
- AI gift recommendations.
- Memorial mode and relationship history log ([RELATIONSHIP_LIFECYCLE](docs/RELATIONSHIP_LIFECYCLE.md)). Archiving people (Menu → Archive, restore) is implemented.
- Rate limiting and model fallback for AI calls ([AI_ERROR_HANDLING](docs/AI_ERROR_HANDLING.md)).

## Open product questions

- Should deceased people get a separate memorial status (today they are archived with reason "deceased")?
- Is encrypting the whole database (not only Secrets) worth the cost?
- Do people need a reciprocal label for asymmetric connections beyond parent/child and pet?
- Is a sync option wanted, and if so end-to-end encrypted?

## Where work is tracked

[HANDOFF.md](HANDOFF.md) (current state), [issues/](issues/README.md) (work items), [docs/DOCS_REVIEW.md](docs/DOCS_REVIEW.md) (doc status).
