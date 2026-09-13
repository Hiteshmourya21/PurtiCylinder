import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { ResolvedTheme } from "@/constant/theme";

export function useDeliveryThemeApi(enabled: boolean) {
  return useApiQuery<ResolvedTheme>(["delivery", "theme"], API_URLS.theme.get(), { enabled });
}
