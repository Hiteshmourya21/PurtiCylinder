import { CustomerImportService } from './customer-import.service';

const phone = (i: number) => String(9000000000 + i);
const csv = (count: number, udhar = '') =>
  Buffer.from(
    ['Name,Phone,Udhar', ...Array.from({ length: count }, (_, i) => `C${i},${phone(i)},${udhar}`)].join('\n'),
  );

function setup({ limit = null as number | null, used = 0, udhar = true, taken = [] as string[] } = {}) {
  const users = {
    countCustomers: jest.fn(async () => used),
    findTakenContacts: jest.fn(async () => ({ phones: new Set(taken), emails: new Set<string>() })),
    unusablePasswordHash: jest.fn(async () => 'hash'),
    createImportedCustomers: jest.fn(async (_agency: string, group: { phone: string }[]) =>
      group.map((row) => `id-${row.phone}`),
    ),
  };
  const ledger = { recordOpeningBalances: jest.fn() };
  const agencies = {
    getResolvedConfiguration: jest.fn(async () => ({
      features: { udharManagement: udhar },
      limits: { maxConsumers: limit },
    })),
  };
  const unitOfWork = { runInTransaction: (run: (ctx: object) => unknown) => run({}) };
  const service = new CustomerImportService(
    users as never,
    ledger as never,
    agencies as never,
    unitOfWork as never,
  );
  return { service, users, ledger };
}

const code = (value: string) => ({ response: { code: value } });

describe('CustomerImportService', () => {
  it('imports 1,000 rows for the caller’s agency, each once', async () => {
    const { service, users } = setup();
    expect(await service.import('ag1', 'admin', csv(1000))).toEqual({ imported: 1000, skipped: [] });
    const saved = users.createImportedCustomers.mock.calls.flatMap(([agency, group]) => {
      expect(agency).toBe('ag1');
      return group.map((row) => row.phone);
    });
    expect(new Set(saved).size).toBe(1000);
    expect(saved).toHaveLength(1000);
  });

  it('records opening udhar against the right customer, and nothing for zero', async () => {
    const { service, ledger } = setup();
    await service.import('ag1', 'admin', Buffer.from(`Name,Phone,Udhar\nA,${phone(1)},\nB,${phone(2)},500`));
    expect(ledger.recordOpeningBalances).toHaveBeenCalledWith(
      'ag1',
      'admin',
      [{ customerId: `id-${phone(2)}`, amount: 500 }],
      expect.anything(),
    );
  });

  it('refuses more than the plan allows, and writes nothing', async () => {
    const { service, users } = setup({ limit: 10, used: 8 });
    expect((await service.preview('ag1', csv(3))).freePlaces).toBe(2);
    await expect(service.import('ag1', 'admin', csv(3))).rejects.toMatchObject(code('IMPORT_OVER_LIMIT'));
    expect(users.createImportedCustomers).not.toHaveBeenCalled();
    await expect(service.import('ag1', 'admin', csv(2))).resolves.toMatchObject({ imported: 2 });
  });

  it('skips phones that already have a customer, so the same file twice adds nobody', async () => {
    const { service, users } = setup({ taken: [phone(0), phone(1)] });
    const result = await service.import('ag1', 'admin', csv(2));
    expect(result.imported).toBe(0);
    expect(result.skipped.map((row) => row.problems)).toEqual([['PHONE_EXISTS'], ['PHONE_EXISTS']]);
    expect(users.createImportedCustomers).not.toHaveBeenCalled();
  });

  it('leaves udhar out when the plan has none', async () => {
    const { service } = setup({ udhar: false });
    const preview = await service.preview('ag1', csv(1, '500'));
    expect(preview).toMatchObject({ udharIgnored: true, rows: [{ udhar: 0 }] });
  });

  it('reports a group that could not be saved and still imports the others', async () => {
    const { service, users } = setup();
    users.createImportedCustomers.mockRejectedValueOnce(new Error('down'));
    const result = await service.import('ag1', 'admin', csv(60));
    expect(result.imported).toBe(35);
    expect(result.skipped).toHaveLength(25);
    expect(result.skipped[0].problems).toEqual(['NOT_SAVED']);
  });

  it.each([
    [undefined, 'IMPORT_NO_FILE'],
    [Buffer.from('PK\u0003\u0004 an xlsx'), 'IMPORT_NOT_CSV'],
    [Buffer.from('Phone\n9000000000'), 'IMPORT_COLUMNS_MISSING'],
    [Buffer.from('Name,Phone\n'), 'IMPORT_EMPTY'],
    [csv(2001), 'IMPORT_TOO_MANY_ROWS'],
  ])('refuses a bad file: %#', async (file, expected) => {
    await expect(setup().service.preview('ag1', file)).rejects.toMatchObject(code(expected));
  });
});
