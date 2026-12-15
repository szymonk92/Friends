/**
 * `@Name` mentions in story text. Letters from any alphabet count, so `@Łukasz`
 * and `@Żaneta` work (the old `\w` pattern only matched ASCII). A mention is one
 * word; a space ends it, and `@+Name` (new person) is not an existing-person mention.
 * Built from a string so older TS targets do not reject the `u` flag.
 */
const MENTION_PATTERN = '@([\\p{L}\\p{M}\\p{N}_]+)';

export type TextMention = { name: string; startIndex: number; endIndex: number };

export function extractMentions(text: string): TextMention[] {
  const re = new RegExp(MENTION_PATTERN, 'gu');
  const found: TextMention[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    found.push({
      name: match[1],
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
  }
  return found;
}
