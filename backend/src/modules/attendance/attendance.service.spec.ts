import { AttendanceService } from './attendance.service';
import { AttendanceRecordRecord } from './repositories/attendance-record.repository';
import { AttendanceSession } from './schemas/attendance-record.schema';

// Minimal in-memory fakes — just enough of each repository's surface for
// the state-machine tests below. Not a full mock of every method.
function makeFakeRecords(initial: AttendanceRecordRecord | null) {
  let record: AttendanceRecordRecord | null = initial;
  return {
    findForDate: jest.fn(async () => record),
    create: jest.fn(async (data: any) => {
      record = {
        _id: 'ar-1',
        agency: data.agencyId,
        user: data.userId,
        date: data.date,
        sessions: data.sessions,
        status: data.status,
        totalWorkingMinutes: 0,
        corrections: [],
        clockInAt: null,
        clockInLocation: null,
        clockOutAt: null,
        clockOutLocation: null,
      };
      return record;
    }),
    update: jest.fn(async (id: string, patch: any) => {
      record = { ...record!, ...patch };
      return record;
    }),
    pushSession: jest.fn(async (id: string, session: AttendanceSession) => {
      record = { ...record!, sessions: [...record!.sessions, session] };
      return record;
    }),
    closeLastSession: jest.fn(async (id: string, data: any) => {
      const sessions = [...record!.sessions];
      sessions[sessions.length - 1] = {
        ...sessions[sessions.length - 1],
        clockOutAt: data.clockOutAt,
        clockOutLocation: data.clockOutLocation,
        clockOutReason: data.clockOutReason,
      };
      record = { ...record!, sessions };
      return record;
    }),
    applyCorrection: jest.fn(),
    findById: jest.fn(async () => record),
    listForUser: jest.fn(),
    listForAgency: jest.fn(),
    listForCalendar: jest.fn(),
    listForDate: jest.fn(async () => [] as any[]),
    createAbsences: jest.fn(),
  };
}

const fakeShifts = {
  create: jest.fn(),
  findById: jest.fn(async () => null),
  listByAgency: jest.fn(),
  setActive: jest.fn(),
  delete: jest.fn(),
};
const fakeActivityEvents = { create: jest.fn(), createMany: jest.fn(), listForUserInRange: jest.fn() };
const fakeAgencies = { hasFeature: jest.fn(async () => true), listActiveAgencyIds: jest.fn() };
const fakeUsers = {
  findByIdOrThrow: jest.fn(async () => ({ shift: null }) as any),
  findByIdScopedOrThrow: jest.fn(async () => ({ shift: null }) as any),
  listByAgency: jest.fn(async () => []),
};

function buildService(records: ReturnType<typeof makeFakeRecords>) {
  return new AttendanceService(
    records as any,
    fakeShifts as any,
    fakeActivityEvents as any,
    fakeAgencies as any,
    fakeUsers as any,
  );
}

describe('AttendanceService session state machine', () => {
  beforeEach(() => jest.clearAllMocks());

  it('autoClockIn creates the first session when none exists today', async () => {
    const records = makeFakeRecords(null);
    const service = buildService(records);

    const result = await service.autoClockIn('agency-1', 'user-1', null);

    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0].source).toBe('auto_first_open');
    expect(records.create).toHaveBeenCalledTimes(1);
  });

  it('autoClockIn is a no-op when a session is already open', async () => {
    const openRecord: AttendanceRecordRecord = {
      _id: 'ar-1',
      agency: 'agency-1',
      user: 'user-1',
      date: new Date(),
      status: 'present',
      totalWorkingMinutes: 0,
      corrections: [],
      sessions: [
        {
          clockInAt: new Date(),
          clockInLocation: null,
          clockOutAt: null,
          clockOutLocation: null,
          source: 'auto_first_open',
          clockOutReason: null,
        },
      ],
      clockInAt: null,
      clockInLocation: null,
      clockOutAt: null,
      clockOutLocation: null,
    };
    const records = makeFakeRecords(openRecord);
    const service = buildService(records);

    const result = await service.autoClockIn('agency-1', 'user-1', null);

    expect(result.sessions).toHaveLength(1);
    expect(records.create).not.toHaveBeenCalled();
    expect(records.update).not.toHaveBeenCalled();
    expect(records.pushSession).not.toHaveBeenCalled();
  });

  it('autoClockIn does NOT reopen a session after a manual clock-out', async () => {
    const closedRecord: AttendanceRecordRecord = {
      _id: 'ar-1',
      agency: 'agency-1',
      user: 'user-1',
      date: new Date(),
      status: 'present',
      totalWorkingMinutes: 60,
      corrections: [],
      sessions: [
        {
          clockInAt: new Date(),
          clockInLocation: null,
          clockOutAt: new Date(),
          clockOutLocation: null,
          source: 'auto_first_open',
          clockOutReason: 'manual',
        },
      ],
      clockInAt: null,
      clockInLocation: null,
      clockOutAt: null,
      clockOutLocation: null,
    };
    const records = makeFakeRecords(closedRecord);
    const service = buildService(records);

    const result = await service.autoClockIn('agency-1', 'user-1', null);

    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0].clockOutAt).not.toBeNull();
    expect(records.create).not.toHaveBeenCalled();
    expect(records.pushSession).not.toHaveBeenCalled();
  });

  it('manualClockIn starts a new session after a manual clock-out', async () => {
    const closedRecord: AttendanceRecordRecord = {
      _id: 'ar-1',
      agency: 'agency-1',
      user: 'user-1',
      date: new Date(),
      status: 'present',
      totalWorkingMinutes: 60,
      corrections: [],
      sessions: [
        {
          clockInAt: new Date(),
          clockInLocation: null,
          clockOutAt: new Date(),
          clockOutLocation: null,
          source: 'auto_first_open',
          clockOutReason: 'manual',
        },
      ],
      clockInAt: null,
      clockInLocation: null,
      clockOutAt: null,
      clockOutLocation: null,
    };
    const records = makeFakeRecords(closedRecord);
    const service = buildService(records);

    const result = await service.manualClockIn('agency-1', 'user-1', null);

    expect(result.sessions).toHaveLength(2);
    expect(result.sessions[1].source).toBe('manual');
    expect(records.pushSession).toHaveBeenCalledTimes(1);
  });

  it('manualClockIn throws ALREADY_CLOCKED_IN when a session is open', async () => {
    const openRecord: AttendanceRecordRecord = {
      _id: 'ar-1',
      agency: 'agency-1',
      user: 'user-1',
      date: new Date(),
      status: 'present',
      totalWorkingMinutes: 0,
      corrections: [],
      sessions: [
        {
          clockInAt: new Date(),
          clockInLocation: null,
          clockOutAt: null,
          clockOutLocation: null,
          source: 'auto_first_open',
          clockOutReason: null,
        },
      ],
      clockInAt: null,
      clockInLocation: null,
      clockOutAt: null,
      clockOutLocation: null,
    };
    const records = makeFakeRecords(openRecord);
    const service = buildService(records);

    await expect(service.manualClockIn('agency-1', 'user-1', null)).rejects.toThrow(
      'You are already clocked in.',
    );
  });
});

describe('AttendanceService for a whole agency', () => {
  const day = new Date(2026, 11, 21);
  const agent = (id: string, shift: string | null) => ({ _id: id, shift });

  it('marks absent only agents with a shift and without a record that day', async () => {
    const records = makeFakeRecords(null);
    records.listForDate.mockResolvedValue([{ user: 'came', sessions: [] }]);
    fakeUsers.listByAgency.mockResolvedValueOnce([
      agent('came', 's-1'),
      agent('missing-1', 's-1'),
      agent('missing-2', 's-1'),
      agent('no-shift', null),
    ] as never);
    expect(await buildService(records).markAbsentees('ag', new Date(2026, 11, 21, 13))).toBe(2);
    expect(records.createAbsences).toHaveBeenCalledWith('ag', ['missing-1', 'missing-2'], day);
  });

  it('counts as clocked in only an open last session', async () => {
    const records = makeFakeRecords(null);
    const open = { clockInAt: day, clockOutAt: null };
    const closed = { clockInAt: day, clockOutAt: day };
    records.listForDate.mockResolvedValue([
      { user: 'working', sessions: [closed, open] },
      { user: 'went-home', sessions: [closed] },
      { user: 'on-leave', sessions: [] },
    ]);
    expect(await buildService(records).listClockedIn('ag')).toEqual(new Set(['working']));
  });
});
