# 25 — Archive, real SQL tests, mutants

**Status:** done
**Depends on:** 24
**Priority:** P2 · **Effort:** L

## Goal
Let people be moved out of everyday lists and restored, and prove the database layer with real SQL tests.

## Done
- `lib/db/filters.ts`: `visiblePeople` (no archived) and `archivedPeople`; lists, connections, relations, tags and birthday reminders use `visiblePeople`.
- `lib/people/archive.ts` (archive with reason, restore, list, count); hooks `useArchivedPeople`, `useArchivePerson`, `useUnarchivePerson`.
- UI: `app/archive.tsx`, Menu section with count, archive and restore actions plus banner on the person screen; en and pl strings.
- Tests on a real SQLite (`node:sqlite` behind an `expo-sqlite` shim): schema vs SQL, upgrade, filters, archive, soft delete cascade, SQL injection.
- Mutation testing: `scripts/mutation/mutants.json` (46 mutants), runner, report `docs/MUTANTS.md`. All killed.
- Bug found by the new tests and fixed: fresh installs lacked the conflict columns of `pending_extractions`.

## Left open
- Check the archive UI on a phone.
- `PRAGMA foreign_keys` still off; `relationship_history` never written; no memorial status.
- `drizzle-kit` devDependency is still in package.json.
