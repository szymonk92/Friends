# Database Constraints & Business Rules

Source of truth: `friends-mobile/lib/db/schema.ts` (typed columns, enums, indexes) and `lib/db/index.ts` (the SQL that really creates the tables), `lib/db/filters.ts`, and the hooks that write data. Table list: [DATABASE_SCHEMA_FINAL.md](DATABASE_SCHEMA_FINAL.md).

## Where rules are enforced

SQLite has almost no constraints beyond primary keys. The runtime tables come from the raw SQL in `initializeDatabase()`, which has no `CHECK` constraints; Drizzle `enum` options are **TypeScript-only**. The `REFERENCES ... ON DELETE CASCADE` clauses are declared, but `PRAGMA foreign_keys` is not enabled, so they never fire. Consequences:

- Validity of enum values is enforced by Zod at form boundaries and by the types, not by the database.
- Deleting is always **soft** (`deletedAt`). Cascading is done by hand in the hook (`useDeletePerson` soft-deletes the person's connections, contact events, reminders and pending extractions in one transaction; issue 14).
- Every list query must filter `deletedAt IS NULL`.

## People

- `name` is required. Names are unique among active people, case-insensitive (`checkNameExists` in `hooks/usePeople.ts`). The database has no unique index.
- Person predicates (`lib/db/filters.ts`), use them instead of re-writing filters: `activePeople(userId)` = own user, not soft-deleted, `status != 'merged'` (archived included); `visiblePeople(userId)` = that minus archived, for everyday lists; `archivedPeople(userId)` = only archived.
- `status`: `active`, `archived`, `deceased`, `placeholder`, `merged`, `expected`. `archiveReason`: `no_longer_in_touch`, `moved_away`, `deceased`, `breakup`, `other`. Archived people are set by `archivePerson` and cleared by `unarchivePerson` (`lib/people/archive.ts`); `activePeople` includes them, `visiblePeople` hides them, `archivedPeople` returns only them (`lib/db/filters.ts`).
- `entityType`: `person` or `pet` (pets carry `species`).
- `personType`: `primary`, `mentioned`, `placeholder`, `self`. `self` is the user's own record.
- Birthday: `dateOfBirth` plus `dateOfBirthPrecision` (`day`, `month`, `year`; partial dates are stored as the 1st). `birthdayReminder` is only honoured for exact days. Dates are stored as UTC timestamps and displayed with date-only helpers (`lib/utils/dates.ts`) to avoid the UTC+ off-by-one (issue 9).
- `canonicalId`, `mergedFrom`, `potentialDuplicates` support merging; a merged person stays as a tombstone with `status = 'merged'`.
- `tags`, `languages`, `socialLinks`, `lifeMilestones` are JSON strings.

## Relations (facts)

- `relationType` ∈ the 13 values in [RELATION_USAGE_GUIDE.md](RELATION_USAGE_GUIDE.md).
- `objectLabel` is required, free text.
- `intensity` ∈ `weak`, `medium`, `strong`, `unknown`. Not meaningful for `HAS`, `LIVES_IN`, `KNOWS`.
- `status` ∈ `current`, `past`, `future`, `aspiration`. `assertion` ∈ `asserted`, `speculation`, `reported`, `aspiration`.
- `confidence` is 0 to 1 (default 1.0). `source` ∈ `manual`, `ai_extraction`, `question_mode`, `voice_note`, `import`.
- `validFrom` / `validTo` are optional dates for the fact.
- No unique index. Duplicate prevention is in code: AI extraction skips an exact (subject, type, label) match, case-insensitively.
- Direct contradictions (`LIKES` vs `DISLIKES` / `AVOIDS` of the same current object) are rejected on manual entry by `findDirectContradiction`.
- `metadata` is free-form JSON, see [RELATION_METADATA_SCHEMAS.md](RELATION_METADATA_SCHEMAS.md).

## Connections (person to person)

- `relationshipType`: `friend`, `family`, `colleague`, `partner`, `ex-partner`, `acquaintance`, `parent`, `child`, `sibling`, `pet`.
- `status`: `active`, `inactive`, `ended`, `complicated`. `endReason`: `divorce`, `breakup`, `falling_out`, `death`, `lost_touch`, `other`.
- `strength` is a real (default 0.5). `qualifier` is a free-text label ("Daughter", "Best friend").
- Self-connections and duplicate pairs (same type, either direction) are rejected in code by `findConnectionProblem` (`lib/connections/validate.ts`), not by the database (audit CN-01).
- `relationship_history` (`created`, `status_changed`, `qualifier_changed`, `ended`, `reactivated`, `archived`) is defined but currently unused; no code inserts into it.

## Pending extractions

`reviewStatus` ∈ `pending`, `approved`, `rejected`, `edited`. Rows with `isConflict = true` carry `conflictType`, `conflictingRelationId` (set to null if that relation is deleted) and `conflictDescription`. Rows whose story or person was deleted must not appear in the queue (issue 12).

## Secrets

Stored encrypted (XChaCha20-Poly1305, key from biometrics or an Argon2id-wrapped password key). Soft delete wipes the ciphertext (issue 13). Never log or export plaintext.

## Sync columns

`syncVersion` and `lastSyncedAt` exist on most tables for a future sync feature. Nothing reads them today. Auth tables `magic_link_tokens` and `sessions` are likewise unused in the local-first app.

## Indexes

Defined in `schema.ts` for the usual lookups: `user_id` on every table, `people` by status, name, person type, importance and canonical id, `relations` by subject, type and category, `connections` by both people and status, `pending_extractions` by story, subject and review status. `quiz_dismissals` has an index on (person, quiz type, question key), created in `lib/db/index.ts`. Indexes declared in `schema.ts` are **not** created by the app, because the raw SQL does not include them; treat them as documentation.
