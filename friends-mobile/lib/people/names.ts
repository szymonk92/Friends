import { and, ne, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { people } from '@/lib/db/schema';
import { activePeople } from '@/lib/db/filters';

/**
 * Is this name already taken by a person (archived ones count, so restoring someone can
 * never collide)? Case-insensitive, ignores surrounding spaces. `excludeId` lets an
 * edit keep its own name.
 */
export async function checkNameExists(
  userId: string,
  name: string,
  excludeId?: string
): Promise<boolean> {
  const normalizedName = name.trim().toLowerCase();
  const conditions = [
    activePeople(userId),
    sql`lower(${people.name}) = ${normalizedName}`,
    ...(excludeId ? [ne(people.id, excludeId)] : []),
  ];
  const existing = await db
    .select({ id: people.id })
    .from(people)
    .where(and(...conditions))
    .limit(1);
  return existing.length > 0;
}
