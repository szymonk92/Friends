# 27 — Party planner ignores allergies and diets

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

## Goal
`app/party-planner.tsx` only reads LIKES and DISLIKES. Allergies and hard rules are stored as AVOIDS (and diets as IS), so a peanut allergy never reaches the "avoid" list, and peanuts can be recommended if others like them.

## Tasks
- [ ] Add AVOIDS to `avoid`, listed first, and never recommend an item any guest avoids.
- [ ] Include IS vegan/vegetarian/etc. from the diet keys in `lib/constants/relations.ts`.
- [ ] Move the calculation to `lib/` with a test.

## Out of scope
Ingredient reasoning (peanut → satay).

## Open questions
None.
