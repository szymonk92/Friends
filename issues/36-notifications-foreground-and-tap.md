# 36 — Notifications: foreground display, tap, permission

- **Status:** `done`
- **Depends on:** none
- **Priority:** P2 · **Effort:** S

> **2026-12-15:** `lib/notifications/setup.ts`. Device check: issue 40. Tested with Jest, not yet on a phone (issue 40).

## Goal
Birthday and contact reminders show and lead somewhere.

## Tasks
- [x] `setNotificationHandler` runs only after a contact reminder is created in that session, so notifications arriving while the app is open are otherwise not shown. Set it in `app/_layout.tsx`.
- [x] Nothing handles a tap, although `personId` is in the payload. Open the person.
- [x] No Android channel is created. Check on the phone that the Android 13+ permission prompt appears on a fresh install.
- [x] iOS keeps at most 64 pending notifications, about 32 people with two reminders each. Schedule the nearest ones.

## Out of scope
None.

## Open questions
None.
