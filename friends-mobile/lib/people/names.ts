import { tr } from '@/lib/i18n/labels';
import { db } from '@/lib/db';
import { people, type Person } from '@/lib/db/schema';
import { activePeople } from '@/lib/db/filters';
import { sameText as normalizePersonName } from '@/lib/utils/text';

export { sameText as normalizePersonName } from '@/lib/utils/text';

/**
 * The person who already has this name (archived ones count, so restoring someone can
 * never collide). Case-insensitive, ignores surrounding spaces. `excludeId` lets an
 * edit keep its own name. Compared in JS: SQLite's `lower()` only knows ASCII, so
 * "Łukasz" would never match itself.
 */
export async function findPersonByName(
  userId: string,
  name: string,
  excludeId?: string
): Promise<Person | undefined> {
  const wanted = normalizePersonName(name);
  const everyone = (await db.select().from(people).where(activePeople(userId))) as Person[];
  return everyone.find((p) => p.id !== excludeId && normalizePersonName(p.name) === wanted);
}

export async function checkNameExists(
  userId: string,
  name: string,
  excludeId?: string
): Promise<boolean> {
  return !!(await findPersonByName(userId, name, excludeId));
}

export class NameTakenError extends Error {
  constructor(name: string, archived: boolean) {
    super(
      archived
        ? tr(
            'errors.nameTakenArchived',
            `${name} is in the archive. Restore them from Menu → Archive, or use another name.`,
            { name }
          )
        : tr('errors.nameTaken', `A person named "${name}" already exists`, { name })
    );
    this.name = 'NameTakenError';
  }
}

export async function assertNameFree(userId: string, name: string, excludeId?: string) {
  const taken = await findPersonByName(userId, name, excludeId);
  if (taken) throw new NameTakenError(taken.name, taken.status === 'archived');
}
