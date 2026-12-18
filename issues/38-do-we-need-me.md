# 38 — Stop showing "Me" as a person

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P2 · **Effort:** S

## Goal
Everything in the app is already relative to the user, so "Me" should not look like one more person. The row itself is still needed: it holds the user's own likes, used by Shared interests, the "You & X" comparison and search.

## Tasks
- [x] (2026-12-17) Remove "Me" from the person picker in `app/person/connection-form.tsx`: `relationshipType` and `metDate` on the person already say how you know them.
- [x] Existing connections to "Me" are kept and still resolve in the connection form; only the picker no longer offers "Me". Decision: no migration (open question below is still open).
- [x] "About me" in the menu was added and then removed on 2026-12-18 (not needed). The profile is reachable again only from search results and the dev screen.
- [x] (2026-12-18) "You" instead of the stored name in the profile header, connection lists (`lib/people/displayName.ts`), network details, connection edit and shared interests.

## Out of scope
Deleting the row or the `self` type.

## Open questions
Is there any connection to "Me" that `relationshipType` cannot express (for example your own partner, parents or children)?
