import { foldText, isDense } from '@/lib/utils/text';

export type KnownPerson = { id: string; name: string; nickname?: string | null };

// Polish consonant changes before -e/-i endings: Marta → Marcie, Monika → Monice, Olga → Oldze.
const SOFTENED: Record<string, string> = { t: 'c', k: 'c', g: 'dz' };

// German "Müller" is typed "Mueller" when there is no ü key. foldText makes the first "muller",
// so both sides drop the e after a/o/u: "mueller" → "muller". Costs a false hit on a name
// like "Samuel" vs "Samul", which only means one more candidate for the model.
const key = (v: string) => foldText(v).replace(/([aou])e/g, '$1');

/** Beginnings a declined form of this (folded) name can have: anna → ann(a), marek → mark(iem). */
function stems(name: string): string[] {
  const base = name.replace(/[aeiouy]$/, '');
  const last = base.slice(-1);
  return [
    base,
    base.replace(/i?e([a-z])$/, '$1'), // Paweł → Pawł-em, Marek → Mark-iem
    ...(SOFTENED[last] ? [base.slice(0, -1) + SOFTENED[last]] : []),
  ];
}

/**
 * People a story may be about. Looks for first name, last name and nickname, allowing for
 * Polish declension ("z Anną"), German endings ("Annas"), Hebrew prefixes ("לדוד") and
 * scripts without spaces ("田中さんと").
 * ponytail: prefix heuristic, not a real stemmer. It errs towards including someone;
 * the model makes the final call.
 */
export function filterRelevantPeople(storyText: string, everyone: KnownPerson[]): KnownPerson[] {
  const story = key(storyText);
  const words = [...new Set(story.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])];

  const mentioned = (part: string) => {
    if (words.includes(part)) return true;
    if (isDense(part)) return part.length >= 2 && story.includes(part);
    if (/^\p{Script=Hebrew}+$/u.test(part)) {
      return words.some((w) => w.endsWith(part) && /^[ובלמשהכ]{1,2}$/.test(w.slice(0, -part.length)));
    }
    if (part.length < 3) return false;
    return stems(part).some((stem) =>
      words.some((w) =>
        stem.length >= 3
          ? w.startsWith(stem) && w.length <= part.length + 3
          : // "Ola" → "Olą", "Ewa" → "Ewie": a two-letter stem needs a real ending.
            w.startsWith(stem) && /^(a|e|y|i|o|u|ie)$/.test(w.slice(stem.length))
      )
    );
  };

  return everyone.filter((p) =>
    key(`${p.name} ${p.nickname ?? ''}`)
      .split(/[^\p{L}\p{M}\p{N}]+/u)
      .some((part) => part && mentioned(part))
  );
}
