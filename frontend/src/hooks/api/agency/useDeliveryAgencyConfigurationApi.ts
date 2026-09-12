import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration } from "@/types";

export function useDeliveryAgencyConfigurationApi() {
  return useApiQuery<AgencyConfiguration>(["delivery", "agency-configuration"], API_URLS.agency.configuration());
}
