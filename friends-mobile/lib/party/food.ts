import { DIET_PRESETS } from '@/lib/constants/relations';
import { sameText as norm } from '@/lib/utils/text';

type Fact = { subjectId: string; relationType: string; objectLabel: string; status?: string | null };

export interface Guest {
  id: string;
  name: string;
  likes: string[];
  dislikes: string[];
  /** Allergies, hard rules and diets: AVOIDS facts plus "is vegan" and the like. */
  restrictions: string[];
}

export interface FoodPlan {
  recommended: { food: string; count: number }[];
  avoid: { food: string; count: number }[];
  restrictions: { label: string; guests: string[] }[];
}

const isDiet = (f: Fact) =>
  f.relationType === 'IS' &&
  DIET_PRESETS.some((p) => p.relationType === 'IS' && p.objectLabel === norm(f.objectLabel));

export function guestPreferences(id: string, name: string, facts: Fact[]): Guest {
  const mine = facts.filter((f) => f.subjectId === id && (f.status ?? 'current') === 'current');
  const labels = (keep: (f: Fact) => boolean) => mine.filter(keep).map((f) => f.objectLabel);
  return {
    id,
    name,
    likes: labels((f) => f.relationType === 'LIKES'),
    dislikes: labels((f) => f.relationType === 'DISLIKES'),
    restrictions: labels((f) => f.relationType === 'AVOIDS' || isDiet(f)),
  };
}

/** Who wants what, keyed case-insensitively, most guests first. */
function tally(guests: Guest[], pick: (g: Guest) => string[]) {
  const byKey = new Map<string, { label: string; guests: string[] }>();
  for (const guest of guests) {
    for (const key of new Set(pick(guest).map(norm))) {
      const entry = byKey.get(key) ?? {
        label: pick(guest).find((l) => norm(l) === key)!.trim(),
        guests: [],
      };
      entry.guests.push(guest.name);
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => b.guests.length - a.guests.length);
}

/**
 * Never recommends something a guest avoids or dislikes.
 * ponytail: compares words, not ingredients ("peanuts" blocks "peanuts with honey", not
 * "satay"). Restrictions are always listed by name so the host can judge the rest.
 */
export function planFood(guests: Guest[]): FoodPlan {
  const restrictions = tally(guests, (g) => g.restrictions);
  const disliked = tally(guests, (g) => g.dislikes);
  const blocked = [...restrictions, ...disliked].map((e) => norm(e.label));
  const count = (e: { label: string; guests: string[] }) => ({
    food: e.label,
    count: e.guests.length,
  });
  return {
    restrictions,
    avoid: disliked.map(count),
    recommended: tally(guests, (g) => g.likes)
      .filter((e) => e.guests.length >= guests.length / 2)
      .filter((e) => !blocked.some((b) => norm(e.label).includes(b) || b.includes(norm(e.label))))
      .map(count),
  };
}
