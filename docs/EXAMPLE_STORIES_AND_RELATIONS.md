# Example Stories and Extracted Relations

Illustrative examples of what the extraction pipeline should produce (actual output varies by model). Types are explained in [RELATION_USAGE_GUIDE.md](RELATION_USAGE_GUIDE.md). Confidence values decide the route: see [AI_EXTRACTION_STRATEGY.md](AI_EXTRACTION_STRATEGY.md#auto-accept-thresholds).

## 1. Simple preferences

> "I met Ola 10 years ago, we have been to Italy together many times, we always eat ice cream."

| Subject | Type | Object | Intensity | Status | Notes |
|---|---|---|---|---|---|
| Ola | `DID` | trip to Italy | strong | past | repeated trips; could also be `DOES` |
| Ola | `LIKES` | ice cream | strong | current | "always" |

## 2. Hard restriction vs taste

> "Sarah is vegetarian now. She hates cilantro and she is allergic to peanuts."

| Subject | Type | Object | Status |
|---|---|---|---|
| Sarah | `IS` | vegetarian | current |
| Sarah | `DISLIKES` | cilantro | current |
| Sarah | `AVOIDS` | peanuts | current |

The allergy is `AVOIDS`, not `DISLIKES`. "Now" implies earlier meat-eating; the model may also propose a conflict against an existing `LIKES` bacon.

## 3. Tense: past, future, aspiration

> "Mark used to live in Sicily. He wants to move to Rzeszów."

| Subject | Type | Object | Status |
|---|---|---|---|
| Mark | `LIVES_IN` | Sicily | past |
| Mark | `LIVES_IN` | Rzeszów | future |
| Mark | `WANTS` | move to Rzeszów | current |

Tense goes in `status`, never in `intensity`. `LIVES_IN` has no intensity.

## 4. Skill and habit

> "Tom plays guitar really well and goes running every Sunday."

| Subject | Type | Object | Intensity |
|---|---|---|---|
| Tom | `CAN` | play guitar | strong |
| Tom | `DOES` | run on Sundays | medium |

## 5. Ability is not `KNOWS`

> "Anna knows how to swim and knows the whole Nowak family."

| Subject | Type | Object |
|---|---|---|
| Anna | `CAN` | swim |
| Anna | `KNOWS` | Nowak family |

## 6. Ingredient conflict (queued, not saved)

Existing: *John AVOIDS dairy*. Story: "John loves ice cream."

The model returns a `conflicts[]` entry (`type: ingredient_conflict`) with the reasoning "ice cream contains milk and cream". The new `LIKES ice cream` is saved to `pending_extractions` with `isConflict = true` and the description, and appears in the review queue.

## 7. Ambiguous name

Existing people: *Ola Kowalska*, *Ola Nowak*. Story: "Ola loves jazz."

A bare common first name with several matches goes into `ambiguousMatches[]`; the user picks one of the matches or **NEW** (a new person, auto-suffixed "Ola (2)" if the name is taken).
An `@Ola Nowak` mention, or picking the person in the tag picker, tells the model who is meant. `@+Fabian` creates a new person. See [AGENT_MENTION_REFERENCE.md](AGENT_MENTION_REFERENCE.md).

## 8. Mentioned person

> "Sarah's mother Ewa makes great pierogi."

Ewa is created as a `mentioned` person (not `primary`), with *Ewa DOES make pierogi* (medium). The family link between Sarah and Ewa is a connection, which the user adds on the person screen.
