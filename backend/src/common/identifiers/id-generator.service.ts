import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { ConflictAppException } from '../exceptions/app.exception';
import { Agency, AgencyDocument } from '../../modules/agencies/schemas/agency.schema';
import { Counter, CounterDocument } from './counter.schema';
import { AGENCY_ID_PATTERN, EntityCode, padSequence } from './id-format.util';

const GLOBAL_AGENCY_SCOPE = 'global:agency';

// Generates every document _id in the app — see id-format.util.ts for the
// scheme this implements. Replaces MongoDB's auto-generated ObjectId as the
// identity/foreign-key mechanism (see backend.md's "Human-Readable String
// IDs" section).
//
// Any service method that might run inside another transaction should pass
// its session through here, same convention as LedgerService (backend.md
// §12 lesson 4) — an ID allocated inside a transaction that later rolls back
// just leaves a harmless gap in the sequence rather than a stuck lock.
@Injectable()
export class IdGeneratorService {
  constructor(
    @InjectModel(Counter.name) private readonly counterModel: Model<CounterDocument>,
    @InjectModel(Agency.name) private readonly agencyModel: Model<AgencyDocument>,
  ) {}

  private async next(scopeKey: string, session?: ClientSession, count = 1): Promise<number> {
    const counter = await this.counterModel.findOneAndUpdate(
      { _id: scopeKey },
      { $inc: { seq: count } },
      { upsert: true, new: true, session },
    );
    return counter!.seq;
  }

  /** Agency-scoped entity, e.g. generateId('o', 'purti') -> "purti-o-000042". */
  async generateId(entityCode: EntityCode, agencyId: string, session?: ClientSession): Promise<string> {
    const seq = await this.next(`${agencyId}:${entityCode}`, session);
    return `${agencyId}-${entityCode}-${padSequence(seq)}`;
  }

  /** Many ids with one write. Not part of any transaction, so parallel ones never wait for each other. */
  async generateIds(entityCode: EntityCode, agencyId: string, count: number): Promise<string[]> {
    const last = await this.next(`${agencyId}:${entityCode}`, undefined, count);
    return Array.from(
      { length: count },
      (_, i) => `${agencyId}-${entityCode}-${padSequence(last - count + 1 + i)}`,
    );
  }

  /** The next number of an agency's own series, starting at 1. Without gaps only if `session` is a transaction. */
  nextInSeries(agencyId: string, series: string, session?: ClientSession): Promise<number> {
    return this.next(`${agencyId}:${series}`, session);
  }

  /** Platform-level entity with no owning agency, e.g. generatePlatformId('p') -> "p-000001". */
  async generatePlatformId(entityCode: EntityCode, session?: ClientSession): Promise<string> {
    const seq = await this.next(`global:${entityCode}`, session);
    return `${entityCode}-${padSequence(seq)}`;
  }

  /**
   * An Agency's own _id — used as the prefix for every entity it owns.
   * `customId` is accepted only from the platform-admin-gated creation path
   * (see PlatformAgenciesController); self-serve signup never passes one.
   */
  async generateAgencyId(customId: string | null | undefined, session?: ClientSession): Promise<string> {
    if (customId) {
      if (!AGENCY_ID_PATTERN.test(customId)) {
        throw new ConflictAppException(
          'INVALID_AGENCY_ID',
          'Agency ID must start with a letter and contain only lowercase letters, digits, and hyphens (2-20 characters).',
        );
      }
      const taken = await this.agencyModel.exists({ _id: customId }).session(session ?? null);
      if (taken) {
        throw new ConflictAppException(
          'AGENCY_ID_ALREADY_IN_USE',
          `Agency ID "${customId}" is already in use.`,
        );
      }
      return customId;
    }
    const seq = await this.next(GLOBAL_AGENCY_SCOPE, session);
    return `ag${padSequence(seq)}`;
  }
}
