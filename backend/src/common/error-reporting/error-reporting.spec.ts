import { ReportingLogger } from './reporting-logger';
import { scrub } from './scrub';
import { buildEvent, parseDsn, SentryReporter } from './sentry-reporter';

describe('scrub', () => {
  it.each([
    ['Cast to Number failed for value "Ramesh Sharma" (type string)', 'Ramesh'],
    ['E11000 duplicate key error index: emailHash_1 dup key: { emailHash: 9f8e }', '9f8e'],
    ['No user ramesh.sharma@gmail.com here', 'ramesh'],
    ['Call 98765 43210 or +91-9876543210', '43210'],
    ['Bad point 18.578151, 73.855921', '578151'],
    ['Cannot read enc:v1:k1:abcDEF==', 'abcDEF'],
    ['connect failed mongodb+srv://boss:pw@cluster0.mongodb.net/db', 'boss'],
    ['Bad token eyJhbGciOi.eyJzdWIi.c2ln', 'eyJ'],
  ])('removes personal data from: %s', (text, secret) => {
    expect(scrub(text)).not.toContain(secret);
  });

  it('keeps what a developer needs', () => {
    const text = "Cannot read properties of undefined (reading 'agency') for order demo-gas-o-000282";
    expect(scrub(text)).toBe(text);
  });
});

describe('SentryReporter', () => {
  const target = parseDsn('https://abc123@o1.ingest.sentry.io/42')!;
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  beforeEach(() => fetchMock.mockReset().mockResolvedValue({} as Response));
  afterAll(() => fetchMock.mockRestore());

  it('reads a DSN and refuses anything else', () => {
    expect(target).toEqual({ url: 'https://o1.ingest.sentry.io/api/42/envelope/', key: 'abc123' });
    expect([undefined, '', 'https://sentry.io', 'nonsense'].map(parseDsn)).toEqual([null, null, null, null]);
  });

  it('builds the error with the newest call last', () => {
    const { exception } = buildEvent({ stack: new TypeError('Oh no').stack });
    const [{ type, value, stacktrace }] = exception!.values;
    expect([type, value]).toEqual(['TypeError', 'Oh no']);
    expect(stacktrace.frames.at(-1)).toMatchObject({ in_app: true });
    expect(stacktrace.frames.at(-1)!.filename).toContain('error-reporting.spec.ts');
  });

  it('sends the same error once an hour, and at most 20 different ones', () => {
    const reporter = new SentryReporter(target);
    const now = Date.now();
    reporter.report({ message: 'Same' }, now);
    reporter.report({ message: 'Same' }, now);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 50; i++) reporter.report({ message: `Different ${i}` }, now);
    expect(fetchMock).toHaveBeenCalledTimes(20);
    reporter.report({ message: 'Same' }, now + 61 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(21);
  });

  it('reports what the logger is told, in each way Nest calls it', () => {
    jest.spyOn(process.stderr, 'write').mockReturnValue(true);
    jest.spyOn(process.stdout, 'write').mockReturnValue(true);
    const report = jest.fn();
    const logger = new ReportingLogger({ report } as never);
    const { stack } = new Error('x');
    logger.error('Sweep failed for agency ag1', stack, 'Scheduler');
    logger.error(stack, 'ExceptionsFilter');
    jest.restoreAllMocks();
    expect(report).toHaveBeenNthCalledWith(1, {
      message: 'Sweep failed for agency ag1',
      stack,
      context: 'Scheduler',
    });
    expect(report).toHaveBeenNthCalledWith(2, { message: undefined, stack, context: 'ExceptionsFilter' });
  });
});
