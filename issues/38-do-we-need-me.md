# 38 — Stop showing "Me" as a person

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P2 · **Effort:** S

## Goal
Everything in the app is already relative to the user, so "Me" should not look like one more person. The row itself is still needed: it holds the user's own likes, used by Shared interests, the "You & X" comparison and search.

## Tasks
- [x] (2026-12-17) Remove "Me" from the person picker in `app/person/connection-form.tsx`: `relationshipType` and `metDate` on the person already say how you know them.
- [x] Existing connections to "Me" are kept and still resolve in the connection form; only the picker no longer offers "Me". Decision: no migration (open question below is still open).
- [x] "About me" section in the menu (`app/menu.tsx`) opens the profile. Give the user's own likes a proper entry point ("About me" in the menu); today the profile is only reachable from search results and the dev screen.
- [x] Profile header/sheet show "You"; other places not yet. Show "You" instead of the stored name wherever it appears.

## Out of scope
Deleting the row or the `self` type.

## Open questions
Is there any connection to "Me" that `relationshipType` cannot express (for example your own partner, parents or children)?
