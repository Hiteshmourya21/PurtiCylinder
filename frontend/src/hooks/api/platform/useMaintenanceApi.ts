import { useQueryClient } from "@tanstack/react-query";
import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { MaintenanceDue } from "@/types";

const KEY = ["platform", "maintenance-due"];
const CHANGED = [KEY, ["platform", "agencies"]];

export function useMaintenanceDueApi() {
  return useApiQuery<MaintenanceDue[]>(KEY, API_URLS.platformAgencies.maintenanceDue());
}

// `dueAt` is the date on screen. The backend refuses if it has moved since, so
// two people pressing this can't push the date on by two years.
export function useMarkMaintenancePaidApi() {
  const queryClient = useQueryClient();
  return useApiMutation<unknown, { agencyId: string; dueAt: string }>(
    {
      method: "POST",
      url: (variables) => API_URLS.platformAgencies.maintenancePaid(variables.agencyId),
      body: ({ agencyId: _agencyId, ...rest }) => rest,
      invalidateKeys: CHANGED,
    },
    // Refused usually means the date is out of date, so show the new one.
    { onError: () => CHANGED.forEach((queryKey) => queryClient.invalidateQueries({ queryKey })) },
  );
}

export function useSetMaintenanceDateApi() {
  return useApiMutation<unknown, { agencyId: string; dueAt: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.platformAgencies.setMaintenanceDate(variables.agencyId),
    body: ({ agencyId: _agencyId, ...rest }) => rest,
    invalidateKeys: CHANGED,
  });
}
