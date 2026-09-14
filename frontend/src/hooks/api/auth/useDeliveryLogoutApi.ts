import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface LogoutPayload {
  platform?: "web" | "app";
}

// Clears this session's slot server-side (delivery-agent single-session
// enforcement — see backend.md's AuthService.logout).
export function useDeliveryLogoutApi() {
  return useApiMutation<{ success: boolean }, LogoutPayload>({
    method: "POST",
    url: API_URLS.auth.logout(),
  });
}
