# Security Overview

Threat model: a local-first, single-user app. There is no server of our own and no second user on the device, so the concerns are (1) data at rest on a lost or shared phone, (2) API keys for the AI providers, (3) data sent to an AI provider or to Sentry (crash reports), and (4) integrity bugs. Verified against `friends-mobile/` on 2026-12-15.

## Data at rest

| Asset | Protection | Code |
|---|---|---|
| Whole database (people, stories, relations) | SQLite file in the app sandbox, **not encrypted by the app**; relies on device encryption and the OS app sandbox | `lib/db/index.ts` |
| Secrets tab | XChaCha20-Poly1305 with a fresh 24-byte nonce per message, stored as `v2:` + base64(nonce ‖ ciphertext+tag); wrong key or tampering fails to decrypt | `lib/crypto/aead.ts` |
| Secrets key, biometric mode | random 256-bit key in `expo-secure-store` (Keychain / Android Keystore), `WHEN_PASSCODE_SET_THIS_DEVICE_ONLY`; the **app** asks for fingerprint, face or device PIN before reading it; the keystore itself does not enforce that (`requireAuthentication` is not set) | `lib/crypto/biometric-secrets.ts` |
| Secrets key, password mode | random data key wrapped with a key derived by Argon2id (19 MiB, t=2, p=1, 16-byte salt); only the wrapped record is stored | `lib/crypto/password-kdf.ts` |
| AI API keys | `expo-secure-store` | `store/useSettings.ts` |

Behaviour worth knowing:
- Unlock happens **once per visit** to the Secrets screen (`unlockSession`). The key lives in memory only and is dropped when the user leaves the screen or backgrounds the app. Unlock takes about 3 s in password mode on an iPhone; tune `DEFAULT_KDF` only if that bothers you.
- The old repeating-key XOR format is **intentionally unreadable**; those secrets must be re-entered (issue 13).
- Deleting a secret clears its ciphertext, not just a flag.
- Android's device backup does **not** include the database or photos (the shipped backup rules cover shared preferences only), so the JSON export is the only backup (issues 41, 45). Exports (JSON, CSV, Obsidian) are **unencrypted files** the user chooses where to send.

## Data leaving the device

**AI provider** (the one the user selected: Anthropic, Google Gemini, or their own Ollama): the story text, plus names and facts of people who seem to be mentioned in it or were tagged (`lib/people/relevant.ts`; it errs towards including a similar name). Secrets are never part of the prompt. API keys are the user's own, so there is no proxy and no shared key in the app. Prompts and responses are kept in `debugInfo` on the story for the developer screens; do not treat them as private from someone who has the unlocked phone.

**Sentry** (release and dev builds): crash reports only. No IP or user data (`sendDefaultPii: false`), no log capture, no session replay, and console text is dropped from breadcrumbs (`app/_layout.tsx`).

## Injection

All queries go through Drizzle, which parameterises values. The few raw `sql` fragments (`hooks/usePeople.ts`) interpolate **values** through the template tag (parameters) or contain only literals. There is no string-built SQL with user input.

**About the old "76 SQL injection tests" report:** that suite only checked that its own helper accepted strings and never touched a database, so it was deleted (Dec 2026). The protection is the parameterised API above. Since Dec 2026 `lib/db/__tests__/injection.sql.test.ts` runs hostile strings (stacked statements, tautologies, UNION, comments, blind, NUL) through the real Drizzle queries against an in-memory SQLite and checks they are stored verbatim, never executed and never leak other users' rows. Mutation testing (`npm run mutants`, see [MUTANTS.md](MUTANTS.md)) checks that these tests fail when the protection is removed.

## Logging

Release builds silence `console.log`. Errors and warnings are still printed; never put secret text, keys or full stories in an error message.

## Open items

- AI calls have only a local limit of 20 per minute (see [AI_ERROR_HANDLING.md](AI_ERROR_HANDLING.md)); there is no daily or monthly budget.
- The database is not encrypted at rest by the app (SQLCipher would be the option).
- Exports are plain files; consider a warning or optional encryption.
- R8/minification is deliberately off for Android (`HANDOFF.md`).
- Argon2 parameters sit at the OWASP minimum.
