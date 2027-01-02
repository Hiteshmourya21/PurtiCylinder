import { Injectable } from '@nestjs/common';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { Role } from '../../common/enums/role.enum';
import { feedOrder, FeedQuery } from '../../common/utils/feed.util';
import { addQuantities, countCylinders, Quantities } from '../../common/utils/quantity.util';
import { InventoryAdjustmentsService } from '../inventory-adjustments/inventory-adjustments.service';
import { OrdersService } from '../orders/orders.service';
import { UsersService } from '../users/users.service';
import { FactoryMovementWithNames } from '../warehouses/repositories/factory-movement.repository';
import { FactoryCost } from '../warehouses/schemas/factory-movement.schema';
import { WarehousesService } from '../warehouses/warehouses.service';

const PAGE_SIZE = 30;
const TOP_CUSTOMERS = 20;

const Type = FactoryMovementType;
const WAREHOUSE_GROUPS = {
  factory: [Type.PURCHASED, Type.GIVEN_BACK, Type.EMPTY_OUT, Type.FILLED_IN, Type.FAULTY_OUT],
  agents: [
    Type.ORDER_DISPATCH,
    Type.AGENT_SPARE_LOAD,
    Type.ORDER_RETURN,
    Type.AGENT_EMPTY_RETURN,
    Type.AGENT_FILLED_RETURN,
    Type.AGENT_FAULTY_RETURN,
  ],
  // A transfer is written twice, once for each warehouse. One row is enough.
  warehouses: [Type.TRANSFER_OUT],
  corrections: [Type.MANUAL_ADJUSTMENT],
};
export const CYLINDER_HISTORY_GROUPS = [
  'factory',
  'agents',
  'customers',
  'warehouses',
  'corrections',
] as const;
export type CylinderHistoryGroup = (typeof CYLINDER_HISTORY_GROUPS)[number];

/** Where cylinders can be. */
export interface Place {
  kind: 'factory' | 'warehouse' | 'agent' | 'customer';
  _id: string | null;
  name: string | null;
}

export interface CylinderHistoryRow {
  _id: string;
  at: Date;
  type: FactoryMovementType | 'delivered' | 'collected' | 'person_corrected';
  /** Null for a correction: nothing moved, the number was put right at `to`. */
  from: Place | null;
  to: Place | null;
  /** How many moved. For a correction, with its sign. */
  filled: Quantities;
  empty: Quantities;
  faulty: Quantities;
  /** Only for a correction of what is at the factory. */
  factory: Quantities;
  actor: { _id: string; name: string } | null;
  /** Who said yes to collecting empties. The agent's own id: nobody else did. */
  approvedBy: { _id: string; name: string } | null;
  order: string | null;
  note: string | null;
  cost: FactoryCost | null;
  refund: number | null;
}

const FACTORY: Place = { kind: 'factory', _id: null, name: null };
const place = (kind: Place['kind'], ref: { _id: string; name: string } | null): Place => ({
  kind,
  _id: ref?._id ?? null,
  name: ref?.name ?? null,
});
const absolute = (quantities: Quantities | undefined): Quantities =>
  Object.fromEntries(Object.entries(quantities ?? {}).map(([type, quantity]) => [type, Math.abs(quantity)]));

const TO_FACTORY = [Type.GIVEN_BACK, Type.EMPTY_OUT, Type.FAULTY_OUT];
const FROM_FACTORY = [Type.PURCHASED, Type.FILLED_IN];

/** Where the agency's cylinders are, and how they got there. Read from the records each action already leaves. */
@Injectable()
export class CylinderStockService {
  constructor(
    private readonly warehouses: WarehousesService,
    private readonly users: UsersService,
    private readonly orders: OrdersService,
    private readonly adjustments: InventoryAdjustmentsService,
  ) {}

  async getOverview(agencyId: string) {
    const [warehouses, agents, customers, factory, totals] = await Promise.all([
      this.warehouses.listByAgency(agencyId),
      this.users.listByAgency(agencyId, Role.DELIVERY_AGENT),
      this.users.sumCustomerCylinders(agencyId, TOP_CUSTOMERS),
      this.warehouses.getAtFactory(agencyId),
      this.warehouses.getBoughtAndGivenBack(agencyId),
    ]);
    const inWarehouses = {
      filled: addQuantities(...warehouses.map((warehouse) => warehouse.filledStock)),
      empty: addQuantities(...warehouses.map((warehouse) => warehouse.emptyStock)),
      faulty: addQuantities(...warehouses.map((warehouse) => warehouse.faultyStock)),
    };
    const onTrucks = {
      filled: addQuantities(...agents.map((agent) => agent.filledInventory)),
      empty: addQuantities(...agents.map((agent) => agent.emptyInventory)),
      faulty: addQuantities(...agents.map((agent) => agent.faultyInventory)),
    };
    const all = addQuantities(
      ...Object.values(inWarehouses),
      ...Object.values(onTrucks),
      customers.byType,
      factory,
    );
    const of = (map: Quantities, type: string) => map[type] ?? 0;
    return {
      types: Object.keys(all)
        .filter((type) => all[type] > 0)
        .sort((a, b) => Number(a) - Number(b))
        .map((type) => ({
          type,
          total: all[type],
          warehouses: {
            filled: of(inWarehouses.filled, type),
            empty: of(inWarehouses.empty, type),
            faulty: of(inWarehouses.faulty, type),
          },
          trucks: {
            filled: of(onTrucks.filled, type),
            empty: of(onTrucks.empty, type),
            faulty: of(onTrucks.faulty, type),
          },
          customers: of(customers.byType, type),
          factory: of(factory, type),
          bought: of(totals.bought, type),
          givenBack: of(totals.givenBack, type),
        })),
      agents: agents
        .map((agent) => ({
          _id: agent._id,
          name: agent.name,
          filled: agent.filledInventory ?? {},
          empty: agent.emptyInventory ?? {},
          faulty: agent.faultyInventory ?? {},
        }))
        .filter(
          ({ filled, empty, faulty }) =>
            countCylinders(filled) + countCylinders(empty) + countCylinders(faulty) > 0,
        ),
      customers: customers.top,
      customerCount: customers.holders,
    };
  }

  async listHistory(
    agencyId: string,
    query: Omit<FeedQuery, 'limit' | 'personId'>,
    filters: { group?: CylinderHistoryGroup; warehouseId?: string } = {},
  ) {
    const { group, warehouseId } = filters;
    // One more than a page from each, to know whether anything is left.
    const page: FeedQuery = { ...query, limit: PAGE_SIZE + 1 };
    const types = !group
      ? Object.values(WAREHOUSE_GROUPS).flat()
      : group === 'customers'
        ? []
        : WAREHOUSE_GROUPS[group];
    // Deliveries and personal corrections never touch a warehouse.
    const wants = (wanted: CylinderHistoryGroup) => !warehouseId && (!group || group === wanted);

    const [movements, deliveries, corrections] = await Promise.all([
      types.length > 0 ? this.warehouses.listMovementFeed(agencyId, types, page, warehouseId) : [],
      wants('customers') ? this.orders.listCylinderFeed(agencyId, page) : [],
      wants('corrections') ? this.adjustments.listFeed(agencyId, page) : [],
    ]);
    const nothing = {
      filled: {},
      empty: {},
      faulty: {},
      factory: {},
      approvedBy: null,
      cost: null,
      refund: null,
    };
    const rows: CylinderHistoryRow[] = [
      ...movements.map(toRow),
      ...deliveries.map(
        ({ _id, createdAt, type, from, to, cylinders, order, approvedBy }): CylinderHistoryRow => {
          const isDelivery = type === 'drop';
          return {
            ...nothing,
            _id,
            at: createdAt as Date,
            type: isDelivery ? 'delivered' : 'collected',
            from: place(isDelivery ? 'agent' : 'customer', from),
            to: place(isDelivery ? 'customer' : 'agent', to),
            ...(isDelivery ? { filled: cylinders } : { empty: cylinders }),
            actor: isDelivery ? from : to,
            approvedBy: approvedBy ?? null,
            order,
            note: null,
          };
        },
      ),
      ...corrections.map((adjustment): CylinderHistoryRow => {
        const changed = (stock: 'filled' | 'empty') =>
          addQuantities(
            ...adjustment.changes
              .filter((line) => line.stockType === stock)
              .map((line) => ({ [line.cylinderType]: line.delta })),
          );
        return {
          ...nothing,
          _id: adjustment._id,
          at: adjustment.createdAt as Date,
          type: 'person_corrected',
          from: null,
          to: place(adjustment.targetType, named(adjustment.target)),
          filled: changed('filled'),
          empty: changed('empty'),
          actor: named(adjustment.performedBy),
          order: null,
          note: adjustment.reason,
        };
      }),
    ].sort(feedOrder);
    return { data: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
  }
}

/** A populated name, or null when that person no longer exists. */
const named = (ref: { _id: string; name: string } | string | null) =>
  ref && typeof ref === 'object' ? ref : null;

function toRow(movement: FactoryMovementWithNames): CylinderHistoryRow {
  const warehouse = place('warehouse', movement.warehouse);
  const agent = place('agent', movement.relatedAgent);
  const { type } = movement;
  const isCorrection = type === Type.MANUAL_ADJUSTMENT;
  const quantity = (map: Quantities | undefined) => (isCorrection ? (map ?? {}) : absolute(map));

  let [from, to]: [Place | null, Place | null] = [agent, warehouse];
  if (isCorrection) [from, to] = [null, warehouse];
  else if (TO_FACTORY.includes(type)) [from, to] = [warehouse, FACTORY];
  else if (FROM_FACTORY.includes(type)) [from, to] = [FACTORY, warehouse];
  else if (type === Type.TRANSFER_OUT)
    [from, to] = [warehouse, place('warehouse', movement.relatedWarehouse)];
  else if (type === Type.ORDER_DISPATCH || type === Type.AGENT_SPARE_LOAD) [from, to] = [warehouse, agent];

  return {
    _id: movement._id,
    at: movement.orderedAt as Date,
    type,
    from,
    to,
    filled: quantity(movement.filledChange),
    empty: quantity(movement.emptyChange),
    faulty: quantity(movement.faultyChange),
    factory: isCorrection ? (movement.factoryChange ?? {}) : {},
    actor: movement.recordedBy,
    approvedBy: null,
    order: movement.relatedOrder,
    note: movement.note ?? null,
    cost: movement.cost ?? null,
    refund: movement.refund ?? null,
  };
}
