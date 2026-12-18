import { describe, expect, it } from '@jest/globals';
import { nameSimilarity } from '../nameMatch';
import { foldText, sameText, textWeight } from '../text';

describe('text in any script', () => {
  it('folds accents and width for search, but keeps Japanese voicing', () => {
    expect(foldText('Żółć Straße Müller')).toBe('zolc strasse muller');
    expect(foldText('ＡＢＣ')).toBe('abc');
    expect(foldText('タナカ')).toBe('たなか');
    expect(foldText('ﾀﾅｶ')).toBe('たなか');
    expect(foldText('が')).toBe('が');
    expect(foldText('שָׁלוֹם')).toBe('שלום');
  });
  it('treats composed and decomposed letters as the same name', () => {
    expect(sameText('Zoë')).toBe(sameText('ZOË'));
  });
  it('counts a CJK character as three letters', () => {
    expect(textWeight('李')).toBe(3);
    expect(textWeight(' ab ')).toBe(2);
    expect(textWeight('和田中吃饭')).toBeGreaterThanOrEqual(10);
  });
  it('matches contacts whose names have no ASCII letters', () => {
    expect(nameSimilarity('李雷', '李雷')).toBe(1);
    expect(nameSimilarity('Łukasz Żak', 'Lukasz Zak')).toBe(1);
    expect(nameSimilarity('דוד', 'משה')).toBe(0);
  });
});
