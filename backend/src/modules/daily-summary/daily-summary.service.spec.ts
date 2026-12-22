import { renderDailySummaryEmail } from '../../common/mail/templates/daily-summary-email';
import { DailySummaryService } from './daily-summary.service';

const MORNING = new Date('2026-12-22T02:00:00Z'); // 7:30 in India
const agency = (id: string) => ({ id, name: `Agency ${id}`, ownerId: `${id}-u-1`, language: 'en' as const });

function setup({ due = [agency('ag1')], sent = 0, limit = 200, cash = 900, claimed = true } = {}) {
  const agencies = {
    listDailySummaryDue: jest.fn(async () => due),
    countDailySummaries: jest.fn(async () => sent),
    claimDailySummary: jest.fn(async () => claimed),
  };
  const orders = { sumDelivered: jest.fn(async () => ({ orders: cash ? 2 : 0, cylinders: cash ? 3 : 0 })) };
  const payments = { collectedOn: jest.fn(async () => ({ total: { cash, upi: 0, card: 0, credit: 500 } })) };
  const ledger = {
    sumRepayments: jest.fn(async () => 0),
    sumNewUdhar: jest.fn(async () => (cash ? 500 : 0)),
  };
  const warehouses = { getLowStockSummary: jest.fn(async () => [{ cylinderType: '19', filledStock: 4 }]) };
  const users = {
    findByIdScopedOrNull: jest.fn(async (id: string) => ({
      email: `${id}@t.test`,
      name: 'Nita',
      isActive: true,
    })),
  };
  const mail = { sendDailySummary: jest.fn() };
  const config = { get: () => limit };
  const service = new DailySummaryService(
    ...([
      agencies,
      orders,
      payments,
      ledger,
      warehouses,
      users,
      mail,
      config,
    ] as unknown as ConstructorParameters<typeof DailySummaryService>),
  );
  jest.spyOn(service['logger'], 'warn').mockImplementation();
  jest.spyOn(service['logger'], 'error').mockImplementation();
  return { service, agencies, orders, users, mail };
}

describe('DailySummaryService', () => {
  it("sends yesterday's Indian day to the agency's owner", async () => {
    const { service, orders, users, mail } = setup();
    await service.sendDue(MORNING);
    expect(orders.sumDelivered).toHaveBeenCalledWith(
      'ag1',
      new Date('2026-12-20T18:30:00Z'),
      new Date('2026-12-21T18:30:00Z'),
    );
    expect(users.findByIdScopedOrNull).toHaveBeenCalledWith('ag1-u-1', 'ag1');
    expect(mail.sendDailySummary).toHaveBeenCalledWith(
      expect.objectContaining({
        to: { email: 'ag1-u-1@t.test', name: 'Nita' },
        summary: expect.objectContaining({ date: '2026-12-21', orders: 2, cash: 900, newUdhar: 500 }),
      }),
    );
  });

  it('waits until seven in the morning in India', async () => {
    const { service, agencies } = setup();
    await service.sendDue(new Date('2026-12-22T01:20:00Z'));
    expect(agencies.listDailySummaryDue).not.toHaveBeenCalled();
  });

  it('sends nothing when another run took it, or after a day without work', async () => {
    const taken = setup({ claimed: false });
    await taken.service.sendDue(MORNING);
    expect(taken.mail.sendDailySummary).not.toHaveBeenCalled();
    const closed = setup({ cash: 0 });
    await closed.service.sendDue(MORNING);
    expect(closed.mail.sendDailySummary).not.toHaveBeenCalled();
  });

  it('stops at the daily limit, and one failure does not hold up the next agency', async () => {
    const { service, agencies, orders, mail } = setup({
      due: [agency('ag1'), agency('ag2'), agency('ag3')],
      sent: 8,
      limit: 10,
    });
    orders.sumDelivered.mockRejectedValueOnce(new Error('no database'));
    await service.sendDue(MORNING);
    expect(agencies.claimDailySummary).toHaveBeenCalledTimes(2);
    expect(mail.sendDailySummary).toHaveBeenCalledTimes(1);
  });
});

describe('renderDailySummaryEmail', () => {
  const summary = {
    date: '2026-12-21',
    orders: 14,
    cylinders: 16,
    cash: 112400,
    upi: 5000,
    card: 0,
    udharPaidBack: 0,
    newUdhar: 950,
    lowStock: [{ cylinderType: '19', filledStock: 4 }],
  };

  it('writes in the chosen language and escapes the agency name', () => {
    const params = { agencyName: 'A & <b>Sons</b>', summary, appUrl: 'https://x.test/admin/dashboard' };
    const english = renderDailySummaryEmail({ ...params, language: 'en' });
    expect(english.subject).toContain('Monday');
    expect(english.text).toContain('Cash from orders: ₹1,12,400');
    expect(english.text).toContain('Low stock now: 19 kg: 4 filled');
    expect(english.text).not.toContain('Card');
    expect(english.html).toContain('A &amp; &lt;b&gt;Sons&lt;/b&gt;');
    const hindi = renderDailySummaryEmail({ ...params, language: 'hi' });
    expect(hindi.text).toContain('नया उधार दिया: ₹950');
    expect(hindi.subject).toContain('सोमवार');
  });
});
