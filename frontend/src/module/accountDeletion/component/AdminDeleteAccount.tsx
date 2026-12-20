"use client";

import { useAdminSignOut } from "@/hooks/utilities/useSignOut";
import {
  useAccountDeletionApi,
  useCancelDeletionApi,
  useDeleteAccountApi,
} from "@/hooks/api/accountDeletion/useAccountDeletionApi";
import { DeleteAccountCard } from "./DeleteAccountCard";

export function AdminDeleteAccount() {
  const signOut = useAdminSignOut();
  const { data, isError } = useAccountDeletionApi();
  const deleteAccount = useDeleteAccountApi();
  const cancel = useCancelDeletionApi();

  return (
    <DeleteAccountCard
      state={data}
      isError={isError}
      isPending={deleteAccount.isPending || cancel.isPending}
      onDelete={deleteAccount.mutate}
      onCancel={() => cancel.mutate()}
      onDeleted={() => signOut({ isDeleted: true })}
    />
  );
}
