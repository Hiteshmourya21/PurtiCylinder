import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { AgentHandover, MyDayClose, NoteCount } from "@/types";

const KEY = ["delivery", "day-close"];

export function useMyDayCloseApi() {
  // Always fresh on opening: every delivery changes the amount.
  return useApiQuery<MyDayClose>(KEY, API_URLS.dayClose.mine(), { staleTime: 0 });
}

export function useSubmitHandoverApi() {
  return useApiMutation<AgentHandover, { notes: NoteCount }>({
    method: "POST",
    url: API_URLS.dayClose.mine(),
    invalidateKeys: [KEY],
  });
}
