import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { ResolvedTheme } from "@/constant/theme";

export function useUserThemeApi(enabled: boolean) {
  return useApiQuery<ResolvedTheme>(["user", "theme"], API_URLS.theme.get(), { enabled });
}
