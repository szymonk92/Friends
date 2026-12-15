import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { visiblePeople } from '@/lib/db/filters';
import { connections, people } from '@/lib/db/schema';

const visibleIds = (userId: string) =>
  db.select({ id: people.id }).from(people).where(visiblePeople(userId));

/**
 * Every link whose two ends are visible: not deleted (rows from before delete-cascade was
 * added may point at deleted people) and not archived (those links come back on restore).
 */
export function listConnections(userId: string) {
  return db
    .select()
    .from(connections)
    .where(
      and(
        eq(connections.userId, userId),
        isNull(connections.deletedAt),
        inArray(connections.person1Id, visibleIds(userId)),
        inArray(connections.person2Id, visibleIds(userId))
      )
    )
    .orderBy(desc(connections.createdAt));
}

/**
 * One person's links. Only the *other* end has to be visible: an archived person's own
 * profile still shows who they are connected to. Partner first, then newest.
 */
export async function listPersonConnections(userId: string, personId: string) {
  const rows = await db
    .select()
    .from(connections)
    .where(
      and(
        eq(connections.userId, userId),
        isNull(connections.deletedAt),
        or(
          and(eq(connections.person1Id, personId), inArray(connections.person2Id, visibleIds(userId))),
          and(eq(connections.person2Id, personId), inArray(connections.person1Id, visibleIds(userId)))
        )
      )
    )
    .orderBy(desc(connections.createdAt));
  return rows.sort(
    (a, b) => Number(b.relationshipType === 'partner') - Number(a.relationshipType === 'partner')
  );
}
