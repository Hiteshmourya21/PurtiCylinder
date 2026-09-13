import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { ResolvedTheme } from "@/constant/theme";

export function useThemeApi(enabled: boolean) {
  return useApiQuery<ResolvedTheme>(["admin", "theme"], API_URLS.theme.get(), { enabled });
}

export function useUpdateThemeApi() {
  return useApiMutation<ResolvedTheme, { light?: Record<string, string>; dark?: Record<string, string> }>({
    method: "PATCH",
    url: API_URLS.theme.update(),
    invalidateKeys: [["admin", "theme"]],
  });
}
