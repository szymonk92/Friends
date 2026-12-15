import { and, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { people } from '@/lib/db/schema';
import { activePeople } from '@/lib/db/filters';

/**
 * Escape `%`, `_` and `\` so user text is matched literally inside LIKE. Without this,
 * typing `_` or `%` in the @mention box would match every person.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export type PersonSuggestion = { id: string; name: string; nickname: string | null };

/** @mention autocomplete: up to `limit` people whose name or nickname contains `query`. */
export async function searchPeopleByName(
  userId: string,
  query: string,
  limit = 5
): Promise<PersonSuggestion[]> {
  const pattern = `%${escapeLike(query)}%`;
  return db
    .select({ id: people.id, name: people.name, nickname: people.nickname })
    .from(people)
    .where(
      and(
        activePeople(userId),
        or(
          sql`${people.name} LIKE ${pattern} ESCAPE '\\'`,
          sql`${people.nickname} LIKE ${pattern} ESCAPE '\\'`
        )
      )
    )
    .limit(limit);
}

