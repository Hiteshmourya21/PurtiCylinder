import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useDeliverySelfApi() {
  return useApiQuery<User>(["delivery", "me"], API_URLS.users.me());
}

interface UpdateSelfPayload {
  name?: string;
  phone?: string;
  address?: string;
  locale?: "en" | "hi";
}

export function useDeliveryUpdateSelfApi() {
  return useApiMutation<User, UpdateSelfPayload>({
    method: "PATCH",
    url: API_URLS.users.me(),
    invalidateKeys: [["delivery", "me"]],
  });
}
