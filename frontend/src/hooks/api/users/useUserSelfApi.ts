import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useUserSelfApi() {
  return useApiQuery<User>(["user", "me"], API_URLS.users.me());
}

interface UpdateSelfPayload {
  name?: string;
  phone?: string;
  address?: string;
  locale?: "en" | "hi";
  location?: { lat: number; lng: number };
}

export function useUserUpdateSelfApi() {
  return useApiMutation<User, UpdateSelfPayload>({
    method: "PATCH",
    url: API_URLS.users.me(),
    invalidateKeys: [["user", "me"]],
  });
}
