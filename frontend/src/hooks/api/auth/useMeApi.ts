import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useMeApi(enabled: boolean) {
  return useApiQuery<User>(["admin", "me"], API_URLS.auth.me(), { enabled });
}
