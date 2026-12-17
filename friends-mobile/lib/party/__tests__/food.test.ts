import { describe, expect, it } from '@jest/globals';
import { guestPreferences, planFood } from '../food';

const f = (subjectId: string, relationType: string, objectLabel: string, status?: string) => ({
  subjectId, relationType, objectLabel, status,
});
const plan = (...facts: ReturnType<typeof f>[]) =>
  planFood(['Ala', 'Tom'].map((n) => guestPreferences(n, n, facts)));

describe('planFood', () => {
  it('never recommends what a guest is allergic to, and names them', () => {
    const p = plan(f('Ala', 'LIKES', 'Peanuts'), f('Ala', 'LIKES', 'pizza'), f('Tom', 'AVOIDS', 'peanuts'));
    expect(p.recommended.map((r) => r.food)).toEqual(['pizza']);
    expect(p.restrictions).toEqual([{ label: 'peanuts', guests: ['Tom'] }]);
  });

  it('lists diets but not other IS facts, and ignores past facts', () => {
    const p = plan(f('Ala', 'IS', 'Vegan'), f('Ala', 'IS', 'doctor'), f('Tom', 'AVOIDS', 'gluten', 'past'));
    expect(p.restrictions).toEqual([{ label: 'Vegan', guests: ['Ala'] }]);
  });

  it('counts the same food written differently once', () => {
    const p = plan(f('Ala', 'LIKES', 'Sushi'), f('Tom', 'LIKES', 'sushi '), f('Tom', 'DISLIKES', 'olives'));
    expect(p.recommended).toEqual([{ food: 'Sushi', count: 2 }]);
    expect(p.avoid).toEqual([{ food: 'olives', count: 1 }]);
  });
});
