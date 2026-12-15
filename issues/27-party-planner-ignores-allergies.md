# 27 — Party planner ignores allergies and diets

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

> **2026-12-15:** `lib/party/food.ts`; allergies and diets are listed first, with names. Tested with Jest, not yet on a phone (issue 40).

## Goal
`app/party-planner.tsx` only reads LIKES and DISLIKES. Allergies and hard rules are stored as AVOIDS (and diets as IS), so a peanut allergy never reaches the "avoid" list, and peanuts can be recommended if others like them.

## Tasks
- [x] Add AVOIDS to `avoid`, listed first, and never recommend an item any guest avoids.
- [x] Include IS vegan/vegetarian/etc. from the diet keys in `lib/constants/relations.ts`.
- [x] Move the calculation to `lib/` with a test.

## Out of scope
Ingredient reasoning (peanut → satay).

## Open questions
None.
