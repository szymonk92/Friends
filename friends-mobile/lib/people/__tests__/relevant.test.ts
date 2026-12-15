import { describe, expect, it } from '@jest/globals';
import { filterRelevantPeople } from '../relevant';

const found = (story: string, ...names: string[]) =>
  filterRelevantPeople(story, names.map((name) => ({ id: name, name }))).map((p) => p.name);

describe('filterRelevantPeople', () => {
  it.each([
    ['Byłem z Anną', 'Anna'], ['Obiad z Markiem', 'Marek'], ['Dzwoniłem do Pawła', 'Paweł'],
    ['Prezent dla Kasi', 'Kasia'], ['Mówiłem o Marcie', 'Marta'], ['U Moniki', 'Monika'],
    ['O Monice', 'Monika'], ['Z Łukaszem', 'Łukasz'], ['Z Piotrem', 'Piotr'], ['Olą', 'Ola'],
    ['met Smith today', 'John Smith'], ["Mark's car", 'Mark'],
  ])('%s → %s', (story, name) => expect(found(story, name)).toEqual([name]));

  it('does not match inside other words', () => {
    expect(found('the banana was markedly good', 'Ana', 'Jo', 'Zofia')).toEqual([]);
  });
});
