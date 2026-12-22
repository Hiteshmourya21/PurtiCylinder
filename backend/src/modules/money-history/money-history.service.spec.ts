import { feedFilter } from '../../common/utils/feed.util';
import { MoneyHistoryService } from './money-history.service';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 20, 10, minute));
const period = { from: at(0), to: at(59) };
const rows = (prefix: string, count: number, minute: number) =>
  Array.from({ length: count }, (_, i) => ({ _id: `${prefix}-${String(99 - i)}`, at: at(minute) }));

function setup(events: object[], entries: object[], counts: object[]) {
  const orders = { listMoneyEvents: jest.fn(async () => events) };
  const ledger = { listForMoneyHistory: jest.fn(async () => entries) };
  const dayClose = { listForMoneyHistory: jest.fn(async () => counts) };
  return { orders, service: new MoneyHistoryService(orders as never, ledger as never, dayClose as never) };
}

describe('MoneyHistoryService', () => {
  it('mixes the sources, newest first, for the caller’s agency', async () => {
    const { service, orders } = setup(rows('oe', 1, 5), rows('le', 1, 9), rows('ho', 1, 7));
    const result = await service.list('ag1', period);
    expect(result.data.map((row) => row._id)).toEqual(['le-99', 'ho-99', 'oe-99']);
    expect(result.hasMore).toBe(false);
    expect(orders.listMoneyEvents).toHaveBeenCalledWith('ag1', expect.objectContaining(period));
  });

  it('gives one page and says there is more, in a fixed order when times are equal', async () => {
    const { service } = setup(rows('oe', 20, 5), rows('le', 20, 5), []);
    const result = await service.list('ag1', period);
    expect(result.data).toHaveLength(30);
    expect(result.hasMore).toBe(true);
    expect(result.data[0]._id).toBe('oe-99');
    expect(result.data.at(-1)!._id).toBe('le-90');
  });
});

describe('feedFilter', () => {
  it('continues after the last row, also among rows with the same time', () => {
    const filter = feedFilter('createdAt', { ...period, limit: 5, before: { at: at(5), id: 'le-90' } });
    expect(filter).toEqual({
      $and: [
        { createdAt: { $gte: at(0), $lte: at(59) } },
        { $or: [{ createdAt: { $lt: at(5) } }, { createdAt: at(5), _id: { $lt: 'le-90' } }] },
      ],
    });
  });
});
