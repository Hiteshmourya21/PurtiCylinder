import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration } from "@/types";

export function useUserAgencyConfigurationApi() {
  return useApiQuery<AgencyConfiguration>(["user", "agency-configuration"], API_URLS.agency.configuration());
}
