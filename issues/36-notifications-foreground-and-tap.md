# 36 — Notifications: foreground display, tap, permission

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P2 · **Effort:** S

## Goal
Birthday and contact reminders show and lead somewhere.

## Tasks
- [ ] `setNotificationHandler` runs only after a contact reminder is created in that session, so notifications arriving while the app is open are otherwise not shown. Set it in `app/_layout.tsx`.
- [ ] Nothing handles a tap, although `personId` is in the payload. Open the person.
- [ ] No Android channel is created. Check on the phone that the Android 13+ permission prompt appears on a fresh install.
- [ ] iOS keeps at most 64 pending notifications, about 32 people with two reminders each. Schedule the nearest ones.

## Out of scope
None.

## Open questions
None.
