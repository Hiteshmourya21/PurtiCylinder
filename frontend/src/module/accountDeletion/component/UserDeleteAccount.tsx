"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch } from "@/redux/hooks";
import { clearUserPortalUser } from "@/redux/slices/userPortalUser/userPortalUserSlice";
import {
  useUserAccountDeletionApi,
  useUserCancelDeletionApi,
  useUserDeleteAccountApi,
} from "@/hooks/api/accountDeletion/useUserAccountDeletionApi";
import { userTokenStorage } from "@/utils/api/tokenStorage";
import { notifyNative } from "@/utils/nativeBridge";
import { DeleteAccountCard } from "./DeleteAccountCard";

export function UserDeleteAccount() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { data, isError } = useUserAccountDeletionApi();
  const deleteAccount = useUserDeleteAccountApi();
  const cancel = useUserCancelDeletionApi();

  function handleDeleted() {
    notifyNative({ type: "LOGGED_OUT" });
    userTokenStorage.clear();
    dispatch(clearUserPortalUser());
    // Nothing of the deleted account may show to whoever signs in next.
    queryClient.clear();
    router.replace("/user/login");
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
