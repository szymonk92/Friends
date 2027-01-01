# 45 — Android release: no database backup, dead call and email buttons, Ollama

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
Release builds on Android behave as the docs and the UI say. Read from the source and a local merged release manifest (23 Nov); not yet tried on a phone.

## Tasks
- [x] Backup: `allowBackup` is on, but expo-secure-store's rules include only shared preferences. The database (`files/SQLite`), photos and AsyncStorage are therefore **not** in Google backup or device transfer. This contradicts issue 41 and `docs/SECURITY.md`. Either ship own backup rules (include the database, exclude SecureStore), or state clearly that JSON export is the only backup.
- [x] `components/person/PersonHeader.tsx:60`: Call and Email depend on `canOpenURL('tel:' / 'mailto:')`, and the manifest `<queries>` lists neither, so Android 11+ should answer "no". Call `openURL` in try/catch instead.
- [ ] Ollama over `http://`: cleartext is allowed only in the debug manifest, so it should fail in release. Allow it with `expo-build-properties`, or say that https is required.
- [x] Block `SYSTEM_ALERT_WINDOW` and `WRITE_CONTACTS` in `app.json`; the app does not need them.
- [ ] Check each of the above on `R5CY141Z1DD`.

Chosen 2026-01-01: no backup rules, JSON export is the only backup (docs/SECURITY.md). Ollama waits: AI is off in the first release. Left: phone check.

## Out of scope
Play Store signing.

## Open questions
Should the unencrypted database go to Google backup at all? (Same question as issue 41, which assumed it already does.)
