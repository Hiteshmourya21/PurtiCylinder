import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { PaginatedResult, Role, User } from "@/types";

export interface UserListFilters {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export function useUsersListApi(
  role: Extract<Role, "consumer" | "delivery_agent">,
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
  role: "consumer" | "delivery_agent";
  phone?: string;
  address?: string;
  // Free-text area/zone — only meaningful for role: "consumer", ignored
  // server-side for a delivery agent, same as address.
  area?: string;
  // Consumer's delivery destination — only meaningful for role: "consumer",
  // ignored server-side for a delivery agent (they use currentLocation).
  location?: { lat: number; lng: number };
}

export function useCreateUserApi(role: "consumer" | "delivery_agent") {
  return useApiMutation<User, CreateUserPayload>({
    method: "POST",
    url: API_URLS.users.create(),
    invalidateKeys: [["users", role]],
  });
}

interface UpdateUserPayload {
  id: string;
  name?: string;
  phone?: string;
  address?: string;
  cylinderPrices?: Record<string, number>;
  udharLimit?: number;
  isActive?: boolean;
  location?: { lat: number; lng: number };
}

export function useUpdateUserApi(role: "consumer" | "delivery_agent") {
  return useApiMutation<User, UpdateUserPayload>({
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
