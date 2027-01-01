# 48 — Accessibility: unlabelled buttons, low contrast

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P2 · **Effort:** M

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
The app is usable with TalkBack/VoiceOver and readable in daylight.

## Tasks
- [x] `components/IconCircle.tsx` and `components/HeaderBack.tsx` set no label or role, so back, search, add, filter and more are announced as nothing useful. Make `label` a required prop on `IconCircle`; fix `HeaderBack` once.
- [x] `components/Pill.tsx`: no `button` role or `selected` state on filters; "Remove …" is hardcoded English.
- [x] `lib/design/tokens.ts`: contrast on `paper` is below 4.5:1 for `textDim` 2.04, `textMute2` 2.61, `textMute` 3.20, `textMute3` 3.51, `warn` 3.63. These colour 12-13 px text (times, counts, subtitles). Darken the tokens.
- [x] `components/FzDialog.tsx:52`: in delete dialogs the destructive button gets the filled primary style, the same as OK. Use `danger` for `destructive`.
- [ ] Check large system font sizes on a phone.

## Out of scope
Dark mode.

## Open questions
None.
