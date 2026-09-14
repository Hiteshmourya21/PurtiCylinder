import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export function useDeliveryChangePasswordApi() {
  return useApiMutation<{ success: boolean }, ChangePasswordPayload>({
    method: "PATCH",
    url: API_URLS.users.changePassword(),
  });
}
