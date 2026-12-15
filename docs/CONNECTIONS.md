# Connections (person to person)

A **connection** links two people; a **relation** is a fact about one person ([RELATION_USAGE_GUIDE.md](RELATION_USAGE_GUIDE.md)). Table: `connections` in `friends-mobile/lib/db/schema.ts`. Display logic: `lib/connections/describeConnection.ts`. Known defects: [audits/CONNECTIONS_AUDIT_2026-10.md](audits/CONNECTIONS_AUDIT_2026-10.md).

## Model

One row per link, no mirrored row:

| Column | Meaning |
|---|---|
| `person1Id`, `person2Id` | the two endpoints; `person1Id` is the profile the link was created from |
| `relationshipType` | `friend`, `family`, `colleague`, `partner`, `ex-partner`, `acquaintance`, `parent`, `child`, `sibling`, `pet` |
| `qualifier` | free-text label ("Best friend", "Stepdaughter") |
| `status` | `active`, `inactive`, `ended`, `complicated` |
| `strength` | 0 to 1, default 0.5, drives line weight in the graph |
| `startDate`, `endDate`, `endReason` | when and why a link ended (`divorce`, `breakup`, `falling_out`, `death`, `lost_touch`, `other`) |
| `hideFromSuggestions` | stops the graph from proposing this pair |

## Asymmetric links

`friend`, `colleague`, `partner`, `sibling` and similar read the same from both sides. `parent`/`child` and `pet` do not, and are solved **by type, not by a second qualifier column**:

- `relationshipType` names the role of **person2 relative to person1**. `child` means person1 is the parent; `parent` means person1 is the child.
- `describeConnection(connection, connectedEntity, viewerId)` flips the label by viewer: on the parent's profile the link reads "Child", on the child's profile it reads "Parent".
- Pet links are decided by `entityType`: on the owner's profile "Pet · Cat", on the pet's "Owner", whichever side created the row.
- The qualifier is shown as-is from both sides, so "Daughter" typed on the parent's side also appears on the child's side. An inverse qualifier column (`person1Role`/`person2Role`) was proposed and **not built**; `parent`/`child` types cover the common case.

Picker layout (`FAMILY_SUBTYPES` in `lib/constants/relations.ts`): `family` is a wrapper; Parent, Child and Sibling appear once it is chosen.

## Lifecycle

- Ending a link sets `status = 'ended'` plus `endDate` and `endReason`. The `relationship_history` table exists in the schema but nothing writes to it yet.
- Soft-deleting a person soft-deletes their connections in the same transaction (`useDeletePerson`).
- Partner and ex-partner (and friend, family) always make the other person a primary contact (`ALWAYS_PRIMARY_RELATIONSHIPS`).

## Graph

`app/network.tsx` draws connections with Skia and d3-force (`lib/graph/layout.ts`). `lib/graph/suggestions.ts` proposes *possible* links between people who appear together in stories and have no connection yet (excluding `hideFromSuggestions`). See [VISUALIZATION_AND_EXAMPLES.md](VISUALIZATION_AND_EXAMPLES.md).

## Guards

`findConnectionProblem` (`lib/connections/validate.ts`) rejects a link from a person to themselves and a second link of the same type between the same pair, in either direction. It runs in `useCreateConnection` (the single write path) and in the connection form, which shows a message instead of an error. The database itself still has no `CHECK` or unique index, so anything that writes with raw SQL bypasses it. Fixes audit CN-01.

## Known gaps (from the Oct 2026 audit)

- Links to Me or to deleted people can be counted but not shown (CN-02).
