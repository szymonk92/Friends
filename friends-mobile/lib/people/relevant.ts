export type KnownPerson = { id: string; name: string; nickname?: string | null };

// Polish consonant changes before -e/-i endings: Marta → Marcie, Monika → Monice, Olga → Oldze.
const SOFTENED: Record<string, string> = { t: 'c', k: 'c', g: 'dz', ł: 'l' };

/** Beginnings a declined form of this name can have: Anna → ann(ą), Marek → mark(iem). */
function stems(name: string): string[] {
  const base = name.replace(/[aeiouyąęó]$/u, '');
  const last = base.slice(-1);
  return [
    base,
    base.replace(/i?e(\p{L})$/u, '$1'), // Paweł → Pawł-em, Marek → Mark-iem
    ...(SOFTENED[last] ? [base.slice(0, -1) + SOFTENED[last]] : []),
  ];
}

/**
 * People a story may be about. Matches whole words against first name, last name and
 * nickname, including Polish declension ("z Anną" finds Anna).
 * ponytail: prefix heuristic, not a real stemmer. It errs towards including someone;
 * the model makes the final call.
 */
export function filterRelevantPeople(storyText: string, everyone: KnownPerson[]): KnownPerson[] {
  const words = new Set(storyText.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

  const mentioned = (namePart: string) => {
    if (words.has(namePart)) return true;
    if (namePart.length < 3) return false;
    return stems(namePart).some((stem) =>
      [...words].some((w) =>
        stem.length >= 3
          ? w.startsWith(stem) && w.length <= namePart.length + 3
          : // "Ola" → "Olą", "Ewa" → "Ewie": a two-letter stem needs a real ending.
            w.startsWith(stem) && /^(ą|ę|y|i|o|u|e|ie)$/u.test(w.slice(stem.length))
      )
    );
  };

  return everyone.filter((p) =>
    `${p.name} ${p.nickname ?? ''}`
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .some((part) => part && mentioned(part))
  );
}
