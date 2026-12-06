# Database Schema

**Source of truth:** `friends-mobile/lib/db/schema.ts`

Tables are created at startup by hand-written SQL in `friends-mobile/lib/db/index.ts` (`initializeDatabase`); `schema.ts` only types the queries. The drizzle-kit output in `lib/db/migrations/` is not applied. See [SQLITE_DRIZZLE_GUIDE.md](SQLITE_DRIZZLE_GUIDE.md#migrations).

---

## Tables (15 total)

### Auth
| Table | Purpose |
|-------|---------|
| `users` | Single local user profile + subscription tier |
| `magic_link_tokens` | Magic link auth tokens (future cloud use) |
| `sessions` | Auth sessions (future cloud use) |

### Core Data
| Table | Purpose |
|-------|---------|
| `people` | People in your network (name, relationship type, importance, photo) |
| `connections` | Person-to-person links (type, status, strength, qualifier, dates) |
| `relations` | Facts about a person: type, object label, intensity, status, confidence, source |
| `stories` | Text stories entered by user |
| `secrets` | Sensitive personal notes, biometric-locked |
| `contact_events` | Log of contact events with people |
| `relationship_history` | Audit log of relationship changes over time |
| `events` | Shared events / experiences |
| `files` | Attached media files |
| `pending_extractions` | AI extraction queue (stories awaiting review) |

### App State
| Table | Purpose |
|-------|---------|
| `quiz_dismissals` | Tracks dismissed preference quizzes per person |
| `reminders` | Scheduled reminders for people |

---

## Design Conventions
- **UUIDs** everywhere (via `expo-crypto.randomUUID()`)
- **Timestamps**: `createdAt`, `updatedAt` on all tables
- **Soft deletes**: `deletedAt` on people, relations, stories, secrets
- **Lifecycle fields**: `status` (current/past/future), `validFrom`, `validTo` on relations
- **Confidence scores**: `0.0–1.0` on AI-extracted relations

---

## Relation Types (13)
`LIKES`, `DISLIKES`, `AVOIDS`, `IS`, `HAS`, `LIVES_IN`, `CAN`, `DOES`, `DID`, `WANTS`, `STRUGGLES_WITH`, `KNOWS`, plus `HAS_IMPORTANT_DATE` (reserved for the birthday/anniversary UI).

See [RELATION_USAGE_GUIDE.md](RELATION_USAGE_GUIDE.md) for decision trees and examples, and [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md) for the business rules.
