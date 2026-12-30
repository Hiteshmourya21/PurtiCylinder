import { Inject, Injectable } from '@nestjs/common';
import { FactoryMovementType, LedgerEntryType } from '../../common/enums/ledger.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { Role } from '../../common/enums/role.enum';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { AgenciesService } from '../agencies/agencies.service';
import { LedgerService } from '../ledger/ledger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { requestRef } from '../notifications/request-ref';
import { OrdersService, spareOnTruck } from '../orders/orders.service';
import { OrderEventType } from '../orders/schemas/order-event.schema';
import { UsersService } from '../users/users.service';
import { WarehousesService } from '../warehouses/warehouses.service';
import { ReportCylinderProblemDto } from './dto/cylinder-problem.dto';
import {
  CYLINDER_PROBLEM_REPOSITORY,
  CylinderProblemFilters,
  CylinderProblemRecord,
  CylinderProblemRepository,
} from './repositories/cylinder-problem.repository';
import { CylinderProblemStatus, CylinderProblemWish } from './schemas/cylinder-problem.schema';

const DAY_MS = 86_400_000;
const { REPORTED, ASSIGNED, DONE, REJECTED } = CylinderProblemStatus;

const cylinders = (problem: Pick<CylinderProblemRecord, 'quantity' | 'cylinderType'>) =>
  `${problem.quantity} × ${problem.cylinderType}kg`;

/**
 * A faulty cylinder from a delivered order. The customer or the office reports
 * it, the agency chooses an agent, and at the door the agent takes it back
 * against the customer's OTP: for a filled one, or for its price on the khata.
 */
@Injectable()
export class CylinderProblemsService {
  constructor(
    @Inject(CYLINDER_PROBLEM_REPOSITORY) private readonly problems: CylinderProblemRepository,
    private readonly orders: OrdersService,
    private readonly users: UsersService,
    private readonly agencies: AgenciesService,
    private readonly warehouses: WarehousesService,
    private readonly ledger: LedgerService,
    private readonly notifications: NotificationsService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  async report(agencyId: string, actor: AuthenticatedUser, dto: ReportCylinderProblemDto) {
    const order = await this.orders.findByIdScopedOrThrow(dto.orderId, agencyId);
    const customerId = order.consumer.toString();
    const byCustomer = actor.role === Role.CONSUMER;
    if (byCustomer && customerId !== actor.userId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    if (!byCustomer) await this.users.assertManagerAllowed(actor, ManagerPermissionKey.ASSIGN_ORDER);

    const deliveredAt = await this.orders.lastDeliveredAt(agencyId, order._id);
    const delivered = (order.originQuantity[dto.cylinderType] ?? 0) - (order.quantity[dto.cylinderType] ?? 0);
    if (!deliveredAt || delivered <= 0) {
      throw new ConflictAppException('NOT_DELIVERED_YET', 'This cylinder was not delivered with this order.');
    }
    if (byCustomer) {
      const agency = await this.agencies.findByIdOrThrow(agencyId);
      const days = agency.config?.problemReportDays ?? 7;
      if (Date.now() - deliveredAt.getTime() > days * DAY_MS) {
        throw new ConflictAppException(
          'TOO_LATE_TO_REPORT',
          'The time to report this is over. Call your agency.',
        );
      }
    }
    if (dto.wish === CylinderProblemWish.MONEY && this.orders.unitPriceOf(order, dto.cylinderType) == null) {
      throw new ConflictAppException('PRICE_NOT_KNOWN', 'This old order has no price per cylinder.');
    }
    const already = await this.problems.countReported(agencyId, order._id, dto.cylinderType);
    if (already + dto.quantity > delivered) {
      throw new ConflictAppException(
        'MORE_THAN_DELIVERED',
        'This is more than was delivered, or it was reported before.',
      );
    }

    const problem = await this.problems.create({
      agency: agencyId,
      customer: customerId,
      order: order._id,
      cylinderType: dto.cylinderType,
      quantity: dto.quantity,
      problem: dto.problem,
      note: dto.note?.trim() || null,
      wish: dto.wish,
      reportedBy: actor.userId as string,
    });
    await this.orders.recordEvent({
      agencyId,
      orderId: order._id,
      type: OrderEventType.PROBLEM_REPORTED,
      actorId: actor.userId as string,
      note: cylinders(problem),
    });
    if (byCustomer) {
      const admins = await this.users.listByAgency(agencyId, Role.ADMIN);
      await this.notifications.createMany(
        admins.map((admin) => ({
          agencyId,
          recipientId: admin._id.toString(),
          type: NotificationType.GENERAL,
          title: 'A customer has a problem with a cylinder',
          message: `${cylinders(problem)}. Choose an agent to visit.`,
          relatedOrderId: order._id,
          relatedCustomerId: customerId,
          requestRef: requestRef('cylinder_problem', problem._id),
        })),
      );
    }
    return this.forReader(problem, actor.role);
  }

  async list(agencyId: string, actor: AuthenticatedUser, filters: CylinderProblemFilters = {}) {
    const own =
      actor.role === Role.CONSUMER
        ? { customerId: actor.userId as string }
        : actor.role === Role.DELIVERY_AGENT
          ? { agentId: actor.userId as string }
          : {};
    const { data, total } = await this.problems.list(agencyId, { ...filters, ...own });
    return { data: data.map((problem) => this.forReader(problem, actor.role)), total };
  }

  /** Also moves it to another agent. Nothing is on a truck for it, so nothing moves back. */
  async assign(agencyId: string, id: string, actor: AuthenticatedUser, agentId: string) {
    const problem = await this.findScopedOrThrow(agencyId, id);
    await this.assertMayDecide(actor, problem);
    const agent = await this.users.findByIdScopedOrThrow(agentId, agencyId);
    if (agent.role !== Role.DELIVERY_AGENT) {
      throw new ConflictAppException('NOT_A_DELIVERY_AGENT', 'This user is not a delivery agent.');
    }
    const updated = await this.changeOrThrow(id, [REPORTED, ASSIGNED], {
      status: ASSIGNED,
      agent: agentId,
      otp: problem.otp ?? this.orders.generateOtp(),
    });
    const before = problem.agent?.toString();
    if (before && before !== agentId)
      await this.tell(updated, before, 'This visit is not yours any more', cylinders(updated));
    await this.tell(
      updated,
      agentId,
      'Visit a customer with a faulty cylinder',
      updated.wish === CylinderProblemWish.MONEY
        ? `Take back ${cylinders(updated)}.`
        : `Take back ${cylinders(updated)} and give filled ones.`,
    );
    await this.tellCustomer(
      updated,
      'An agent will come for the faulty cylinder',
      `${agent.name} will take back ${cylinders(updated)}. Give the OTP on your order only at the door.`,
    );
    return this.forReader(updated, actor.role);
  }

  async reject(agencyId: string, id: string, actor: AuthenticatedUser, note: string) {
    const problem = await this.findScopedOrThrow(agencyId, id);
    await this.assertMayDecide(actor, problem);
    const reason = note.trim();
    if (!reason) throw new ConflictAppException('REASON_REQUIRED', 'Write the reason. The customer sees it.');
    const updated = await this.changeOrThrow(id, [REPORTED, ASSIGNED], {
      status: REJECTED,
      decisionNote: reason,
      otp: null,
    });
    await this.orders.recordEvent({
      agencyId,
      orderId: problem.order.toString(),
      type: OrderEventType.PROBLEM_REJECTED,
      actorId: actor.userId as string,
      note: reason,
    });
    await this.tellCustomer(updated, 'Your cylinder report was closed', reason);
    if (problem.agent) {
      await this.tell(
        updated,
        problem.agent.toString(),
        'This visit is not needed any more',
        cylinders(updated),
      );
    }
    return this.forReader(updated, actor.role);
  }

  /** From the order's godown, only what the truck is short of. It becomes spare truck stock. */
  async load(agencyId: string, id: string, agentId: string) {
    const problem = await this.findForAgentOrThrow(agencyId, id, agentId);
    if (problem.wish !== CylinderProblemWish.REPLACEMENT) {
      throw new ConflictAppException('NOTHING_TO_LOAD', 'The customer does not want another cylinder.');
    }
    const type = problem.cylinderType;
    const order = await this.orders.findByIdScopedOrThrow(problem.order.toString(), agencyId);
    await this.unitOfWork.runInTransaction(async (ctx) => {
      const agent = await this.users.findByIdOrThrow(agentId, ctx);
      const missing = problem.quantity - (await this.spareFor(agencyId, agentId, type, ctx));
      if (missing <= 0) return;
      await this.warehouses.recordMovement({
        agencyId,
        warehouseId: order.sourceWarehouse.toString(),
        type: FactoryMovementType.ORDER_DISPATCH,
        changes: { filled: { [type]: -missing } },
        recordedBy: agentId,
        relatedOrder: order._id,
        relatedAgent: agentId,
        ctx,
      });
      const filledInventory = {
        ...agent.filledInventory,
        [type]: (agent.filledInventory?.[type] ?? 0) + missing,
      };
      await this.users.setInventory(agentId, { filledInventory }, ctx);
    });
    return this.forReader(problem, Role.DELIVERY_AGENT);
  }

  async complete(agencyId: string, id: string, agentId: string, otp: string) {
    const problem = await this.findForAgentOrThrow(agencyId, id, agentId);
    if (problem.otp !== otp) {
      throw new ConflictAppException(
        'INVALID_DELIVERY_OTP',
        'The OTP you entered is incorrect. Ask the customer for their delivery OTP.',
      );
    }
    const { cylinderType: type, quantity } = problem;
    const customerId = problem.customer.toString();
    const wantsMoney = problem.wish === CylinderProblemWish.MONEY;
    const order = await this.orders.findByIdScopedOrThrow(problem.order.toString(), agencyId);
    const price = wantsMoney ? (this.orders.unitPriceOf(order, type) ?? 0) : 0;
    const creditAmount = Math.round(price * quantity * 100) / 100;

    const done = await this.unitOfWork.runInTransaction(async (ctx) => {
      // First, so a second tap or a change by the office stops here.
      const updated = await this.problems.updateIf(
        id,
        { status: [ASSIGNED], agent: agentId },
        { status: DONE, doneAt: new Date(), otp: null, creditAmount },
        ctx,
      );
      if (!updated) throw this.changed();

      const agent = await this.users.findByIdOrThrow(agentId, ctx);
      const filledInventory = { ...agent.filledInventory };
      if (wantsMoney) {
        await this.takeFromCustomer(customerId, type, quantity, ctx);
        if (creditAmount > 0) {
          // An adjustment: no money came in, so no report may count it as a payment.
          await this.ledger.recordEntry(
            {
              agencyId,
              customerId,
              amount: -creditAmount,
              type: LedgerEntryType.ADJUSTMENT,
              relatedOrderId: order._id,
              note: `Faulty cylinder taken back: ${cylinders(problem)}`,
              createdBy: agentId,
            },
            ctx,
          );
        }
      } else {
        // One goes out and one comes in, so what the customer holds stays the same.
        if ((await this.spareFor(agencyId, agentId, type, ctx)) < quantity) {
          throw new ConflictAppException(
            'NO_SPARE_TO_GIVE',
            'You have no spare filled cylinder for this. Load it from the godown first.',
          );
        }
        filledInventory[type] -= quantity;
      }
      const faultyInventory = { ...agent.faultyInventory };
      faultyInventory[type] = (faultyInventory[type] ?? 0) + quantity;
      await this.users.setInventory(agentId, { filledInventory, faultyInventory }, ctx);
      await this.orders.recordEvent(
        {
          agencyId,
          orderId: order._id,
          type: wantsMoney ? OrderEventType.CYLINDER_REFUNDED : OrderEventType.CYLINDER_REPLACED,
          actorId: agentId,
          note: cylinders(problem),
        },
        ctx,
      );
      return updated;
    });

    await this.tellCustomer(
      done,
      wantsMoney ? 'Faulty cylinder taken back' : 'Cylinder replaced',
      wantsMoney ? `₹${creditAmount.toLocaleString('en-IN')} was added to your khata.` : cylinders(done),
    );
    return this.forReader(done, Role.DELIVERY_AGENT);
  }

  async returnFaulty(
    agencyId: string,
    agentId: string,
    warehouseId: string,
    quantities: Record<string, number>,
  ) {
    const returning = Object.entries(quantities).filter(([, qty]) => qty !== 0);
    if (returning.length === 0 || returning.some(([, qty]) => !Number.isInteger(qty) || qty < 0)) {
      throw new ConflictAppException(
        'INVALID_CYLINDER_QUANTITY',
        'Enter how many cylinders you are returning.',
      );
    }
    await this.unitOfWork.runInTransaction(async (ctx) => {
      const agent = await this.users.findByIdOrThrow(agentId, ctx);
      const faultyInventory = { ...agent.faultyInventory };
      for (const [type, qty] of returning) {
        const left = (faultyInventory[type] ?? 0) - qty;
        if (left < 0) {
          throw new ConflictAppException(
            'INSUFFICIENT_TRUCK_INVENTORY',
            'You do not have that many on your truck.',
          );
        }
        faultyInventory[type] = left;
      }
      await this.users.setInventory(agentId, { faultyInventory }, ctx);
      await this.warehouses.recordMovement({
        agencyId,
        warehouseId,
        type: FactoryMovementType.AGENT_FAULTY_RETURN,
        changes: { faulty: Object.fromEntries(returning) },
        recordedBy: agentId,
        relatedAgent: agentId,
        ctx,
      });
    });
    return { success: true };
  }

  /** As the customer or as the agent. */
  countOpen(agencyId: string, userId: string) {
    return this.problems.countOpen(agencyId, userId);
  }

  /** Free text can hold anything about a person. The counts stay for the agency's books. */
  eraseForCustomer(agencyId: string, customerId: string) {
    return this.problems.eraseForCustomer(agencyId, customerId);
  }

  private async findScopedOrThrow(agencyId: string, id: string) {
    const problem = await this.problems.findById(id);
    if (!problem) throw new NotFoundAppException('CYLINDER_PROBLEM_NOT_FOUND', 'Report not found.');
    assertSameAgency(problem.agency, agencyId, 'CYLINDER_PROBLEM_NOT_IN_AGENCY');
    return problem;
  }

  private async findForAgentOrThrow(agencyId: string, id: string, agentId: string) {
    const problem = await this.findScopedOrThrow(agencyId, id);
    if (problem.agent?.toString() !== agentId || problem.status !== ASSIGNED) throw this.changed();
    return problem;
  }

  private async assertMayDecide(actor: AuthenticatedUser, problem: CylinderProblemRecord) {
    await this.users.assertManagerAllowed(actor, ManagerPermissionKey.ASSIGN_ORDER);
    if (actor.role === Role.MANAGER && problem.wish === CylinderProblemWish.MONEY) {
      throw new ForbiddenAppException('OWNER_DECIDES_MONEY', 'Only the owner can give money back.');
    }
  }

  private async changeOrThrow(
    id: string,
    status: CylinderProblemStatus[],
    patch: Partial<CylinderProblemRecord>,
  ) {
    const updated = await this.problems.updateIf(id, { status }, patch);
    if (!updated) throw this.changed();
    return updated;
  }

  private changed() {
    return new ConflictAppException('REPORT_CHANGED', 'This report just changed. Open it again.');
  }

  private async spareFor(agencyId: string, agentId: string, type: string, ctx: TransactionContext) {
    const agent = await this.users.findByIdOrThrow(agentId, ctx);
    return spareOnTruck(
      agent.filledInventory,
      await this.orders.listLoadedQuantities(agencyId, agentId, ctx),
      type,
    );
  }

  /** What was delivered counts as an empty the customer holds, as in a normal pickup. */
  private async takeFromCustomer(
    customerId: string,
    type: string,
    quantity: number,
    ctx: TransactionContext,
  ) {
    const customer = await this.users.findByIdOrThrow(customerId, ctx);
    const empty = customer.emptyInventory?.[type] ?? 0;
    const filled = customer.filledInventory?.[type] ?? 0;
    const fromEmpty = Math.min(quantity, empty);
    await this.users.setInventory(
      customerId,
      {
        emptyInventory: { ...customer.emptyInventory, [type]: empty - fromEmpty },
        filledInventory: {
          ...customer.filledInventory,
          [type]: Math.max(0, filled - (quantity - fromEmpty)),
        },
      },
      ctx,
    );
  }

  /** The OTP proves the visit, so the agent never sees it, nor does a manager. */
  private forReader(problem: CylinderProblemRecord, role: Role): CylinderProblemRecord {
    return role === Role.CONSUMER || role === Role.ADMIN ? problem : { ...problem, otp: null };
  }

  private tellCustomer(problem: CylinderProblemRecord, title: string, message: string) {
    return this.notifications.create({
      agencyId: problem.agency.toString(),
      recipientId: problem.customer.toString(),
      type: NotificationType.GENERAL,
      title,
      message,
      relatedOrderId: problem.order.toString(),
    });
  }

  /** Without the order: another agent may have delivered it, and this one can't open it. */
  private tell(problem: CylinderProblemRecord, recipientId: string, title: string, message: string) {
    return this.notifications.create({
      agencyId: problem.agency.toString(),
      recipientId,
      type: NotificationType.GENERAL,
      title,
      message,
    });
  }
}
