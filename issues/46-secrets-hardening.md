# 46 — Secrets: key overwrite, relock race, app switcher

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** M

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
Nothing can destroy existing secrets by accident, and locked means locked.

## Tasks
- [x] `lib/crypto/biometric-secrets.ts:198,221`: `isSecretsSetup` returns false on any SecureStore error, which shows the setup screen. Choosing a password there overwrites the existing key, and all secrets are lost for good. Separate "error" from "not set up", and refuse to overwrite an existing key.
- [x] `lib/crypto/biometric-secrets.ts:259`, `app/secrets.tsx:113`: leaving the app during the ~3 s password check runs the lock first; the unlock then finishes and leaves secrets open. Ignore an unlock that started before the last lock. Watch the Android device-PIN prompt, which may itself background the app.
- [x] Hide the Secrets screen in the app switcher and block screenshots (`expo-screen-capture`).
- [x] Clear unsaved secret text on lock and on dismiss.
- [x] Say in the UI that secret titles are not encrypted.
- [x] Show readable messages instead of `SECRETS_LOCKED` and `UNSUPPORTED_SECRET_FORMAT`; cancelling setup is not "Authentication failed".

## Out of scope
Keystore binding (issue 41), editing secrets.

## Open questions
None.
