import { DemoRequestsService } from './demo-requests.service';
import { CreateDemoRequestDto } from './dto/create-demo-request.dto';

const dto: CreateDemoRequestDto = {
  name: 'Mahesh',
  agencyName: 'Yadav Gas',
  phone: '098765 43210',
  ordersPerDay: 'under_20',
  source: 'web',
  locale: 'hi',
};

describe('DemoRequestsService', () => {
  let requests: Record<string, jest.Mock>;
  let mail: { sendDemoRequestAlert: jest.Mock };
  let service: DemoRequestsService;

  beforeEach(() => {
    requests = {
      create: jest.fn().mockResolvedValue({}),
      updateByPhone: jest.fn().mockResolvedValue(null),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      update: jest.fn().mockResolvedValue({}),
    };
    mail = { sendDemoRequestAlert: jest.fn().mockResolvedValue(undefined) };
    service = new DemoRequestsService(requests as never, mail as never);
  });

  it('saves a new request with a normalized phone and alerts the owner', async () => {
    await expect(service.create(dto)).resolves.toEqual({ received: true });
    expect(requests.create).toHaveBeenCalledWith(expect.objectContaining({ phone: '+919876543210' }));
    expect(mail.sendDemoRequestAlert).toHaveBeenCalledTimes(1);
  });

  it('updates the open request of a repeated phone, with the same answer and no second alert', async () => {
    requests.updateByPhone.mockResolvedValue({ _id: 'dr-000001' });
    await expect(service.create(dto)).resolves.toEqual({ received: true });
    expect(requests.updateByPhone.mock.calls[0][1]).toEqual(['new', 'called', 'demo_given']);
    expect(requests.create).not.toHaveBeenCalled();
    expect(mail.sendDemoRequestAlert).not.toHaveBeenCalled();
  });

  it('drops a request that fills the trap field, with the same answer', async () => {
    await expect(service.create({ ...dto, website: 'http://spam.test' })).resolves.toEqual({ received: true });
    expect(requests.updateByPhone).not.toHaveBeenCalled();
    expect(requests.create).not.toHaveBeenCalled();
  });

  it.each(['12345', '1234567890', '+1 415 555 0100', 'abc'])('refuses %s as a phone', async (phone) => {
    await expect(service.create({ ...dto, phone })).rejects.toMatchObject({
      response: { code: 'INVALID_PHONE' },
    });
  });

  it('sets a deletion date when closed and clears it when reopened', async () => {
    await service.update('dr-000001', { status: 'joined' });
    const { deleteAfter, note } = requests.update.mock.calls[0][1];
    expect(deleteAfter.getTime()).toBeGreaterThan(Date.now() + 360 * 86_400_000);
    expect(note).toBeUndefined();

    await service.update('dr-000001', { status: 'called', note: ' ' });
    expect(requests.update.mock.calls[1][1]).toEqual({ status: 'called', note: null, deleteAfter: null });
  });

  it('turns "open" into the statuses that still need work', async () => {
    await service.list({ status: 'open' });
    expect(requests.list).toHaveBeenCalledWith({
      statuses: ['new', 'called', 'demo_given'],
      page: 1,
      limit: 20,
    });
  });

  it('answers 404 for an unknown request', async () => {
    requests.update.mockResolvedValue(null);
    await expect(service.update('dr-9', { status: 'called' })).rejects.toMatchObject({
      response: { code: 'DEMO_REQUEST_NOT_FOUND' },
    });
  });
});
