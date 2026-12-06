# Network Graph

The "who knows whom" view. Sources: `friends-mobile/app/network.tsx`, `components/graph/ForceDirectedGraph.tsx`, `components/graph/NetworkPersonDetails.tsx`, `lib/graph/layout.ts`, `lib/graph/suggestions.ts`. Related screen: `app/shared-interests.tsx`. Work history: issues 01 to 03 in [../issues/](../issues/README.md).

The earlier design in this file (hierarchical ontology, 8 core relations, web charts) was never built.

## What the screen shows

- **Nodes** are active people (avatar, name). **Edges** are rows from `connections` (see [CONNECTIONS.md](CONNECTIONS.md)); line width grows with `strength` (`0.75 + strength * 2` px, thicker when a node is selected).
- **Tap a person** to select them; `NetworkPersonDetails` shows their top relations (likes, dislikes, avoids, skills, habits, wants) and their links, each opening that person's profile.
- **Filters** (toggle in the app bar): by the person's `relationshipType` (friend, family, ...) and by tag. People who do not match are removed from the graph, along with their edges.
- **Suggested connections**: pairs mentioned together in stories with no link yet, most shared stories first (max 5). Accepting one creates an `acquaintance` connection, which the user can then edit.
- **Shared interests** (`/shared-interests`): groups people by identical `LIKES` labels, including Me.

## Layout

`layoutGraph` runs d3-force to completion synchronously (300 ticks): link force with distance 80, many-body charge, collision at node radius 26, and weak `forceX`/`forceY` (not `forceCenter`) so unconnected people stay near the middle. Known nodes keep their previous position when the data changes, so the graph does not jump after an edit. Fine for a few hundred people; past roughly a thousand it should move to a worker.

## Rendering and gestures

Skia canvas (`@shopify/react-native-skia`) with pan, pinch, tap and double-tap through gesture-handler. The page `ScrollView` is locked while a finger is on the graph (`onTouchingChange`), and pinch zooms around the selected person if there is one. Gestures on gesture-handler 3 have not been hand-tested on both phones (see `HANDOFF.md`).

## Data rules

- Only people passing `activePeople` and non-deleted connections are drawn; edges to missing nodes and self-loops are dropped in `layoutGraph`.
- Suggestions come from `stories.peopleIds` (written at extraction time); older stories fall back to `extractedData`.
- Pets can appear as nodes via `pet` connections.

## Known issues

Links to Me or to deleted people can be counted but not drawn (audit CN-02), and self-links can exist (CN-01). See [audits/CONNECTIONS_AUDIT_2026-10.md](audits/CONNECTIONS_AUDIT_2026-10.md).
