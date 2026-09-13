import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useUtilityMeApi(enabled: boolean) {
  return useApiQuery<User>(["utility", "me"], API_URLS.auth.me(), { enabled });
}
