# 33 — Secrets: dead ends and the biometric gate

- **Status:** `done`
- **Depends on:** none
- **Priority:** P2 · **Effort:** M

> **2026-12-15:** Keystore-bound key and Android backup need a decision: issue 41. Tested with Jest, not yet on a phone (issue 40).

## Goal
No silent dead end, and a clear story for lost keys.

## Tasks
- [x] Biometrics removed from the phone: `authenticateUser` refuses although PIN fallback is allowed, and `handleUnlock` shows no message. Fix: check the device security level (PIN is enough) and show the error.
- [→] The key is stored without `requireAuthentication`, so the biometric prompt is enforced by app code, not the keystore. `docs/SECURITY.md` overstates this.
- [→] Android `allowBackup="true"` backs up the plain database while the SecureStore key is excluded. After a restore, secrets are listed but cannot be decrypted, with no explanation. Fix: exclude the DB or turn backup off, and detect a missing key.
- [x] After locking on background, the effect in `app/secrets.tsx` asks for biometrics while still in the background. Wait until the app is active.
- [x] Viewing a secret changes its `updatedAt`.

## Out of scope
Password change.

## Open questions
Is Google backup of the database wanted?
