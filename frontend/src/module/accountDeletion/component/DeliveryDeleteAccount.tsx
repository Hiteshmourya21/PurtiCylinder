"use client";

import { useDeliverySignOut } from "@/hooks/utilities/useSignOut";
import {
  useDeliveryAccountDeletionApi,
  useDeliveryCancelDeletionApi,
  useDeliveryDeleteAccountApi,
} from "@/hooks/api/accountDeletion/useDeliveryAccountDeletionApi";
import { DeleteAccountCard } from "./DeleteAccountCard";

export function DeliveryDeleteAccount() {
  const signOut = useDeliverySignOut();
  const { data, isError } = useDeliveryAccountDeletionApi();
  const deleteAccount = useDeliveryDeleteAccountApi();
  const cancel = useDeliveryCancelDeletionApi();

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
