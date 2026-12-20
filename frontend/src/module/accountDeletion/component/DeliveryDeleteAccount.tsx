"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch } from "@/redux/hooks";
import { clearDeliveryPortalUser } from "@/redux/slices/deliveryPortalUser/deliveryPortalUserSlice";
import {
  useDeliveryAccountDeletionApi,
  useDeliveryCancelDeletionApi,
  useDeliveryDeleteAccountApi,
} from "@/hooks/api/accountDeletion/useDeliveryAccountDeletionApi";
import { deliveryTokenStorage } from "@/utils/api/tokenStorage";
import { notifyNative } from "@/utils/nativeBridge";
import { DeleteAccountCard } from "./DeleteAccountCard";

export function DeliveryDeleteAccount() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { data, isError } = useDeliveryAccountDeletionApi();
  const deleteAccount = useDeliveryDeleteAccountApi();
  const cancel = useDeliveryCancelDeletionApi();

  function handleDeleted() {
    notifyNative({ type: "LOGGED_OUT" });
    deliveryTokenStorage.clear();
    dispatch(clearDeliveryPortalUser());
    // Nothing of the deleted account may show to whoever signs in next.
    queryClient.clear();
    router.replace("/delivery/login");
  }

  return (
    <DeleteAccountCard
      state={data}
      isError={isError}
      isPending={deleteAccount.isPending || cancel.isPending}
      onDelete={deleteAccount.mutate}
      onCancel={() => cancel.mutate()}
      onDeleted={handleDeleted}
    />
  );
}
