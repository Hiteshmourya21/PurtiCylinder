import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { PlatformDeletionRequest } from "@/types";

const KEY = ["platform", "account-deletions"];

export function useAccountDeletionsApi() {
  return useApiQuery<PlatformDeletionRequest[]>(KEY, API_URLS.accountDeletion.platformList());
}

export function useCompleteDeletionApi(requestId: string) {
  return useApiMutation<{ erased: number }>({
    method: "POST",
    url: API_URLS.accountDeletion.platformComplete(requestId),
    invalidateKeys: [KEY, ["platform", "agencies"]],
  });
}
