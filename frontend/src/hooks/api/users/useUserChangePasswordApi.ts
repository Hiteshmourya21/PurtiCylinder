import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export function useUserChangePasswordApi() {
  return useApiMutation<{ success: boolean }, ChangePasswordPayload>({
    method: "PATCH",
    url: API_URLS.users.changePassword(),
  });
}
