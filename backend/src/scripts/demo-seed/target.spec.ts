import { assertDemoDatabase, databaseName } from './target';

describe('demo seed target', () => {
  it.each([
    [
      'mongodb+srv://user:p%40ss@cluster0.abc.mongodb.net/purticylinder_dev?retryWrites=true',
      'purticylinder_dev',
    ],
    ['mongodb://127.0.0.1:27017/ck_test', 'ck_test'],
    ['mongodb+srv://user:pass@cluster0.abc.mongodb.net/?retryWrites=true', null],
    ['mongodb+srv://user:pass@cluster0.abc.mongodb.net', null],
    [undefined, null],
  ])('reads the database name', (url, name) => expect(databaseName(url)).toBe(name));

  it.each(['purticylinder', 'PurtiCylinder', 'test', 'purticylinder_dev_old', null])('refuses %s', (name) =>
    expect(() => assertDemoDatabase(name)).toThrow('Refusing'),
  );

  it('accepts the dev database', () => expect(() => assertDemoDatabase('purticylinder_dev')).not.toThrow());
});
