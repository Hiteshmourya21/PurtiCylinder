import { parseCsv } from './parse-csv.util';

describe('parseCsv', () => {
  it('reads quotes, commas and line breaks inside quotes, and doubled quotes', () => {
    expect(parseCsv('a,b\r\n"x, y","He said ""ok""\nnext"\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'He said "ok"\nnext'],
    ]);
  });
  it('drops the UTF-8 mark and finds the delimiter Excel used', () => {
    expect(parseCsv('\uFEFFa;b\n1;2,5')).toEqual([
      ['a', 'b'],
      ['1', '2,5'],
    ]);
    expect(parseCsv('a\tb\n1\t2')[1]).toEqual(['1', '2']);
  });
  it('keeps blank lines so line numbers match, and reads an empty text', () => {
    expect(parseCsv('a\n\nb')).toEqual([['a'], [''], ['b']]);
    expect(parseCsv('')).toEqual([]);
  });
});
