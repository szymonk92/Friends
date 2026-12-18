import { db } from '@/lib/db';
import { people } from '@/lib/db/schema';
import { activePeople } from '@/lib/db/filters';
import { foldText } from '@/lib/utils/text';

export type PersonSuggestion = { id: string; name: string; nickname: string | null };

/**
 * @mention autocomplete: up to `limit` people whose name or nickname contains `query`.
 * Filtered in JS because SQLite's LIKE only ignores case for ASCII ("łu" missed Łukasz).
 */
export async function searchPeopleByName(
  userId: string,
  query: string,
  limit = 5
): Promise<PersonSuggestion[]> {
  const wanted = foldText(query);
  const everyone = await db
    .select({ id: people.id, name: people.name, nickname: people.nickname })
    .from(people)
    .where(activePeople(userId));
  return everyone
    .filter((p) => [p.name, p.nickname ?? ''].some((n) => foldText(n).includes(wanted)))
    .slice(0, limit);
}

/** Every active name and nickname, for matching `@mentions` in scripts written without spaces. */
export async function listPersonNames(userId: string): Promise<string[]> {
  const rows = await db
    .select({ name: people.name, nickname: people.nickname })
    .from(people)
    .where(activePeople(userId));
  return rows.flatMap((p) => [p.name, p.nickname ?? '']).filter(Boolean);
}
