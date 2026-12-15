# 40 — Check the audit fixes on both phones

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

## Goal
The fixes for issues 26-36 pass automated tests, but nobody has seen them on a phone.

## Tasks
- [ ] Install over the existing app (never uninstall); old data opens, and the app starts normally.
- [ ] Story with an ambiguous name: the dialog appears, nothing is saved until you answer, facts are saved once. Same from the story's own screen.
- [ ] Leave the story screen with unsaved text: back arrow, Android back, iOS swipe. "Discard" leaves, saving does not ask.
- [ ] iPhone: profile menu → Move to archive → the reason sheet opens; menu → photo → the picker opens.
- [ ] Archived person: connections visible on their profile, names kept in the timeline, reminder gone.
- [ ] Export JSON, then import it: nothing is added twice.
- [ ] Party planner: a guest with an allergy shows under "Allergies & diets".
- [ ] Reminder arrives while the app is open; tapping one opens the person, also from a closed app; Android 13+ asks for permission on a fresh install.
- [ ] Secrets: cancel the prompt (no error), unlock with device PIN only, send the app to the background and return (asks again once).
- [ ] One extraction with each provider: Gemini, Claude, Ollama. On a release build, check that Android allows plain http to Ollama.
- [ ] Sentry receives a test crash without console text.

## Out of scope
New features.

## Open questions
None.
