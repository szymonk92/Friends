# 30 — Archive: hidden connections, duplicates, reminders

- **Status:** `done`
- **Depends on:** 25
- **Priority:** P2 · **Effort:** M

> **2026-12-15:** iPhone check moved to issue 40. Also fixed: the duplicate-name check never matched names with Ł, Ż, Ü… (SQLite `lower()` is ASCII only). Tested with Jest, not yet on a phone (issue 40).

## Goal
Finish the archive feature merged in PR #16.

## Tasks
- [x] (R) An archived person's profile shows no connections (or kids), because `bothActive` filters the person being viewed. Fix: in `usePersonConnections`, require visibility only for the other side.
- [x] (R) Contacts import does not see archived people: the contact is classed as new and a second person with that name is created. Fix: match against `activePeople`, and call `checkNameExists` on create.
- [x] (R) Timeline events of archived people still show, named "Unknown". Party guests and secrets look names up the same way. Fix: hide the events or resolve names from `activePeople`.
- [x] "Reach out" reminders still fire after archiving, including for reason `deceased`. Fix: cancel them in `useArchivePerson`.
- [x] Adding a person with an archived person's name fails with an English "already exists" although nobody is visible. Offer to restore.
- [→] Check on iPhone: `ActionSheet` closes one `Modal` and opens the reason sheet in the same tick; iOS can drop the second one. If so, run the action from the Modal's `onDismiss`.

## Out of scope
Memorial status.

## Open questions
None.
