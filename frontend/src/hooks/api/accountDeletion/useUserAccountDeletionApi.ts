import { useQueryClient } from "@tanstack/react-query";
import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { DeletionState } from "@/types";

const KEY = ["user", "account-deletion"];

export function useUserAccountDeletionApi() {
  // Always fresh on opening: settling an order or udhar changes the answer.
  return useApiQuery<DeletionState>(KEY, API_URLS.accountDeletion.mine(), { staleTime: 0 });
}

export function useUserDeleteAccountApi() {
  const queryClient = useQueryClient();
  return useApiMutation<DeletionState, { password: string }>(
    { method: "POST", url: API_URLS.accountDeletion.mine() },
    // Written straight in: once deleted, a refetch would only be refused.
    { onSuccess: (state) => queryClient.setQueryData(KEY, state) },
  );
}

export function useUserCancelDeletionApi() {
  return useApiMutation<DeletionState>({
    method: "DELETE",
    url: API_URLS.accountDeletion.mine(),
    invalidateKeys: [KEY],
  });
}
