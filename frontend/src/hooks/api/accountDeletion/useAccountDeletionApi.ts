import { useQueryClient } from "@tanstack/react-query";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { DeletionState } from "@/types";

const KEY = ["admin", "account-deletion"];

export function useAccountDeletionApi() {
  // Always fresh on opening: settling an order or udhar changes the answer.
  return useApiQuery<DeletionState>(KEY, API_URLS.accountDeletion.mine(), { staleTime: 0 });
}

export function useDeleteAccountApi() {
  const queryClient = useQueryClient();
  return useApiMutation<DeletionState, { password: string }>(
    { method: "POST", url: API_URLS.accountDeletion.mine() },
    // Written straight in: once deleted, a refetch would only be refused.
    { onSuccess: (state) => queryClient.setQueryData(KEY, state) },
  );
}

export function useCancelDeletionApi() {
  return useApiMutation<DeletionState>({
    method: "DELETE",
    url: API_URLS.accountDeletion.mine(),
    invalidateKeys: [KEY],
  });
}

/** Someone else's account, for the owner. Managers may not call this. */
export function usePersonDeletionApi(userId: string, enabled: boolean) {
  return useApiQuery<DeletionState>(["users", "deletion", userId], API_URLS.accountDeletion.user(userId), { enabled });
}

export function useDeletePersonApi(userId: string) {
  return useApiMutation<DeletionState, { force: boolean }>({
    method: "POST",
    url: API_URLS.accountDeletion.user(userId),
    invalidateKeys: [["users"], ["admin"]],
  });
}
