import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppException, ConflictAppException } from '../../common/exceptions/app.exception';
import { UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { AgenciesService, isUnlimited } from '../agencies/agencies.service';
import { LedgerService } from '../ledger/ledger.service';
import { UsersService } from '../users/users.service';
import { CustomerRow, readCustomers } from './read-customers';

export const MAX_ROWS = 2000;
/** Saved together or not at all: customers and their opening udhar. */
const ROWS_PER_TRANSACTION = 25;
const TRANSACTIONS_AT_ONCE = 4;

export interface ImportPreview {
  rows: CustomerRow[];
  ready: number;
  /** How many more customers the plan allows. Null: no limit. */
  freePlaces: number | null;
  ignoredColumns: string[];
  /** The file has udhar, but the agency's plan doesn't, so it is left out. */
  udharIgnored: boolean;
}

export interface ImportResult {
  imported: number;
  /** Rows that were not imported, with the reason. */
  skipped: CustomerRow[];
}

@Injectable()
export class CustomerImportService {
  private readonly logger = new Logger(CustomerImportService.name);

  constructor(
    private readonly users: UsersService,
    private readonly ledger: LedgerService,
    private readonly agencies: AgenciesService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  async preview(agencyId: string, file: Buffer | undefined): Promise<ImportPreview> {
    const { rows, missingColumns, ignoredColumns } = readCustomers(this.textOf(file));
    if (missingColumns.length > 0) {
      throw new AppException(
        'IMPORT_COLUMNS_MISSING',
        'The first line of the file needs a Name column and a Phone column.',
      );
    }
    if (rows.length === 0) throw new AppException('IMPORT_EMPTY', 'There are no customers in this file.');
    if (rows.length > MAX_ROWS) {
      throw new AppException(
        'IMPORT_TOO_MANY_ROWS',
        `Import up to ${MAX_ROWS} customers at a time. Split the file and import each part.`,
      );
    }

    const [{ features, limits }, used, taken] = await Promise.all([
      this.agencies.getResolvedConfiguration(agencyId),
      this.users.countCustomers(agencyId),
      this.users.findTakenContacts(
        agencyId,
        rows.map(({ phone, email }) => ({ phone, email: email || null })),
      ),
    ]);
    const hasUdhar = features.udharManagement !== false;
    const udharIgnored = !hasUdhar && rows.some((row) => row.udhar > 0);
    for (const row of rows) {
      if (!hasUdhar) row.udhar = 0;
      if (taken.phones.has(row.phone)) row.problems.push('PHONE_EXISTS');
      if (row.email && taken.emails.has(row.email)) row.problems.push('EMAIL_EXISTS');
    }
    const limit = limits.maxConsumers;
    return {
      rows,
      ready: rows.filter((row) => row.problems.length === 0).length,
      freePlaces: isUnlimited(limit) ? null : Math.max(0, limit - used),
      ignoredColumns,
      udharIgnored,
    };
  }

  /** Checks the file again, because the database may have changed since the preview. */
  async import(agencyId: string, adminId: string, file: Buffer | undefined): Promise<ImportResult> {
    const { rows, freePlaces } = await this.preview(agencyId, file);
    const good = rows.filter((row) => row.problems.length === 0);
    if (freePlaces !== null && good.length > freePlaces) {
      throw new ConflictAppException(
        'IMPORT_OVER_LIMIT',
        `Your plan has room for ${freePlaces} more customer(s), and this file has ${good.length}.`,
      );
    }

    const passwordHash = await this.users.unusablePasswordHash();
    const groups: CustomerRow[][] = [];
    for (let i = 0; i < good.length; i += ROWS_PER_TRANSACTION) {
      groups.push(good.slice(i, i + ROWS_PER_TRANSACTION));
    }
    const worker = async () => {
      for (let group = groups.shift(); group; group = groups.shift()) {
        await this.save(agencyId, adminId, group, passwordHash);
      }
    };
    await Promise.all(Array.from({ length: TRANSACTIONS_AT_ONCE }, worker));

    const skipped = rows.filter((row) => row.problems.length > 0);
    return { imported: rows.length - skipped.length, skipped };
  }

  /** A group that fails is reported row by row. Importing the same file again picks up only those. */
  private async save(
    agencyId: string,
    adminId: string,
    group: CustomerRow[],
    passwordHash: string,
  ): Promise<void> {
    try {
      await this.unitOfWork.runInTransaction(async (ctx) => {
        const ids = await this.users.createImportedCustomers(agencyId, group, passwordHash, ctx);
        await this.ledger.recordOpeningBalances(
          agencyId,
          adminId,
          group.map(({ udhar }, i) => ({ customerId: ids[i], amount: udhar })).filter((o) => o.amount > 0),
          ctx,
        );
      });
    } catch (error) {
      // The driver's message can hold a hash of the email, so only the kind of error is logged.
      this.logger.error(
        `Customer import: ${group.length} rows of ${agencyId} not saved (${(error as Error).name})`,
      );
      for (const row of group) row.problems.push('NOT_SAVED');
    }
  }

  private textOf(file: Buffer | undefined): string {
    if (!file?.length) throw new AppException('IMPORT_NO_FILE', 'Choose a CSV file first.');
    // An .xlsx is a zip ("PK"), an old .xls starts with D0 CF; neither has text to read.
    const isExcel =
      (file[0] === 0x50 && file[1] === 0x4b) || (file[0] === 0xd0 && file[1] === 0xcf) || file.includes(0);
    if (isExcel) {
      throw new AppException(
        'IMPORT_NOT_CSV',
        'This is not a CSV file. In Excel choose File, Save As, "CSV UTF-8", and upload that file.',
      );
    }
    return file.toString('utf8');
  }
}
