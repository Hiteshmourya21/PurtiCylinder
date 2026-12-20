"use client";

import { useUserLegalConsentApi } from "@/hooks/api/legal/useUserLegalConsentApi";
import { useUserSignOut } from "@/hooks/utilities/useSignOut";
import { UserDeleteAccount } from "@/module/accountDeletion/component/UserDeleteAccount";
import type { User } from "@/types";
import { ConsentScreen } from "./ConsentScreen";

export function UserConsent({ user }: { user: User }) {
  const consent = useUserLegalConsentApi();
  const signOut = useUserSignOut();

  return (
    <ConsentScreen
      user={user}
      isPending={consent.isPending}
      onAgree={consent.mutate}
      onSignOut={() => signOut()}
      deleteAccount={<UserDeleteAccount />}
    />
  );
}
