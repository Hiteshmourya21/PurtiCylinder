import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { ManagerPermissions, PaginatedResult, PermissionOverrides, PendingManagerActionResult, Role, User } from "@/types";

export interface UserListFilters {
  search?: string;
  isActive?: boolean;
  // Only people with an udhar balance, highest first.
  owesUdhar?: boolean;
  page?: number;
  limit?: number;
}

export function useUsersListApi(
  role: Extract<Role, "consumer" | "delivery_agent" | "manager">,
  filters: UserListFilters = {},
  options?: { refetchInterval?: number },
) {
  const query = buildQuery({ role, ...filters });
  return useApiQuery<PaginatedResult<User>>(
    ["users", role, JSON.stringify(filters)],
    `${API_URLS.users.list()}${query}`,
    options,
  );
}

/** For CustomerPicker, in the owner's portal. */
export function useCustomerSearch(filters: { search?: string; limit: number }) {
  return useUsersListApi("consumer", filters);
}

export function useUserDetailApi(id: string | undefined, options?: { refetchInterval?: number }) {
  return useApiQuery<User>(["users", "detail", id], API_URLS.users.detail(id ?? ""), {
    enabled: !!id,
    ...options,
  });
}

export function useMeApiSelf() {
  return useApiQuery<User>(["users", "me"], API_URLS.users.me());
}

interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: "consumer" | "delivery_agent" | "manager";
  phone?: string;
  address?: string;
  // Free-text area/zone — only meaningful for role: "consumer", ignored
  // server-side for a delivery agent, same as address.
  area?: string;
  // Consumer's delivery destination — only meaningful for role: "consumer",
  // ignored server-side for a delivery agent (they use currentLocation).
  location?: { lat: number; lng: number };
  // Consumer-only.
  locationLocked?: boolean;
  // Manager role only.
  warehouseId?: string;
  managerPermissions?: ManagerPermissions;
}

export function useCreateUserApi(role: "consumer" | "delivery_agent" | "manager") {
  return useApiMutation<User, CreateUserPayload>({
    method: "POST",
    url: API_URLS.users.create(),
    invalidateKeys: [["users", role]],
  });
}

export function useSetCustomerPasswordApi() {
  return useApiMutation<{ success: true }, { id: string; password: string }>({
    method: "PUT",
    url: ({ id }) => API_URLS.users.password(id),
    body: ({ password }) => ({ password }),
  });
}

/** One person's own rules. Null follows Settings again. */
export function useSetPermissionsApi() {
  return useApiMutation<User, { id: string; changes: PermissionOverrides }>({
    method: "PATCH",
    url: ({ id }) => API_URLS.users.permissions(id),
    body: ({ changes }) => changes,
    invalidateKeys: [["users"]],
  });
}

interface UpdateUserPayload {
  id: string;
  name?: string;
  phone?: string;
  address?: string;
  area?: string;
  cylinderPrices?: Record<string, number>;
  udharLimit?: number;
  isActive?: boolean;
  location?: { lat: number; lng: number };
  locationLocked?: boolean;
  warehouseId?: string;
  managerPermissions?: ManagerPermissions;
}

// A manager whose editProfile/updateCustomerLocation grant has 2-step
// verification on gets PendingManagerActionResult back instead of the
// updated User — see isPendingManagerAction in utils/format.ts.
export function useUpdateUserApi(role: "consumer" | "delivery_agent" | "manager") {
  return useApiMutation<User | PendingManagerActionResult, UpdateUserPayload>({
    method: "PATCH",
    url: (variables) => API_URLS.users.detail(variables.id),
    // `id` is only for the URL — the backend's UpdateUserDto whitelist would
    // 400 on an unrecognized `id` field in the body.
    body: ({ id: _id, ...rest }) => rest,
    invalidateKeys: [["users", role], ["users", "detail"]],
  });
}

interface UpdateSelfPayload {
  name?: string;
  phone?: string;
  address?: string;
  locale?: "en" | "hi";
  location?: { lat: number; lng: number };
}

export function useUpdateSelfApi() {
  return useApiMutation<User, UpdateSelfPayload>({
    method: "PATCH",
    url: API_URLS.users.me(),
    invalidateKeys: [["users", "me"]],
  });
}
