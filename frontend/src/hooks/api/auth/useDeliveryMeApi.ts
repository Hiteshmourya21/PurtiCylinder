import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useDeliveryMeApi(enabled: boolean) {
  return useApiQuery<User>(["delivery", "me"], API_URLS.auth.me(), { enabled });
}
