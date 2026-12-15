# 32 — Database: phantom user, swallowed errors, foreign keys

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P1 · **Effort:** M

## Goal
Database failures are visible and never misfile data.

## Tasks
- [ ] `getCurrentUserId` and `initializeLocalUser` return a **random UUID** on error, so anything saved then is invisible afterwards. Fix: throw.
- [ ] `initializeDatabase` swallows its error, so `runMigrations` cannot fail and the app opens on a broken database. Rethrow and show an error screen.
- [ ] (R) "Me" can be deleted from its own profile menu; it is never recreated and all its connections disappear. Hide Delete for `self`, block it in `softDeletePerson`, filter `deletedAt` in `useMePerson` and `ensureMePerson`.
- [ ] (R) The test shim runs with foreign keys **on** (`node:sqlite` default), the phone with them off. Set `enableForeignKeyConstraints: false` in `expo-sqlite-shim.ts` (93/93 tests pass that way), or turn them on in the app.
- [ ] Wrap multi-step writes (delete person, extraction, conflict accept) in transactions.
- [ ] There are no indexes on `relations.subject_id`, `connections.person1_id/person2_id` or `stories.user_id`.

## Out of scope
SQLCipher.

## Open questions
Turn foreign keys on? Needs a check for orphans on real data first.
