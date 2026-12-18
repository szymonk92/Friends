/**
 * `@Name` mentions in story text. Letters from any alphabet count, so `@Łukasz`
 * and `@Żaneta` work (the old `\w` pattern only matched ASCII). A mention is one
 * word; a space ends it, and `@+Name` (new person) is not an existing-person mention.
 * Japanese and Chinese have no spaces, so with `known` names the longest one that starts
 * right after the `@` wins (`@田中さんと` → 田中) before falling back to the one-word rule.
 * Built from a string so older TS targets do not reject the `u` flag.
 */
import { sameText } from '@/lib/utils/text';

const MENTION_PATTERN = '@([\\p{L}\\p{M}\\p{N}_]+)';

export type TextMention = { name: string; startIndex: number; endIndex: number };

export function extractMentions(text: string, known: string[] = []): TextMention[] {
  const re = new RegExp(MENTION_PATTERN, 'gu');
  const names = known.filter(Boolean).sort((a, b) => b.length - a.length);
  const found: TextMention[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const start = match.index + 1;
    const hit = names.find((n) => sameText(text.slice(start, start + n.length)) === sameText(n));
    const name = hit ? text.slice(start, start + hit.length) : match[1];
    const end = start + name.length;
    found.push({ name, startIndex: match.index, endIndex: end });
    re.lastIndex = end;
  }
  return found;
}
