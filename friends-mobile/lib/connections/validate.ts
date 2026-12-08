export type ConnectionProblem = 'self' | 'duplicate';

type Link = { person1Id: string; person2Id: string; relationshipType: string };

/**
 * Why a connection should not be created, or null if it is fine.
 * - `self`: both ends are the same person.
 * - `duplicate`: the same pair already has a link of this type, in either direction.
 * The database has no CHECK or unique index for these, so every writer goes through here.
 */
export function findConnectionProblem(
  candidate: Link,
  existing: ReadonlyArray<Link>
): ConnectionProblem | null {
  if (candidate.person1Id === candidate.person2Id) return 'self';
  const dup = existing.some(
    (c) =>
      c.relationshipType === candidate.relationshipType &&
      ((c.person1Id === candidate.person1Id && c.person2Id === candidate.person2Id) ||
        (c.person1Id === candidate.person2Id && c.person2Id === candidate.person1Id))
  );
  return dup ? 'duplicate' : null;
}
