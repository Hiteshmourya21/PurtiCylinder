import { Inject, Injectable } from '@nestjs/common';
import { AppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { normalizePhone } from '../../common/crypto/pii-cipher';
import { MailService } from '../../common/mail/mail.service';
import { CreateDemoRequestDto } from './dto/create-demo-request.dto';
import { ListDemoRequestsDto } from './dto/list-demo-requests.dto';
import { UpdateDemoRequestDto } from './dto/update-demo-request.dto';
import { DEMO_REQUEST_REPOSITORY, DemoRequestRepository } from './repositories/demo-request.repository';
import { OPEN_DEMO_REQUEST_STATUSES } from './schemas/demo-request.schema';

const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;
const KEEP_CLOSED_MONTHS = 12;

@Injectable()
export class DemoRequestsService {
  constructor(
    @Inject(DEMO_REQUEST_REPOSITORY) private readonly requests: DemoRequestRepository,
    private readonly mail: MailService,
  ) {}

  /**
   * Public. The answer is the same for a new request, a repeat and a bot, so
   * it never tells a stranger whether a number is already known.
   */
  async create(dto: CreateDemoRequestDto): Promise<{ received: true }> {
    if (dto.website) return { received: true };

    const phone = normalizePhone(dto.phone);
    if (!phone || !INDIAN_MOBILE.test(phone)) {
      throw new AppException('INVALID_PHONE', 'Enter a 10-digit mobile number.');
    }
    const details = {
      name: dto.name,
      agencyName: dto.agencyName,
      phone,
      ordersPerDay: dto.ordersPerDay,
      source: dto.source,
      locale: dto.locale,
      requestedAt: new Date(),
    };
    const repeat = await this.requests.updateByPhone(details, OPEN_DEMO_REQUEST_STATUSES);
    if (!repeat) {
      await this.requests.create(details);
      // Not awaited: the visitor shouldn't wait for mail. It never throws.
      void this.mail.sendDemoRequestAlert();
    }
    return { received: true };
  }

  async list(query: ListDemoRequestsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const statuses =
      query.status === 'open' ? OPEN_DEMO_REQUEST_STATUSES : query.status ? [query.status] : undefined;
    const { data, total } = await this.requests.list({ statuses, page, limit });
    return { data, total, page, limit };
  }

  async update(id: string, dto: UpdateDemoRequestDto) {
    const isOpen = OPEN_DEMO_REQUEST_STATUSES.includes(dto.status);
    const updated = await this.requests.update(id, {
      status: dto.status,
      note: dto.note === undefined ? undefined : dto.note.trim() || null,
      deleteAfter: isOpen ? null : this.deleteDate(),
    });
    if (!updated) throw new NotFoundAppException('DEMO_REQUEST_NOT_FOUND', 'Demo request not found.');
    return updated;
  }

  /** Personal data of someone who isn't a customer is not kept forever (DPDP). */
  private deleteDate(): Date {
    const date = new Date();
    date.setMonth(date.getMonth() + KEEP_CLOSED_MONTHS);
    return date;
  }
}
