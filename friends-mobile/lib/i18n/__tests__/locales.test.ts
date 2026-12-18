import en from '../locales/en.json';
import pl from '../locales/pl.json';
import de from '../locales/de.json';
import ja from '../locales/ja.json';

type Tree = { [k: string]: string | Tree };
const flat = (d: Tree, pre = ''): [string, string][] =>
  Object.entries(d).flatMap(([k, v]) => (typeof v === 'string' ? [[pre + k, v] as [string, string]] : flat(v, `${pre}${k}.`)));
const base = (k: string) => k.replace(/_(one|few|many|other|plural)$/, '');
const keys = (d: Tree) => new Set(flat(d).map(([k]) => base(k)));
const holes = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join();

describe.each([['pl', pl], ['de', de], ['ja', ja]])('%s locale', (_l, dict) => {
  it('has every key of en and no extras', () => {
    const a = keys(en as Tree), b = keys(dict as Tree);
    expect([...a].filter((k) => !b.has(k))).toEqual([]);
    expect([...b].filter((k) => !a.has(k))).toEqual([]);
  });
  it('keeps the {{placeholders}} of en', () => {
    const e = new Map(flat(en as Tree));
    const bad = flat(dict as Tree).filter(([k, v]) => e.has(k) && holes(e.get(k)!) !== holes(v)).map(([k]) => k);
    expect(bad).toEqual([]);
  });
});
