import { Role } from '../../../common/enums/role.enum';
import { MongooseUserRepository } from './user.repository.mongoose';

function setup() {
  const query: Record<string, jest.Mock> = {};
  for (const step of ['select', 'sort', 'skip', 'limit']) query[step] = jest.fn(() => query);
  query.lean = jest.fn().mockResolvedValue([]);
  const model = { find: jest.fn(() => query), countDocuments: jest.fn().mockResolvedValue(0) };
  return { repo: new MongooseUserRepository(model as any, {} as any, {} as any), model, query };
}

describe('MongooseUserRepository.searchByAgency', () => {
  it('lists only this agency’s customers who owe udhar, highest first', async () => {
    const { repo, model, query } = setup();
    await repo.searchByAgency('ag1', Role.CONSUMER, { owesUdhar: true });
    const filter = { agency: 'ag1', deletedAt: null, role: Role.CONSUMER, udharBalanceCache: { $gt: 0 } };
    expect(model.find).toHaveBeenCalledWith(filter);
    expect(model.countDocuments).toHaveBeenCalledWith(filter);
    expect(query.sort).toHaveBeenCalledWith({ udharBalanceCache: -1, createdAt: -1 });
  });

  it('keeps newest first and no udhar filter otherwise', async () => {
    const { repo, model, query } = setup();
    await repo.searchByAgency('ag1', Role.CONSUMER, {});
    expect(model.find).toHaveBeenCalledWith({ agency: 'ag1', deletedAt: null, role: Role.CONSUMER });
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
  });
});
