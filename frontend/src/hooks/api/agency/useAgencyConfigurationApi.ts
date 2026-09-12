import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration } from "@/types";

export function useAgencyConfigurationApi() {
  return useApiQuery<AgencyConfiguration>(["admin", "agency-configuration"], API_URLS.agency.configuration());
}
