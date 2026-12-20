"use client";

import { useLegalConsentApi } from "@/hooks/api/legal/useLegalConsentApi";
import { useAdminSignOut } from "@/hooks/utilities/useSignOut";
import { AdminDeleteAccount } from "@/module/accountDeletion/component/AdminDeleteAccount";
import type { User } from "@/types";
import { ConsentScreen } from "./ConsentScreen";

export function AdminConsent({ user }: { user: User }) {
  const consent = useLegalConsentApi();
  const signOut = useAdminSignOut();

  return (
    <ConsentScreen
      user={user}
      isPending={consent.isPending}
      onAgree={consent.mutate}
      onSignOut={() => signOut()}
      deleteAccount={<AdminDeleteAccount />}
    />
  );
}
