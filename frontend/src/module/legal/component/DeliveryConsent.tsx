"use client";

import { useDeliveryLegalConsentApi } from "@/hooks/api/legal/useDeliveryLegalConsentApi";
import { useDeliverySignOut } from "@/hooks/utilities/useSignOut";
import { DeliveryDeleteAccount } from "@/module/accountDeletion/component/DeliveryDeleteAccount";
import type { User } from "@/types";
import { ConsentScreen } from "./ConsentScreen";

export function DeliveryConsent({ user }: { user: User }) {
  const consent = useDeliveryLegalConsentApi();
  const signOut = useDeliverySignOut();

  return (
    <ConsentScreen
      user={user}
      isPending={consent.isPending}
      onAgree={consent.mutate}
      onSignOut={() => signOut()}
      deleteAccount={<DeliveryDeleteAccount />}
    />
  );
}
