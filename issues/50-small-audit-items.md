# 50 — Small audit items: wording, i18n, CI, dead code

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P3 · **Effort:** M

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
Clean up what the audit found that is not urgent.

## Tasks
- [ ] `app/story/addStory.tsx:247`: "View People" opens the stories list.
- [ ] Export shows "exported successfully" when the share sheet was cancelled or is unavailable.
- [ ] `components/person/PersonQuickActions.tsx:36`: "Special" is stored as `social_media`. Timeline types (`met`, `called`, …) are not in the schema enum either (`as any`).
- [x] Onboarding and Settings say "Friends" and "Personal CRM"; the product is Inner Circle.
- [ ] Hardcoded English: `PersonPhotos.tsx:87`, `TimelineEventItem.tsx:151` (guests), `AIConfiguration.tsx:58,70`, `useSecrets.ts`, `useConnections.ts:53`, `usePeople.ts:197`, `rate-limit.ts:12`, export dialog titles.
- [x] `hooks/useGifts.ts:43,137`: unguarded `JSON.parse`; use `parseJsonObject`.
- [x] CI runs only the `lib/ai`, `store` and `lib/db` tests, not the full suite.
- [ ] Jest ends with "worker process has failed to exit gracefully": a leaking timer or handle.
- [ ] `@react-buoy/core` (dev tool) is a production dependency, imported in `app/_layout.tsx:11`.
- [ ] Seven Expo packages are one patch behind (`npx expo install --check`).
- [ ] `npm audit`: 10 transitive advisories (2 high, build tooling and `react-native-svg`). Only breaking downgrades are offered; re-check with the next SDK.
- [ ] About 99 uses of `any` outside tests, against the project rule.
- [ ] Unused tables `magic_link_tokens` and `sessions`; `CLAUDE.md` lists React Hook Form and `constants/`, which do not exist; `.env.example` has an unused `ANTHROPIC_API_KEY`.

Done of the hardcoded English (2027-01-01): photo hint, guest count, export dialog titles. The rest is open.

## Out of scope
New features.

## Open questions
None.
