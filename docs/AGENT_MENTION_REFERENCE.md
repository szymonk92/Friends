# @mentions in Stories

How to refer to people in a story so extraction links them correctly. Sources: `friends-mobile/components/story/MentionTextInput.tsx`, `app/story/addStory.tsx`, and the prompt rules in `lib/ai/prompts.ts`.

## Syntax

| Write | Meaning |
|---|---|
| `@Sarah` | An **existing** person. Typing `@` opens autocomplete (top 5 matches by name or nickname); picking one inserts `@Full Name `. |
| `@+Fabian` | **Add a new** person on the fly. No autocomplete. |
| `Sarah` (plain) | Resolved by the model; see below. |

The `@` or `@+` is stripped before the name is used; it is never part of the person's name.

## How the model resolves plain names

1. A person selected in the UI (tag picker) or resolved from an earlier ambiguity prompt is **confirmed present** and keeps their ID.
2. `@Name` is matched to an existing person; `@+Name` creates one (and is checked for duplicates).
3. A name the user chose to treat as **NEW** is created even if someone with that name exists (stored as `Name (2)` if the exact name is taken).
4. A plain, very unique name is assumed to be the existing person.
5. A plain, **common** name (Ola, David, Mike) with several matches and no clarifying context ("my wife Ola") is returned in `ambiguousMatches`. The app then asks the user to pick a person, **NEW**, or **IGNORE**, and re-runs extraction with that choice.
6. A name that matches nobody becomes a new person.

## Writing good stories

- Use `@` for existing people the first time they appear; pronouns afterwards are fine.
- Add context for common names: "my colleague @Ola" or "Ola from the climbing group".
- Say the relationship in words ("her friend @+Fabian", "Sarah's mother Ewa"); that is what produces connections and `mentioned` people.
- One fact per clause extracts better than long chains, and adjectives of strength ("loves", "sometimes", "would never") map to intensity.
- Tense matters: "used to live in X" is stored as past, "wants to" as a goal.

## Known limits

- The mention highlighter uses `/@(\w+)/`, so it matches **one ASCII word**. `@Ola Nowak` is highlighted as `@Ola`, and a name starting with a non-ASCII letter (for example `@Łukasz`, `@Żaneta`) is not detected by the input component at all. The raw text still reaches the model, which usually copes, but the UI does not track those mentions.
- Autocomplete stops at the first space after `@`, so type the first name and pick the suggestion.
- Autocomplete does not hide deleted people.
