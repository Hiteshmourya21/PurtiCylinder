"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch } from "@/redux/hooks";
import { clearAdminUser } from "@/redux/slices/adminUser/adminUserSlice";
import {
  useAccountDeletionApi,
  useCancelDeletionApi,
  useDeleteAccountApi,
} from "@/hooks/api/accountDeletion/useAccountDeletionApi";
import { adminTokenStorage } from "@/utils/api/tokenStorage";
import { notifyNative } from "@/utils/nativeBridge";
import { DeleteAccountCard } from "./DeleteAccountCard";

export function AdminDeleteAccount() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { data, isError } = useAccountDeletionApi();
  const deleteAccount = useDeleteAccountApi();
  const cancel = useCancelDeletionApi();

  function handleDeleted() {
    notifyNative({ type: "LOGGED_OUT" });
    adminTokenStorage.clear();
    dispatch(clearAdminUser());
    // Nothing of the deleted account may show to whoever signs in next.
    queryClient.clear();
    router.replace("/admin/login");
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
