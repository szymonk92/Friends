# 37 — Align dependencies with Expo SDK 58

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P3 · **Effort:** S

## Goal
`npx expo-doctor` is clean.

## Tasks
- [ ] 9 packages are behind (expo 58.1.3, react-native 0.88.2, expo-router 58.1, screens 4.31, …): `npx expo install --fix`.
- [ ] PR #16 raised `@sentry/react-native` to 8.38 while Expo 58 expects ~8.28.1. Go back, or exclude it on purpose, and test a native build.
- [ ] `npm audit --omit=dev`: 9 moderate, in build tooling (minimatch/glob). No forced fix.
- [x] `.github/agents/friendz.agent.md` still lists expo-sqlite 16, Drizzle 0.44 and Testing Library.

## Out of scope
None.

## Open questions
Not done on 2026-12-15: it changes native code, no phone was connected, and the Mac had under 3 GB free, too little for a native build.
