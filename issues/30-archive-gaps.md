# 30 — Archive: hidden connections, duplicates, reminders

- **Status:** `todo`
- **Depends on:** 25
- **Priority:** P2 · **Effort:** M

## Goal
Finish the archive feature merged in PR #16.

## Tasks
- [ ] (R) An archived person's profile shows no connections (or kids), because `bothActive` filters the person being viewed. Fix: in `usePersonConnections`, require visibility only for the other side.
- [ ] (R) Contacts import does not see archived people: the contact is classed as new and a second person with that name is created. Fix: match against `activePeople`, and call `checkNameExists` on create.
- [ ] (R) Timeline events of archived people still show, named "Unknown". Party guests and secrets look names up the same way. Fix: hide the events or resolve names from `activePeople`.
- [ ] "Reach out" reminders still fire after archiving, including for reason `deceased`. Fix: cancel them in `useArchivePerson`.
- [ ] Adding a person with an archived person's name fails with an English "already exists" although nobody is visible. Offer to restore.
- [ ] Check on iPhone: `ActionSheet` closes one `Modal` and opens the reason sheet in the same tick; iOS can drop the second one. If so, run the action from the Modal's `onDismiss`.

## Out of scope
Memorial status.

## Open questions
None.
