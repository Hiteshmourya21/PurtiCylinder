import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useUserMeApi(enabled: boolean) {
  return useApiQuery<User>(["user", "me"], API_URLS.auth.me(), { enabled });
}
