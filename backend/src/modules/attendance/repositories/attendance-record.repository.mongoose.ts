import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { PiiCipher } from '../../../common/crypto/pii-cipher';
import {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceRecordDocument,
  AttendanceSession,
} from '../schemas/attendance-record.schema';
import {
  AttendanceRecordFilters,
  AttendanceRecordRecord,
  AttendanceRecordRepository,
  AttendanceRecordWithUser,
  CreateDayRecordData,
} from './attendance-record.repository';

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

// Matches either the new `date` field or a legacy doc's `clockInAt` —
// both are within the same calendar-day window.
function onDay(date: Date) {
  const dayStart = startOfDay(date);
  const inDay = { $gte: dayStart, $lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000) };
  return { $or: [{ date: inDay }, { date: null, clockInAt: inDay }] };
}

// Pre-2026-09-18 documents have no `sessions`/`date` — they have the old
// single clockInAt/clockOutAt pair instead. Synthesized here, at read time,
// into the new shape, the same fallback-at-read pattern AddOnRepository
// already uses for `AddOn.feature` → `features[]`. No migration script was
// run (small-scale, pre-launch test data).
function normalize<T extends Record<string, any>>(doc: T): T {
  if (!doc) return doc;
  if ((doc.sessions?.length ?? 0) > 0 || doc.date) return doc;
  if (!doc.clockInAt) return { ...doc, date: doc.date ?? new Date(), sessions: doc.sessions ?? [] };
  const legacySession = {
    clockInAt: doc.clockInAt,
    clockInLocation: doc.clockInLocation ?? null,
    clockOutAt: doc.clockOutAt ?? null,
    clockOutLocation: doc.clockOutLocation ?? null,
    source: 'manual' as const,
    clockOutReason: doc.clockOutAt ? ('unknown' as const) : null,
  };
  return {
    ...doc,
    date: startOfDay(doc.clockInAt),
    sessions: [legacySession],
    totalWorkingMinutes: doc.totalWorkingMinutes ?? doc.workingMinutes ?? 0,
  };
}

@Injectable()
export class MongooseAttendanceRecordRepository implements AttendanceRecordRepository {
  constructor(
    @InjectModel(AttendanceRecord.name) private readonly model: Model<AttendanceRecordDocument>,
    private readonly idGenerator: IdGeneratorService,
    private readonly cipher: PiiCipher,
  ) {}

  // Clock-in/out locations are personal data (DPDP): stored encrypted
  // (PiiCipher.encryptJson), decrypted on every read path below. The
  // fields are Mixed (type: Object), so a ciphertext string fits as-is.
  private encSession<T extends { clockInLocation?: unknown; clockOutLocation?: unknown }>(session: T): T {
    return {
      ...session,
      clockInLocation: this.cipher.encryptJson(session.clockInLocation ?? null),
      clockOutLocation: this.cipher.encryptJson(session.clockOutLocation ?? null),
    };
  }

  private encPatch<T extends { sessions?: any[] }>(patch: T): T {
    return patch.sessions ? { ...patch, sessions: patch.sessions.map((s) => this.encSession(s)) } : patch;
  }

  private read<T extends Record<string, any>>(doc: T): T {
    const out: Record<string, any> = normalize(doc);
    if (!out) return out as T;
    if ('clockInLocation' in out) out.clockInLocation = this.cipher.decryptJson(out.clockInLocation);
    if ('clockOutLocation' in out) out.clockOutLocation = this.cipher.decryptJson(out.clockOutLocation);
    if (Array.isArray(out.sessions)) {
      out.sessions = out.sessions.map((s: any) => ({
        ...s,
        clockInLocation: this.cipher.decryptJson(s.clockInLocation ?? null),
        clockOutLocation: this.cipher.decryptJson(s.clockOutLocation ?? null),
      }));
    }
    return out as T;
  }

  async clearLocations(agencyId: string, userId: string): Promise<void> {
    const mine = { agency: agencyId, user: userId };
    await this.model.updateMany(mine, { $set: { clockInLocation: null, clockOutLocation: null } });
    // `$[]` fails on a document without the array (the old shape).
    await this.model.updateMany(
      { ...mine, 'sessions.0': { $exists: true } },
      { $set: { 'sessions.$[].clockInLocation': null, 'sessions.$[].clockOutLocation': null } },
    );
  }

  async findForDate(agencyId: string, userId: string, date: Date): Promise<AttendanceRecordRecord | null> {
    const doc = await this.model.findOne({ agency: agencyId, user: userId, ...onDay(date) }).lean();
    return doc ? this.read(doc) : null;
  }

  async listForDate(agencyId: string, date: Date): Promise<AttendanceRecordRecord[]> {
    const docs = await this.model
      .find({ agency: agencyId, ...onDay(date) })
      .select(
        '-clockInLocation -clockOutLocation -sessions.clockInLocation -sessions.clockOutLocation -corrections',
      )
      .lean();
    return docs.map((doc) => normalize(doc));
  }

  async createAbsences(agencyId: string, userIds: string[], date: Date): Promise<void> {
    if (userIds.length === 0) return;
    const ids = await this.idGenerator.generateIds(ENTITY_CODES.ATTENDANCE_RECORD, agencyId, userIds.length);
    await this.model.insertMany(
      userIds.map((user, i) => ({
        _id: ids[i],
        agency: agencyId,
        user,
        date,
        sessions: [],
        status: 'absent',
        totalWorkingMinutes: 0,
      })),
    );
  }

  async create(data: CreateDayRecordData): Promise<AttendanceRecordRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ATTENDANCE_RECORD, data.agencyId);
    const totalWorkingMinutes = data.sessions.reduce(
      (sum, s) =>
        sum + (s.clockOutAt ? Math.round((s.clockOutAt.getTime() - s.clockInAt.getTime()) / 60_000) : 0),
      0,
    );
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      user: data.userId,
      date: data.date,
      sessions: data.sessions.map((s) => this.encSession(s)),
      status: data.status,
      totalWorkingMinutes,
    });
    return this.read(created.toObject());
  }

  async pushSession(id: string, session: AttendanceSession): Promise<AttendanceRecordRecord> {
    const updated = await this.model
      .findByIdAndUpdate(id, { $push: { sessions: this.encSession(session) } }, { new: true })
      .lean();
    return this.read(updated!);
  }

  async closeLastSession(
    id: string,
    data: {
      clockOutAt: Date;
      clockOutLocation: { lat: number; lng: number } | null;
      clockOutReason: 'manual';
    },
  ): Promise<AttendanceRecordRecord> {
    const doc = await this.model.findById(id);
    if (!doc) throw new Error('Attendance record not found');
    const last = doc.sessions[doc.sessions.length - 1];
    const minutes = Math.round((data.clockOutAt.getTime() - last.clockInAt.getTime()) / 60_000);
    last.clockOutAt = data.clockOutAt;
    last.clockOutLocation = this.cipher.encryptJson(data.clockOutLocation) as any;
    last.clockOutReason = data.clockOutReason;
    doc.totalWorkingMinutes = (doc.totalWorkingMinutes ?? 0) + minutes;
    await doc.save();
    return this.read(doc.toObject());
  }

  async applyCorrection(
    id: string,
    patch: Partial<Pick<AttendanceRecord, 'sessions' | 'status' | 'totalWorkingMinutes'>>,
    correction: AttendanceCorrection,
  ): Promise<AttendanceRecordRecord | null> {
    const updated = await this.model
      .findByIdAndUpdate(
        id,
        { $set: this.encPatch(patch), $push: { corrections: correction } },
        { new: true },
      )
      .lean();
    return updated ? this.read(updated) : null;
  }

  async findById(id: string): Promise<AttendanceRecordRecord | null> {
    const doc = await this.model.findById(id).lean();
    return doc ? this.read(doc) : null;
  }

  async update(
    id: string,
    patch: Partial<Pick<AttendanceRecord, 'sessions' | 'status' | 'totalWorkingMinutes'>>,
  ): Promise<AttendanceRecordRecord> {
    const updated = await this.model
      .findByIdAndUpdate(id, { $set: this.encPatch(patch) }, { new: true })
      .lean();
    return this.read(updated!);
  }

  async listForUser(
    agencyId: string,
    userId: string,
    opts: { page: number; limit: number },
  ): Promise<{ data: AttendanceRecordRecord[]; total: number }> {
    const filter = { agency: agencyId, user: userId };
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ date: -1, clockInAt: -1 })
        .skip((opts.page - 1) * opts.limit)
        .limit(opts.limit)
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data: data.map((d) => this.read(d)), total };
  }

  async listForAgency(
    agencyId: string,
    filters: AttendanceRecordFilters,
  ): Promise<{ data: AttendanceRecordWithUser[]; total: number }> {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (filters.userId) filter.user = filters.userId;
    if (filters.from || filters.to) {
      filter.date = {
        ...(filters.from ? { $gte: startOfDay(filters.from) } : {}),
        ...(filters.to ? { $lt: filters.to } : {}),
      };
    }
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ date: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('user', 'name phone')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data: data.map((d) => this.read(d)) as unknown as AttendanceRecordWithUser[], total };
  }

  async listForCalendar(
    agencyId: string,
    userId: string,
    from: Date,
    to: Date,
  ): Promise<AttendanceRecordRecord[]> {
    const docs = await this.model
      .find({ agency: agencyId, user: userId, date: { $gte: startOfDay(from), $lte: startOfDay(to) } })
      .sort({ date: 1 })
      .lean();
    return docs.map((d) => this.read(d));
  }
}
