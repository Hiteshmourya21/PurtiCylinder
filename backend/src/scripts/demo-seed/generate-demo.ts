import { CylinderMovementType, FactoryMovementType, LedgerEntryType } from '../../common/enums/ledger.enum';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums/order-status.enum';
import { Role } from '../../common/enums/role.enum';
import { ENTITY_CODES, EntityCode, padSequence } from '../../common/identifiers/id-format.util';
import { indiaDate, indiaDayStart } from '../../common/utils/india-date.util';
import { HandoverStatus } from '../../modules/day-close/schemas/agent-handover.schema';
import { NOTE_VALUES } from '../../modules/day-close/util/notes.util';
import { ExpenseCategory } from '../../modules/expenses/schemas/expense.schema';
import { OrderEventType } from '../../modules/orders/schemas/order-event.schema';
import { AGENT_NAMES, AREAS, BUSINESS_NAMES, HOME_NAMES } from './demo-people';

// Plays 60 days of an agency in memory and returns the documents the app
// itself would have written. Stock, cash, khata and empties are carried from
// day to day, so every total on every screen adds up. No database here.

type Quantity = Record<string, number>;
type Doc = Record<string, any> & { _id: string };

export interface DemoData {
  agency: Doc;
  users: Doc[];
  warehouses: Doc[];
  orders: Doc[];
  orderEvents: Doc[];
  cylinderTransactions: Doc[];
  factoryMovements: Doc[];
  factoryStock: Doc;
  ledgerEntries: Doc[];
  handovers: Doc[];
  businessDays: Doc[];
  expenses: Doc[];
  /** Where the app's own numbering has to go on from. */
  counters: { _id: string; seq: number }[];
}

export interface DemoOptions {
  agencyId: string;
  agencyName: string;
  emailDomain: string;
  now: Date;
  /** One number for every demo customer, so a WhatsApp button never writes to a stranger. */
  phone?: string;
  seed?: number;
}

export const DEMO_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
const PRICES: Quantity = { '14.2': 950, '19': 1800, '5': 420 };
/** What a refill costs the agency. Made up, so that the demo shows a profit. */
const COSTS: Quantity = { '14.2': 580, '19': 1130, '5': 250 };
const FULL_STOCK: Quantity = { '14.2': 60, '19': 50, '5': 12 };
/** Today's orders, so that every step of the work can be shown. The rest are completed. */
const TODAY = [
  // The first four go to agent 1, so that login always has work to show.
  OrderStatus.ASSIGNED,
  OrderStatus.ASSIGNED,
  OrderStatus.PICKED_UP,
  OrderStatus.IN_TRANSIT,
  OrderStatus.PENDING,
  OrderStatus.PENDING,
  OrderStatus.PENDING,
  OrderStatus.DELIVERED,
];
const FOR_FIRST_AGENT = 4;
const ORDERS_TODAY = 14;
/** Businesses that stopped ordering a while ago, for the reminders. */
const LAPSED = 4;

/** Small seeded generator: the same seed always gives the same demo. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The notes that make up an amount, largest first. */
export function toNotes(amount: number): Quantity {
  const notes: Quantity = {};
  let left = amount;
  for (const value of NOTE_VALUES) {
    const count = Math.floor(left / value);
    if (count > 0) notes[String(value)] = count;
    left -= count * value;
  }
  return notes;
}

const add = (into: Quantity, change: Quantity, sign = 1) => {
  for (const [type, qty] of Object.entries(change)) into[type] = (into[type] ?? 0) + sign * qty;
};
const negated = (quantity: Quantity): Quantity =>
  Object.fromEntries(Object.entries(quantity).map(([type, qty]) => [type, -qty]));
const count = (quantity: Quantity) => Object.values(quantity).reduce((sum, qty) => sum + qty, 0);

export function generateDemo(options: DemoOptions): DemoData {
  const { agencyId, agencyName, emailDomain, now, phone } = options;
  const random = seededRandom(options.seed ?? 7);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const chance = (probability: number) => random() < probability;

  const sequences: Partial<Record<EntityCode, number>> = {};
  const nextId = (code: EntityCode) => {
    sequences[code] = (sequences[code] ?? 0) + 1;
    return `${agencyId}-${code}-${padSequence(sequences[code])}`;
  };

  const todayStart = indiaDayStart(indiaDate(now)).getTime();
  const opened = new Date(todayStart - (DEMO_DAYS + 5) * DAY_MS);
  const started = { agency: agencyId, createdAt: opened, updatedAt: opened };

  const data: DemoData = {
    agency: {
      _id: agencyId,
      name: agencyName,
      owner: '',
      config: {
        cylinderTypes: Object.keys(PRICES),
        defaultCylinderPrices: PRICES,
        defaultUdharLimit: 2000,
        lowStockThreshold: 10,
      },
      createdAt: opened,
      updatedAt: opened,
    },
    users: [],
    warehouses: [],
    orders: [],
    orderEvents: [],
    cylinderTransactions: [],
    factoryMovements: [],
    factoryStock: { _id: agencyId, agency: agencyId, quantities: {} },
    ledgerEntries: [],
    handovers: [],
    businessDays: [],
    expenses: [],
    counters: [],
  };

  // ------------------------------------------------------------- people

  const person = (name: string, login: string, role: Role, more: Record<string, unknown> = {}): Doc => {
    const user = {
      _id: nextId(ENTITY_CODES.USER),
      ...started,
      name,
      email: `${login}@${emailDomain}`,
      role,
      udharBalanceCache: 0,
      filledInventory: {},
      emptyInventory: {},
      ...more,
    };
    data.users.push(user);
    return user;
  };

  const owner = person('Asha Kulkarni', 'owner', Role.ADMIN);
  data.agency.owner = owner._id;

  data.warehouses = ['Main Godown', 'Highway Godown'].map((name, i) => ({
    _id: nextId(ENTITY_CODES.WAREHOUSE),
    ...started,
    name,
    address: i === 0 ? 'Plot 12, Station Road' : 'Survey 48, Highway Bypass',
    isDefault: i === 0,
    filledStock: Object.fromEntries(Object.keys(PRICES).map((type) => [type, 0])),
    emptyStock: Object.fromEntries(Object.keys(PRICES).map((type) => [type, 0])),
  }));

  const point = () => ({
    lat: Number((18.5 + random() * 0.08).toFixed(5)),
    lng: Number((73.8 + random() * 0.08).toFixed(5)),
  });
  const agents = AGENT_NAMES.map((name, i) => {
    const user = person(name, `agent${i + 1}`, Role.DELIVERY_AGENT, { phone, isAvailable: true });
    return { user, warehouse: data.warehouses[i < 2 ? 0 : 1], cash: 0 };
  });

  const customers = [...HOME_NAMES, ...BUSINESS_NAMES].map((name, i) => {
    const isBusiness = i >= HOME_NAMES.length;
    const areaIndex = i % AREAS.length;
    const type = isBusiness ? '19' : i % 15 === 14 ? '5' : '14.2';
    const usual = isBusiness ? between(2, 4) : 1;
    const gap = isBusiness ? between(5, 11) : between(22, 38);
    const lapsedFrom =
      i >= HOME_NAMES.length + BUSINESS_NAMES.length - LAPSED ? DEMO_DAYS - gap - between(4, 9) : null;
    const user = person(name, `customer${i + 1}`, Role.CONSUMER, {
      phone,
      address: `${between(1, 90)}, ${AREAS[areaIndex]}`,
      area: AREAS[areaIndex],
      location: point(),
      locale: i % 4 === 1 ? 'hi' : 'en',
      udharLimit: isBusiness ? 25000 : 2000,
      cylinderPrices: isBusiness && i % 3 === 0 ? { '19': 1750 } : {},
      // What they held when the agency began using the app.
      emptyInventory: { [type]: usual },
    });
    return {
      user,
      isBusiness,
      type,
      usual,
      gap,
      lapsedFrom,
      agent: agents[areaIndex >> 1],
      due: between(0, gap),
    };
  });
  type Customer = (typeof customers)[number];

  // ------------------------------------------------------------- writing

  const event = (
    order: Doc,
    type: OrderEventType,
    at: Date,
    actor: string,
    more: Record<string, unknown> = {},
  ) => {
    order.updatedAt = at;
    data.orderEvents.push({
      _id: nextId(ENTITY_CODES.ORDER_EVENT),
      agency: agencyId,
      order: order._id,
      type,
      actor,
      createdAt: at,
      ...more,
    });
  };

  const move = (
    warehouse: Doc,
    type: FactoryMovementType,
    at: Date,
    by: string,
    change: { filled?: Quantity; empty?: Quantity },
    more: Record<string, unknown> = {},
  ) => {
    add(warehouse.filledStock, change.filled ?? {});
    add(warehouse.emptyStock, change.empty ?? {});
    warehouse.updatedAt = at;
    const atFactory: Quantity = data.factoryStock.quantities;
    let factoryChange: Quantity = {};
    if (type === FactoryMovementType.EMPTY_OUT) factoryChange = negated(change.empty ?? {});
    if (type === FactoryMovementType.FILLED_IN) {
      factoryChange = Object.fromEntries(
        Object.entries(change.filled ?? {}).map(([size, qty]) => [
          size,
          -Math.min(qty, atFactory[size] ?? 0),
        ]),
      );
    }
    add(atFactory, factoryChange);
    data.factoryMovements.push({
      _id: nextId(ENTITY_CODES.FACTORY_MOVEMENT),
      agency: agencyId,
      warehouse: warehouse._id,
      type,
      filledChange: change.filled ?? {},
      emptyChange: change.empty ?? {},
      factoryChange,
      recordedBy: by,
      orderedAt: at,
      ...more,
    });
  };

  const charge = (
    customer: Customer,
    type: LedgerEntryType,
    amount: number,
    at: Date,
    by: string,
    more: Record<string, unknown> = {},
  ) => {
    customer.user.udharBalanceCache += amount;
    data.ledgerEntries.push({
      _id: nextId(ENTITY_CODES.LEDGER_ENTRY),
      agency: agencyId,
      customer: customer.user._id,
      type,
      amount,
      createdBy: by,
      balanceAfter: customer.user.udharBalanceCache,
      createdAt: at,
      ...more,
    });
  };

  const choosePayment = (customer: Customer, amount: number): PaymentMethod => {
    const { udharBalanceCache, udharLimit } = customer.user;
    const pick = random();
    if (pick < (customer.isBusiness ? 0.45 : 0.12) && udharBalanceCache + amount <= udharLimit) {
      return PaymentMethod.CREDIT;
    }
    return pick < 0.62 ? PaymentMethod.UPI : PaymentMethod.CASH;
  };

  /** Takes one order as far as `until`. `at` gives a time within the working day, from 0 to 1. */
  const playOrder = (customer: Customer, until: OrderStatus, at: (part: number) => Date) => {
    const { user, agent, type } = customer;
    const qty = customer.isBusiness ? Math.max(1, customer.usual + between(-1, 1)) : customer.usual;
    const quantity = { [type]: qty };
    const price = user.cylinderPrices[type] ?? PRICES[type];
    const total = price * qty;
    const placedAt = at(random() * 0.15);
    const isOpen = ![OrderStatus.DELIVERED, OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(until);
    const order: Doc = {
      _id: nextId(ENTITY_CODES.ORDER),
      agency: agencyId,
      consumer: user._id,
      deliveryAgent: null,
      sourceWarehouse: agent.warehouse._id,
      area: user.area,
      quantity: { ...quantity },
      originQuantity: { ...quantity },
      unitPrices: { [type]: price },
      totalAmount: total,
      amountCollected: 0,
      amountRemaining: total,
      paymentHistory: [],
      status: until,
      paymentStatus: PaymentStatus.UNPAID,
      deliveryOtp: isOpen ? String(between(1000, 9999)) : null,
      createdAt: placedAt,
      updatedAt: placedAt,
    };
    data.orders.push(order);
    event(order, OrderEventType.CREATED, placedAt, user._id, { note: 'Order placed' });
    if (until === OrderStatus.CANCELLED) {
      event(order, OrderEventType.CANCELLED, at(0.18), owner._id, { note: 'Customer will order later' });
      return;
    }
    if (until === OrderStatus.PENDING) return;

    order.deliveryAgent = agent.user._id;
    event(order, OrderEventType.ASSIGNED, at(0.18), owner._id, { note: `Assigned to ${agent.user.name}` });
    if (until === OrderStatus.ASSIGNED) return;

    const pickedAt = at(0.25 + random() * 0.03);
    move(
      agent.warehouse,
      FactoryMovementType.ORDER_DISPATCH,
      pickedAt,
      agent.user._id,
      { filled: negated(quantity) },
      {
        relatedOrder: order._id,
        relatedAgent: agent.user._id,
      },
    );
    add(agent.user.filledInventory, quantity);
    event(order, OrderEventType.PICKED_UP, pickedAt, agent.user._id);
    if (until === OrderStatus.PICKED_UP) return;

    const deliveredPart = 0.35 + random() * 0.45;
    event(order, OrderEventType.IN_TRANSIT, at(deliveredPart - 0.04), agent.user._id);
    if (until === OrderStatus.IN_TRANSIT) return;

    const deliveredAt = at(deliveredPart);
    // Now and then nobody has the empty ready, so it waits for the next visit.
    const collected = chance(0.08) ? 0 : user.emptyInventory[type];
    const empties: Quantity = collected > 0 ? { [type]: collected } : {};
    add(agent.user.filledInventory, quantity, -1);
    add(user.emptyInventory, quantity);
    add(user.emptyInventory, empties, -1);
    add(agent.user.emptyInventory, empties);
    order.quantity = { [type]: 0 };
    const hand = (kind: CylinderMovementType, from: string, to: string, cylinders: Quantity) =>
      data.cylinderTransactions.push({
        _id: nextId(ENTITY_CODES.CYLINDER_TRANSACTION),
        agency: agencyId,
        order: order._id,
        type: kind,
        from,
        to,
        cylinders,
        createdAt: deliveredAt,
      });
    hand(CylinderMovementType.DROP, agent.user._id, user._id, quantity);
    if (collected > 0) hand(CylinderMovementType.PICKUP, user._id, agent.user._id, empties);

    const method = choosePayment(customer, total);
    order.paymentHistory.push({
      amount: total,
      method,
      collectedAt: deliveredAt,
      collectedBy: agent.user._id,
      handover: null,
    });
    Object.assign(order, { amountCollected: total, amountRemaining: 0, paymentStatus: PaymentStatus.PAID });
    if (method === PaymentMethod.CASH) agent.cash += total;
    if (method === PaymentMethod.CREDIT) {
      charge(customer, LedgerEntryType.ORDER_CREDIT_CHARGE, total, deliveredAt, agent.user._id, {
        relatedOrder: order._id,
      });
    }
    event(order, OrderEventType.DELIVERED, deliveredAt, agent.user._id, {
      metadata: { deliveredQuantity: quantity, collectedEmpties: empties },
    });
    event(order, OrderEventType.PAYMENT_RECORDED, deliveredAt, agent.user._id, {
      note: `${method} — ${total}`,
      metadata: { method, amount: total },
    });
    if (until === OrderStatus.DELIVERED) return;

    if (chance(0.6)) {
      order.customerVerifiedAt = at(deliveredPart + 0.02);
      event(order, OrderEventType.CUSTOMER_VERIFIED, order.customerVerifiedAt, user._id);
      if (chance(0.5)) {
        const stars = chance(0.7) ? 5 : chance(0.7) ? 4 : 3;
        const note = stars === 3 ? 'Came late' : chance(0.3) ? 'Quick and polite' : null;
        order.rating = { stars, note, ratedAt: order.customerVerifiedAt };
      }
    }
    order.adminVerifiedAt = at(0.86);
    order.isDone = true;
    event(order, OrderEventType.ADMIN_VERIFIED, order.adminVerifiedAt, owner._id);
  };

  /** The evening count: cash to the owner, empties to the godown, and the day is closed. */
  const closeDay = (date: string, dayOrders: Doc[], at: (part: number) => Date) => {
    let handovers = 0;
    let expected = 0;
    let counted = 0;
    for (const agent of agents) {
      const empties = Object.fromEntries(
        Object.entries(agent.user.emptyInventory as Quantity).filter(([, qty]) => qty > 0),
      );
      if (agent.cash === 0 && count(empties) === 0) continue;
      const settledAt = at(0.92);
      // Rarely, a note is missing. The reason is written down.
      const short = agent.cash >= 1000 && chance(0.03) ? 50 : 0;
      const handover: Doc = {
        _id: nextId(ENTITY_CODES.AGENT_HANDOVER),
        agency: agencyId,
        agent: agent.user._id,
        status: HandoverStatus.SETTLED,
        date,
        expectedCash: agent.cash,
        countedNotes: toNotes(agent.cash - short),
        countedCash: agent.cash - short,
        reason: short ? 'One ₹50 note short, agent will bring it' : null,
        empties,
        warehouse: count(empties) > 0 ? agent.warehouse._id : null,
        settledBy: owner._id,
        settledAt,
        createdAt: settledAt,
        updatedAt: settledAt,
      };
      data.handovers.push(handover);
      for (const order of dayOrders) {
        for (const payment of order.paymentHistory) {
          if (payment.method === PaymentMethod.CASH && payment.collectedBy === agent.user._id) {
            payment.handover = handover._id;
          }
        }
      }
      if (count(empties) > 0) {
        move(
          agent.warehouse,
          FactoryMovementType.AGENT_EMPTY_RETURN,
          settledAt,
          owner._id,
          { empty: empties },
          {
            relatedAgent: agent.user._id,
          },
        );
        add(agent.user.emptyInventory, empties, -1);
      }
      handovers += 1;
      expected += agent.cash;
      counted += agent.cash - short;
      agent.cash = 0;
    }
    const closedAt = at(0.97);
    data.businessDays.push({
      _id: `${agencyId}-${date}`,
      agency: agencyId,
      date,
      handovers,
      expectedCash: expected,
      countedCash: counted,
      closedBy: owner._id,
      closedAt,
      createdAt: closedAt,
      updatedAt: closedAt,
    });
  };

  const pickToday = (ordering: Customer[]): Customer[] => {
    const byDue = [...ordering].sort((a, b) => a.due - b.due);
    const first = byDue.filter((customer) => customer.agent === agents[0]).slice(0, FOR_FIRST_AGENT);
    const rest = byDue.filter((customer) => !first.includes(customer));
    return [...first, ...rest].slice(0, ORDERS_TODAY);
  };

  const spend = (
    category: ExpenseCategory,
    amount: number,
    date: string,
    at: Date,
    note: string | null = null,
  ) =>
    data.expenses.push({
      _id: nextId(ENTITY_CODES.EXPENSE),
      agency: agencyId,
      date,
      category,
      amount,
      note,
      createdBy: owner._id,
      createdAt: at,
    });

  // ------------------------------------------------------------- the days

  let paidMonth = '';
  for (let day = 0; day <= DEMO_DAYS; day++) {
    const isToday = day === DEMO_DAYS;
    const dayStart = todayStart - (DEMO_DAYS - day) * DAY_MS;
    const date = indiaDate(new Date(dayStart));
    // Closed on Sundays, except that a demo always needs a "today".
    if (!isToday && new Date(`${date}T00:00:00Z`).getUTCDay() === 0) continue;

    // 8 in the morning to 8 at night. Today: the last hours up to now.
    const opens = isToday
      ? Math.max(dayStart, now.getTime() - 6 * 60 * 60 * 1000)
      : dayStart + 8 * 60 * 60 * 1000;
    const closes = isToday ? now.getTime() : dayStart + 20 * 60 * 60 * 1000;
    const at = (part: number) => new Date(Math.round(opens + (closes - opens) * part));

    let refillCost = 0;
    for (const warehouse of data.warehouses) {
      const isLow = Object.entries(FULL_STOCK).some(
        ([type, full]) => warehouse.filledStock[type] < full * 0.55,
      );
      if (!isLow) continue;
      const empties: Quantity = { ...warehouse.emptyStock };
      if (count(empties) > 0)
        move(warehouse, FactoryMovementType.EMPTY_OUT, at(0), owner._id, { empty: negated(empties) });
      const load = Object.fromEntries(
        Object.entries(FULL_STOCK).map(([type, full]) => [type, full - warehouse.filledStock[type]]),
      );
      // The very first load is new cylinders.
      const loadType = day === 0 ? FactoryMovementType.PURCHASED : FactoryMovementType.FILLED_IN;
      move(warehouse, loadType, at(0), owner._id, { filled: load });
      refillCost += Object.entries(load).reduce((sum, [type, qty]) => sum + qty * COSTS[type], 0);
    }

    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (refillCost > 0) spend(ExpenseCategory.CYLINDERS, refillCost, date, at(0));
    if (weekday === 1 || weekday === 4)
      spend(ExpenseCategory.FUEL, between(8, 14) * 100, date, at(0.1), 'Diesel');
    // On the 5th, or the next working day.
    if (Number(date.slice(8)) >= 5 && paidMonth !== date.slice(0, 7)) {
      paidMonth = date.slice(0, 7);
      spend(ExpenseCategory.SALARY, 32000, date, at(0.2), '4 delivery agents');
      spend(ExpenseCategory.RENT, 8000, date, at(0.2), 'Two godowns');
    }

    const isOrdering = (customer: Customer) => customer.lapsedFrom === null || day < customer.lapsedFrom;
    const ordering = customers.filter(isOrdering);
    const today = isToday ? pickToday(ordering) : ordering.filter((customer) => customer.due <= day);
    const firstOrder = data.orders.length;
    today.forEach((customer, i) => {
      const isCancelled = !isToday && chance(0.02);
      const until = isToday ? (TODAY[i] ?? OrderStatus.COMPLETED) : OrderStatus.COMPLETED;
      playOrder(customer, isCancelled ? OrderStatus.CANCELLED : until, at);
      customer.due = day + (isCancelled ? 2 : Math.max(1, customer.gap + between(-1, 1)));
    });

    for (const customer of customers) {
      const balance = customer.user.udharBalanceCache;
      if (balance <= 0 || today.includes(customer) || !chance(customer.isBusiness ? 0.09 : 0.03)) continue;
      const amount = customer.isBusiness
        ? Math.max(100, Math.round((balance * between(5, 10)) / 1000) * 100)
        : balance;
      charge(customer, LedgerEntryType.PAYMENT_RECEIVED, -Math.min(amount, balance), at(0.5), owner._id, {
        note: chance(0.5) ? 'Paid by UPI' : 'Paid in cash at the office',
      });
    }

    if (!isToday) closeDay(date, data.orders.slice(firstOrder), at);
  }

  data.counters = Object.entries(sequences).map(([code, seq]) => ({ _id: `${agencyId}:${code}`, seq }));
  return data;
}
