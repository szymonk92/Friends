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
    ['spotkalem Lukasza', 'Łukasz'], ['Annas Geburtstag', 'Anna'], ['mit Jürgens Bruder', 'Jürgen'],
    ['Treffen mit Herrn Mueller', 'Müller'], ['Frau Müller kam', 'Mueller'], ['Pauls Auto', 'Paul'], ['mit Lukas und Jürgen', 'Jürgen'],
    ['昨日田中さんと会った', '田中 太郎'], ['我和李雷吃饭', '李雷'], ['דיברתי עם לדוד', 'דוד'],
  ])('%s → %s', (story, name) => expect(found(story, name)).toEqual([name]));

  it('does not match inside other words', () => {
    expect(found('the banana was markedly good', 'Ana', 'Jo', 'Zofia')).toEqual([]);
  });
});
