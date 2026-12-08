# Security Overview

Threat model: a local-first, single-user app. There is no server and no second user on the device, so the concerns are (1) data at rest on a lost or shared phone, (2) API keys for the AI providers, (3) data sent to an AI provider, and (4) integrity bugs. Verified against `friends-mobile/` on 2026-12-06.

## Data at rest

| Asset | Protection | Code |
|---|---|---|
| Whole database (people, stories, relations) | SQLite file in the app sandbox, **not encrypted by the app**; relies on device encryption and the OS app sandbox | `lib/db/index.ts` |
| Secrets tab | XChaCha20-Poly1305 with a fresh 24-byte nonce per message, stored as `v2:` + base64(nonce ‖ ciphertext+tag); wrong key or tampering fails to decrypt | `lib/crypto/aead.ts` |
| Secrets key, biometric mode | random 256-bit key in `expo-secure-store` (Keychain / Android Keystore), `WHEN_PASSCODE_SET_THIS_DEVICE_ONLY`; read only after biometric or device-credential auth | `lib/crypto/biometric-secrets.ts` |
| Secrets key, password mode | random data key wrapped with a key derived by Argon2id (19 MiB, t=2, p=1, 16-byte salt); only the wrapped record is stored | `lib/crypto/password-kdf.ts` |
| AI API keys | `expo-secure-store` | `store/useSettings.ts` |

Behaviour worth knowing:
- Unlock happens **once per visit** to the Secrets screen (`unlockSession`). The key lives in memory only and is dropped when the user leaves the screen or backgrounds the app. Unlock takes about 3 s in password mode on an iPhone; tune `DEFAULT_KDF` only if that bothers you.
- The old repeating-key XOR format is **intentionally unreadable**; those secrets must be re-entered (issue 13).
- Deleting a secret clears its ciphertext, not just a flag.
- Device backups may include the app database (not verified for this app's Android/iOS settings); exports (JSON, CSV, Obsidian) are **unencrypted files** the user chooses where to send.

## Data leaving the device

Story text, people names and existing relations are sent to the AI provider the user selected (Anthropic or Google Gemini) on every extraction; only people whose names appear in the story are included. Secrets are never part of the prompt. API keys are the user's own, so there is no proxy and no shared key in the app. Prompts and responses are kept in `debugInfo` on the story for the developer screens; do not treat them as private from someone who has the unlocked phone.

## Injection

All queries go through Drizzle, which parameterises values. The few raw `sql` fragments (`hooks/usePeople.ts`) interpolate **values** through the template tag (parameters) or contain only literals. There is no string-built SQL with user input.

**About the old "76 SQL injection tests" report:** that suite only checked that its own helper accepted strings and never touched a database, so it was deleted (Dec 2026). The protection is the parameterised API above. Since Dec 2026 `lib/db/__tests__/injection.sql.test.ts` runs hostile strings (stacked statements, tautologies, UNION, comments, blind, NUL, LIKE wildcards) through the real Drizzle queries against an in-memory SQLite and checks they are stored verbatim, never executed and never leak other users' rows. Mutation testing (`npm run mutants`, see [MUTANTS.md](MUTANTS.md)) checks that these tests fail when the protection is removed.

## Logging

Release builds silence `console.log`. Errors and warnings are still printed; never put secret text, keys or full stories in an error message.

## Open items

- AI calls have only a local limit of 20 per minute (see [AI_ERROR_HANDLING.md](AI_ERROR_HANDLING.md)); there is no daily or monthly budget.
- The database is not encrypted at rest by the app (SQLCipher would be the option).
- Exports are plain files; consider a warning or optional encryption.
- R8/minification is deliberately off for Android (`HANDOFF.md`).
- Argon2 parameters sit at the OWASP minimum.
