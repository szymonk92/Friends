import { parseFlexibleDate, toDateText } from '../dates';

const parsed = (s: string) => {
  const d = parseFlexibleDate(s);
  return d && toDateText(d);
};
describe('parseFlexibleDate', () => {
  it.each([['1990', '1990-01-01'], ['1990-06', '1990-06-01'], [' 1990-6-5 ', '1990-06-05']])('%s', (s, out) =>
    expect(parsed(s)).toBe(out)
  );
  it.each(['1990/06/15', '15.06.1990', '15-06-1990', '1990-06-15x', '1990-13', '2024-02-30', '2150-01', 'June'])(
    'rejects %s instead of saving part of it',
    (s) => expect(parsed(s)).toBeNull()
  );
});
