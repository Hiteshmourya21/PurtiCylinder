import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { Role, User } from "@/types";

export function useUsersListApi(role: Extract<Role, "consumer" | "delivery_agent">) {
  return useApiQuery<User[]>(["admin", "users", role], `${API_URLS.users.list()}?role=${role}`);
}

export function useUserDetailApi(id: string | undefined) {
  return useApiQuery<User>(["admin", "users", "detail", id], API_URLS.users.detail(id ?? ""), {
    enabled: !!id,
  });
}

interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: "consumer" | "delivery_agent";
  phone?: string;
  address?: string;
}

export function useCreateUserApi(role: "consumer" | "delivery_agent") {
  return useApiMutation<User, CreateUserPayload>({
    method: "POST",
    url: API_URLS.users.create(),
    invalidateKeys: [["admin", "users", role]],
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
}

export function useUpdateUserApi(role: "consumer" | "delivery_agent") {
  return useApiMutation<User, UpdateUserPayload>({
    method: "PATCH",
    url: (variables) => API_URLS.users.detail(variables.id),
    // `id` is only for the URL — the backend's UpdateUserDto whitelist would
    // 400 on an unrecognized `id` field in the body.
    body: ({ id: _id, ...rest }) => rest,
    invalidateKeys: [["admin", "users", role]],
  });
}
