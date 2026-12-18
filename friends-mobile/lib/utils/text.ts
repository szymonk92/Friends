/**
 * Text helpers that work for any script (Polish, German, Japanese, Chinese, Hebrew…).
 * Never compare or search user text with `\w`, `[a-z]` or SQLite `lower()`/`LIKE`:
 * those only know ASCII.
 */

/** Same spelling, whatever the keyboard produced: composed letters, lowercase, trimmed. */
export const sameText = (v: string): string => v.normalize('NFC').trim().toLowerCase();

const NO_DECOMPOSITION: Record<string, string> = { ł: 'l', ß: 'ss', ø: 'o', đ: 'd', æ: 'ae', œ: 'oe' };

/**
 * Loose form for searching: ignores case, accents (ü → u, ą → a), Hebrew vowel points and
 * full-/half-width variants and katakana/hiragana. Japanese voicing marks stay: が is not か.
 */
export const foldText = (v: string): string =>
  v
    .normalize('NFKD')
    .replace(/[̀-֑ͯ-ׇ]/g, '')
    .toLowerCase()
    .replace(/[łßøđæœ]/g, (c) => NO_DECOMPOSITION[c])
    .normalize('NFKC')
    // Katakana → hiragana, so a reading typed as タナカ finds たなか.
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Scripts written without spaces, where one character carries a syllable or a word. */
const DENSE = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}';
export const isDense = (v: string): boolean => new RegExp(`[${DENSE}]`, 'u').test(v);

/**
 * Length for "is this long enough?" checks. A Chinese or Japanese character counts as
 * three letters, so 李 is a valid name and 和田中吃饭 a valid story.
 */
export const textWeight = (v: string): number => {
  const chars = [...v.trim()];
  return chars.length + 2 * chars.filter(isDense).length;
};
