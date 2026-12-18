import { tr } from '@/lib/i18n/labels';

/** The user's own row is stored under a real name; everywhere it is shown, it reads "You". */
export const displayName = (p: { name: string; personType?: string | null }): string =>
  p.personType === 'self' ? tr('relationship.you', 'You') : p.name;
