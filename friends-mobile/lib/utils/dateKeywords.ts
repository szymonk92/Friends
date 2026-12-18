import { foldText } from '@/lib/utils/text';

// Words in a custom date's name that make it the birthday / an anniversary.
// Compared folded (see foldText), so "Ślub", "slub" and "ŚLUB" are the same word.
const BIRTHDAY = [
  'birthday', 'b-day', 'bday', 'birth day', 'birth-day', 'dob', 'date of birth',
  'urodziny', 'data urodzenia', 'geburtstag', 'geburtsdatum',
  '誕生日', '生日', 'יום הולדת',
];
const ANNIVERSARY = [
  'anniversary', 'wedding', 'married', 'rocznica', 'slub', 'jahrestag', 'hochzeit', 'verheiratet',
  '記念日', '結婚', '结婚', '周年', 'יום נישואין', 'חתונה',
];

const hasAny = (name: string, words: string[]) => {
  const n = foldText(name.trim());
  return words.some((w) => n.includes(foldText(w)));
};

export const isBirthdayName = (name: string) => hasAny(name, BIRTHDAY);
export const isAnniversaryName = (name: string) => hasAny(name, ANNIVERSARY);
