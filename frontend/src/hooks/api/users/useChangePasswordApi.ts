import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export function useChangePasswordApi() {
  return useApiMutation<{ success: boolean }, ChangePasswordPayload>({
    method: "PATCH",
    url: API_URLS.users.changePassword(),
  });
}
