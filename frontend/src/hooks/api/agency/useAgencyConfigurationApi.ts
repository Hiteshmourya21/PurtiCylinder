import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration } from "@/types";

export function useAgencyConfigurationApi() {
  return useApiQuery<AgencyConfiguration>(["admin", "agency-configuration"], API_URLS.agency.configuration());
}

export function useUpdateAgencyConfigApi() {
  return useApiMutation<AgencyConfiguration["businessConfig"], Partial<AgencyConfiguration["businessConfig"]>>({
    method: "PATCH",
    url: API_URLS.agency.updateConfig(),
    invalidateKeys: [["admin", "agency-configuration"]],
  });
}
