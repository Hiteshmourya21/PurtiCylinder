import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface LogoutPayload {
  platform?: "web" | "app";
}

// Consumers have no session restriction (see backend.md), so this is a
// harmless no-op server-side — kept for symmetry with admin/delivery and in
// case a future restriction is ever added for this role too.
export function useUserLogoutApi() {
  return useApiMutation<{ success: boolean }, LogoutPayload>({
    method: "POST",
    url: API_URLS.auth.logout(),
  });
}
