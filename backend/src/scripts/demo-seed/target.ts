const DEMO_DATABASE = /[_-](dev|demo|test|staging)$/i;

export function databaseName(url: string | undefined): string | null {
  return /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?[^/?]+\/([^?]+)/.exec(url?.trim() ?? '')?.[1] ?? null;
}

/**
 * Made-up data must never land in the live database (`purticylinder`), so the
 * name has to say what it is. No name at all is refused too: MongoDB would
 * quietly use one called "test".
 */
export function assertDemoDatabase(name: string | null): asserts name is string {
  if (name && DEMO_DATABASE.test(name)) return;
  throw new Error(
    `Refusing to run on ${name ? `database "${name}"` : 'a MONGO_URL without a database name'}. ` +
      'Use one whose name ends in _dev, _demo, _test or _staging, such as purticylinder_dev.',
  );
}
