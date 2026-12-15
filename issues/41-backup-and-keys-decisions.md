# 41 — Backup and keys: decisions needed

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P2 · **Effort:** M

## Goal
What is left of issues 31, 32 and 33 needs a decision, not just code.

## Tasks
- [ ] Photos in the backup: a zip with the JSON and the image files.
- [ ] Reminders in the backup: re-create future ones after import.
- [ ] Android `allowBackup="true"` copies the unencrypted database to Google backup. For many users it is the only backup, so it was left on.
- [ ] Bind the secrets key to the keystore (`requireAuthentication`): stronger, but changing fingerprints then destroys the key and every secret.
- [ ] Turn on `PRAGMA foreign_keys`: needs an orphan check on real data first, and a delete order for every table.
- [ ] Optional password for exported files.

## Out of scope
SQLCipher.

## Open questions
Keep Google backup on? Accept losing secrets when fingerprints change?
