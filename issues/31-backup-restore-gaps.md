# 31 — Export/import is not a complete backup

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P1 · **Effort:** M

## Goal
A JSON export restored on a new phone gives the same data.

## Tasks
- [ ] (R) Story `peopleIds` are not remapped, so stories lose their people when a person already existed.
- [ ] (R) If the user renamed "Me", import creates a second `self` person. Fix: map self to self.
- [ ] Parties/trips (`events`), reminders, photos and the review queue are not exported, and the UI does not say so. Secrets are excluded on purpose; say that too.
- [ ] Import is not one transaction and does not validate the file. Wrap it and add a Zod schema.
- [ ] `lib/export/obsidianExport.ts`: one missing photo file aborts the whole vault. Skip unreadable files.
- [ ] Import bypasses `findConnectionProblem`, so duplicate connections can come in.

## Out of scope
Encrypted export.

## Open questions
Zip with photos, or JSON plus a warning?
