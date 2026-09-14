import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface LogoutPayload {
  platform?: "web" | "app";
}

// Clears this session's slot server-side (admin single-session enforcement —
// see backend.md's AuthService.logout). Fire-and-forget from the caller's
// point of view: the local token clear + redirect always happens regardless
// of whether this call succeeds.
export function useLogoutApi() {
  return useApiMutation<{ success: boolean }, LogoutPayload>({
    method: "POST",
    url: API_URLS.auth.logout(),
  });
}
