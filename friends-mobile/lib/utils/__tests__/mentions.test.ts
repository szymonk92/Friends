import { describe, it, expect } from '@jest/globals';
import { extractMentions } from '../mentions';

describe('extractMentions', () => {
  it('finds ASCII names with positions', () => {
    const [m] = extractMentions('Went hiking with @Sarah today');
    expect(m).toEqual({ name: 'Sarah', startIndex: 17, endIndex: 23 });
  });

  it('finds names with Polish letters', () => {
    expect(extractMentions('Dzwoniłem do @Łukasz i @Żaneta.').map((m) => m.name)).toEqual([
      'Łukasz',
      'Żaneta',
    ]);
  });

  it('stops at the first space', () => {
    expect(extractMentions('@Ola Nowak came').map((m) => m.name)).toEqual(['Ola']);
  });

  it('ignores the @+ new-person syntax', () => {
    expect(extractMentions('her friend @+Fabian').map((m) => m.name)).toEqual([]);
  });

  it('returns nothing without mentions', () => {
    expect(extractMentions('no one here')).toEqual([]);
  });

  it('uses known names in scripts without spaces', () => {
    const known = ['田中', 'Ola Nowak'];
    expect(extractMentions('昨日@田中さんと会った', known)).toEqual([
      { name: '田中', startIndex: 2, endIndex: 5 },
    ]);
    expect(extractMentions('@ola nowak came, @田中', known).map((m) => m.name)).toEqual(['ola nowak', '田中']);
  });

  it('falls back to one word for unknown names', () => {
    expect(extractMentions('@Ola Nowak came', ['Kasia']).map((m) => m.name)).toEqual(['Ola']);
  });
});
