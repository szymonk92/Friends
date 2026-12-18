import { describe, expect, it } from '@jest/globals';
import { isAnniversaryName, isBirthdayName } from '../dateKeywords';

describe('date name keywords', () => {
  it.each(['Birthday', 'DOB', 'Urodziny Ani', 'Geburtstag', '田中の誕生日', 'יום הולדת'])('%s is a birthday', (n) =>
    expect(isBirthdayName(n)).toBe(true));
  it.each(['Ślub', 'ŚLUB cywilny', 'Hochzeitstag', 'Jahrestag', '結婚記念日', 'Wedding'])('%s is an anniversary', (n) =>
    expect(isAnniversaryName(n)).toBe(true));
  it('ignores other names', () => {
    expect(isBirthdayName('First met')).toBe(false);
    expect(isAnniversaryName('First met')).toBe(false);
  });
});
