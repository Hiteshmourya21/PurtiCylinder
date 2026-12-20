import { useQueryClient } from "@tanstack/react-query";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { LegalConsent, User } from "@/types";

export function useDeliveryLegalConsentApi() {
  const queryClient = useQueryClient();
  return useApiMutation<User, Pick<LegalConsent, "version" | "locale">>(
    { method: "POST", url: API_URLS.users.legalConsent() },
    // The auth wrapper reads this query, so the portal opens straight away.
    { onSuccess: (user) => queryClient.setQueryData(["delivery", "me"], user) },
  );
}
