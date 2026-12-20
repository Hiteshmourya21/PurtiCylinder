"use client";

import { useUserSignOut } from "@/hooks/utilities/useSignOut";
import {
  useUserAccountDeletionApi,
  useUserCancelDeletionApi,
  useUserDeleteAccountApi,
} from "@/hooks/api/accountDeletion/useUserAccountDeletionApi";
import { DeleteAccountCard } from "./DeleteAccountCard";

export function UserDeleteAccount() {
  const signOut = useUserSignOut();
  const { data, isError } = useUserAccountDeletionApi();
  const deleteAccount = useUserDeleteAccountApi();
  const cancel = useUserCancelDeletionApi();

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
