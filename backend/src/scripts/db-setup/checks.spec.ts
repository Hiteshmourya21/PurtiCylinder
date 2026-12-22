import { emailProblem, keysFor, passwordProblem } from './checks';

const keys = {
  PII_ENCRYPTION_KEYS: '{"k1":"x"}',
  PII_ENCRYPTION_ACTIVE_KEY_ID: 'k1',
  PII_BLIND_INDEX_KEY: 'y',
};
const url = (db: string) => `mongodb+srv://u:p@cluster.example.net/${db}?retryWrites=true`;

describe('db-setup checks', () => {
  it('wants a real email', () => {
    expect(emailProblem('owner@example.com')).toBeNull();
    expect(emailProblem('owner')).not.toBeNull();
  });

  it('wants a password that is long, but not longer than bcrypt reads', () => {
    expect(passwordProblem('a'.repeat(11))).not.toBeNull();
    expect(passwordProblem('a'.repeat(12))).toBeNull();
    expect(passwordProblem('a'.repeat(73))).not.toBeNull();
  });

  it('takes the keys from the file that names the same database', () => {
    const files = [
      { MONGO_URL: url('purticylinder_dev'), ...keys, PII_BLIND_INDEX_KEY: 'dev' },
      { MONGO_URL: url('purticylinder'), ...keys },
    ];
    expect(keysFor(url('purticylinder'), files)).toEqual(keys);
  });

  it('never borrows keys from another database, or from a file without all three', () => {
    expect(keysFor(url('purticylinder'), [{ MONGO_URL: url('purticylinder_dev'), ...keys }])).toBeNull();
    expect(
      keysFor(url('purticylinder'), [{ MONGO_URL: url('purticylinder'), PII_BLIND_INDEX_KEY: 'y' }]),
    ).toBeNull();
    expect(keysFor(url('purticylinder'), [{ ...keys }])).toBeNull();
  });
});
