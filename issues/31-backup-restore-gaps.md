# 31 — Export/import is not a complete backup

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** M

> **2026-12-15:** `lib/export/json-backup.ts`: one transaction, remapped ids, parties and review queue included; restoring twice adds nothing. Photos and reminders moved to issue 41; the menu says they are not included. Tested with Jest, not yet on a phone (issue 40).

## Goal
A JSON export restored on a new phone gives the same data.

## Tasks
- [x] (R) Story `peopleIds` are not remapped, so stories lose their people when a person already existed.
- [x] (R) If the user renamed "Me", import creates a second `self` person. Fix: map self to self.
- [→] Parties/trips (`events`), reminders, photos and the review queue are not exported, and the UI does not say so. Secrets are excluded on purpose; say that too.
- [x] Import is not one transaction and does not validate the file. Wrap it and add a Zod schema.
- [x] `lib/export/obsidianExport.ts`: one missing photo file aborts the whole vault. Skip unreadable files.
- [x] Import bypasses `findConnectionProblem`, so duplicate connections can come in.

## Out of scope
Encrypted export.

## Open questions
Zip with photos, or JSON plus a warning?
