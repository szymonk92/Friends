# Relation Usage Guide

**Source of truth:** `friends-mobile/lib/constants/relations.ts` (`ALLOWED_RELATION_TYPES`), `lib/db/schema.ts` (`relations` table), and the extraction prompt in `lib/ai/prompts.ts`.

A **relation** is one fact about one person: `subject —type→ objectLabel`, for example *Ola —LIKES→ ice cream*. Do not confuse it with a **connection** (person-to-person link, see [CONNECTIONS.md](CONNECTIONS.md)).

## The 13 relation types

12 types are available to the AI and the manual picker. `HAS_IMPORTANT_DATE` is reserved for the birthday/anniversary UI (`PersonImportantDates`) and is kept out of both.

| Type | Use for | Intensity | Example |
|---|---|---|---|
| `LIKES` | enjoys, prefers, loves | yes | Ola LIKES ice cream (strong) |
| `DISLIKES` | dislikes, hates. A taste, not a rule | yes | Mark DISLIKES cilantro |
| `AVOIDS` | a hard rule: allergy, medical restriction, diet, sobriety, ethics | yes | Sarah AVOIDS peanuts |
| `IS` | identity, role, profession, trait, belief, diet label | yes | Sarah IS vegetarian |
| `HAS` | possesses an object, property or physical trait | no | Tom HAS glasses |
| `LIVES_IN` | residence (current, past or future via `status`) | no | Ola LIVES_IN Kraków |
| `CAN` | ability or skill (intensity = skill level) | yes | Mark CAN play guitar (strong = expert) |
| `DOES` | habit, routine, regularly repeated activity | yes | Ola DOES run on Sundays |
| `DID` | one-off past event or experience | yes | Ola DID visit Japan |
| `WANTS` | goal, aspiration, dream | yes | Tom WANTS to learn Spanish |
| `STRUGGLES_WITH` | ongoing difficulty, health condition, hardship | yes | Anna STRUGGLES_WITH insomnia |
| `KNOWS` | unquantified social link to a person, place or group. Not for skills | no | Ola KNOWS the Nowak family |
| `HAS_IMPORTANT_DATE` | birthday, anniversary (reserved, UI only) | no | Anna HAS_IMPORTANT_DATE 2019-06 |

"No intensity" types are listed in `TYPES_WITHOUT_INTENSITY` (`HAS`, `LIVES_IN`, `KNOWS`); the form hides the picker for them.

## Decision tree

1. Is it a **hard rule** (allergy, medical, diet, sobriety, ethics)? → `AVOIDS`. Never `DISLIKES`.
2. Is it a **taste**? → `LIKES` or `DISLIKES`.
3. Is it **what the person is** (role, trait, belief, "vegan")? → `IS`.
4. Is it something they **own or physically have**? → `HAS`.
5. Is it **where they live**? → `LIVES_IN`.
6. Is it an **ability**? → `CAN`. ("knows how to swim" is `CAN`, not `KNOWS`.)
7. Is it **repeated**? → `DOES`. A **single event**? → `DID`.
8. Is it a **goal or dream**? → `WANTS`. An **ongoing difficulty**? → `STRUGGLES_WITH`.
9. Is it **who/where they know**? → `KNOWS`.

If nothing fits, do not invent a type: store the fact in the person's notes or in the story.

## Three independent axes

| Axis | Field | Values | Answers |
|---|---|---|---|
| Strength | `intensity` | `weak`, `medium`, `strong`, `unknown` | how strong / severe / skilled |
| Time | `status` | `current`, `past`, `future`, `aspiration` | when it holds |
| Certainty of the speaker | `assertion` | `asserted`, `speculation`, `reported`, `aspiration` | how the user knows it |

Rules that matter:
- "Used to live in Sicily" is `status: past`, never a low intensity. A former identity is `IS` with `status: past`, there is no separate "was" type.
- `valid_from` / `valid_to` hold exact dates when known.
- `confidence` (0 to 1) is the AI's own certainty; manual entries default to 1.0.
- `source`: `manual`, `ai_extraction`, `question_mode`, `voice_note` or `import`.

## Diet shortcuts

The edit-person screen has one-tap chips (`DIET_PRESETS` in `relations.ts`). Each chip is an ordinary relation with a fixed English label, so filters, the party planner and conflict checks see the same string:

| Chip | Stored as |
|---|---|
| vegetarian | `IS` "vegetarian" |
| vegan | `IS` "vegan" |
| lactose intolerant | `IS` "lactose intolerant" |
| gluten free | `AVOIDS` "gluten" |
| no alcohol | `AVOIDS` "alcohol" |

## Contradictions

Manual entry runs `findDirectContradiction`: you cannot add `LIKES` x when a current `DISLIKES` or `AVOIDS` x exists (and the reverse). Past relations are ignored. Ingredient-level conflicts ("AVOIDS dairy" vs "LIKES ice cream") are left to the AI; see [CONFLICT_DETECTION.md](CONFLICT_DETECTION.md).

## Not relation types any more

Earlier designs listed 20 types (`BELIEVES`, `FEARS`, `HATES`, `WORKS_WITH`, `FAMILY_OF`, `FRIEND_OF`, `VISITED`, ...). They were merged: belief into `IS`, fear into `STRUGGLES_WITH` or `AVOIDS`, hate into `DISLIKES`, visited into `DID`. Person-to-person links (family, friend, partner, colleague) live in the `connections` table, not in `relations`.
