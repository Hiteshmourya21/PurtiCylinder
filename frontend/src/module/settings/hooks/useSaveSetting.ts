import { useQueryClient } from "@tanstack/react-query";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import type { AgencyConfiguration } from "@/types";

export type SettingPatch = Partial<AgencyConfiguration["businessConfig"]>;

/**
 * Saves one setting as soon as it changes. `pending` is what is being saved:
 * show it meanwhile, and the old value comes back by itself if saving fails.
 */
export function useSaveSetting() {
  const queryClient = useQueryClient();
  const update = useUpdateAgencyConfigApi();

  function save(patch: SettingPatch, onSaved?: () => void) {
    update.mutate(patch, {
      onSuccess: () => {
        // Until the fresh copy arrives, so a switch doesn't jump back for a moment.
        queryClient.setQueryData<AgencyConfiguration>(
          ["admin", "agency-configuration"],
          (old) => old && { ...old, businessConfig: { ...old.businessConfig, ...patch } },
        );
        onSaved?.();
      },
    });
  }
  return { save, isSaving: update.isPending, pending: update.isPending ? update.variables : undefined };
}
