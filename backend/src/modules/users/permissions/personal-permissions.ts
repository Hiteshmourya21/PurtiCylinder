import { Role } from '../../../common/enums/role.enum';

export type PermissionMode = 'off' | 'approval' | 'allowed';

/** What the owner allows. Set for everyone in Settings, and for one person on their profile. */
export interface Permissions {
  agentsCanTakeOrders: boolean;
  agentCompleteMode: PermissionMode;
  pickupWithoutPhoneMode: PermissionMode;
  extraLoadMode: PermissionMode;
  agentsCanSellExtra: boolean;
  agentsCanLoadSpare: boolean;
  agentsCanCollectUdhar: boolean;
  customersCanCancel: boolean;
}

/** One person's own rules. A missing or null one follows Settings. */
export type PermissionOverrides = { [K in keyof Permissions]?: Permissions[K] | null };

const DEFAULTS: Permissions = {
  agentsCanTakeOrders: false,
  agentCompleteMode: 'off',
  pickupWithoutPhoneMode: 'approval',
  extraLoadMode: 'off',
  agentsCanSellExtra: false,
  agentsCanLoadSpare: false,
  agentsCanCollectUdhar: true,
  customersCanCancel: true,
};

export const PERMISSIONS_BY_ROLE: Partial<Record<Role, (keyof Permissions)[]>> = {
  [Role.DELIVERY_AGENT]: [
    'agentsCanTakeOrders',
    'agentCompleteMode',
    'pickupWithoutPhoneMode',
    'extraLoadMode',
    'agentsCanSellExtra',
    'agentsCanLoadSpare',
    'agentsCanCollectUdhar',
  ],
  [Role.CONSUMER]: ['customersCanCancel'],
};

/** The only place that decides what a person may do: their own rule, else Settings, else the default. */
export function resolvePermissions(
  config: Partial<Permissions> | null | undefined,
  person: { permissionOverrides?: PermissionOverrides | null } | null | undefined,
): Permissions {
  const own = person?.permissionOverrides;
  const pick = <K extends keyof Permissions>(key: K): Permissions[K] =>
    (own?.[key] ?? config?.[key] ?? DEFAULTS[key]) as Permissions[K];
  return {
    agentsCanTakeOrders: pick('agentsCanTakeOrders'),
    agentCompleteMode: pick('agentCompleteMode'),
    pickupWithoutPhoneMode: pick('pickupWithoutPhoneMode'),
    extraLoadMode: pick('extraLoadMode'),
    agentsCanSellExtra: pick('agentsCanSellExtra'),
    agentsCanLoadSpare: pick('agentsCanLoadSpare'),
    agentsCanCollectUdhar: pick('agentsCanCollectUdhar'),
    customersCanCancel: pick('customersCanCancel'),
  };
}
